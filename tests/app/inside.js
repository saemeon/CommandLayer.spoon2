// Runs inside Hammerspoon 2, started by `run.js`. Each check gets a launcher of its own.
/* global hs */

"use strict"

const hostModule = require("../../CommandLayer.spoon2/host/index.js")
const kernelModule = require("../../CommandLayer.spoon2/core/kernel.js")
const { seat, giveVoice } = require("../person.js")
const { handsAt, editor: makeEditor } = require("./hands.js")
const realHands = require("./realhands.js")

// What leaves the launcher: another app, the clipboard, a window. Where a check does not load the
// plugin, these only note what they were given.
const OUTSIDE = { system: ["copy", "paste", "open", "reveal", "allowAccess"], editor: ["open"], terminal: ["run"], browser: ["open"], webview: ["open"] }

const ROOT = __dirname.replace(/\/tests\/app$/, "")
const files = `${ROOT}/files`

const sleep = (seconds) => new Promise((resolve) => { hs.timer.doAfter(seconds, () => resolve()) })

/** Waits until `read` gives something, and returns it. What it throws until then is no row yet. */
async function until(what, read, seconds = 5) {
    const end = Date.now() + seconds * 1000
    for (;;) {
        const got = read()
        if (got) return got
        if (Date.now() > end) throw new Error(`waited ${seconds} s for ${what}`)
        await sleep(0.02)
    }
}

let launches = 0

/**
 * A launcher with the real Mac behind it. It loads the plugins that are named and no others, so
 * that nothing watches the Mac twice. A command runs only if the check names it in `runs`; what
 * else is picked is noted in `host.picked`.
 * @param {string[]} plugins
 * @param {{ settings?: Record<string, any>, runs?: string[], files?: Record<string, string> }} [options]
 *   `files` are more files of the person, by their name
 */
function launch(plugins, { settings = {}, runs = [], files: own = {} } = {}) {
    const userDir = `${ROOT}/user-${++launches}`
    const host = harmless(seat(hostModule.create({ version: "test", userDir }), () => sleep(0)))
    for (const [name, text] of Object.entries({ "settings.json": JSON.stringify(settings), ...own })) host.writeUserFile(name, text)
    // What is selected in the app in front, and what a paste does there.
    const editor = makeEditor()
    host.selection = { read: () => editor.selected() || null }
    // Without a window for a form, the launcher asks one question after the other.
    host.formWindow = null
    if (plugins.includes("voice")) giveVoice(host, () => sleep(0))
    const kernel = kernelModule.create(host)
    kernel.use(() => ({ name: "presenters", presenters: host.presenters }))
    for (const factory of factoriesOf(host, plugins, runs, editor)) kernel.use(factory)
    // Also for a check that has changed the settings, as the Spoon does it when a file is saved.
    let history = host.userName("state.json")
    const load = () => {
        const name = host.userName("state.json")
        const state = name === history ? undefined : JSON.parse(host.readUserFile("state.json") ?? "{}")
        history = name
        const defaultSettings = host.userName("settings.json") === "settings.json" ? undefined : host.readUserFile("settings.json", "")
        const problems = kernel.start({ state, settings: host.readUserFile("settings.json"), defaultSettings, keybindings: host.readUserFile("keybindings.json") })
        if (problems.length) throw new Error(problems.map(({ source, message }) => `${source}: ${message}`).join("; "))
    }
    host.restart = load
    load()

    return { host, kernel, load, editor, ...handsAt({ host, kernel }, sleep, until), row: rowOf(host), stop: () => kernel.stop() }
}

/**
 * The same with its window and real keys: the Spoon as `init.js` starts it, with its hotkeys, a
 * folder of its own and only the named plugins. What is pasted goes to the file in TextEdit.
 * @param {any} editor
 * @param {() => void} check Throws when the person has stopped the run
 * @param {string[]} plugins
 * @param {{ settings?: Record<string, any>, runs?: string[], files?: Record<string, string>, keybindings?: any[] }} [options]
 */
function launchReal(editor, check, plugins, { settings = {}, runs = [], files: own = {}, keybindings = [] } = {}) {
    const spoon = require("../../CommandLayer.spoon2/init.js")
    /** @type {any} */
    let host = null
    /** @type {any} */
    let kernel = null
    const create = { host: hostModule.create, kernel: kernelModule.create }
    hostModule.create = (given) => {
        host = harmless(create.host(given))
        // Alt+space belongs to the person's own launcher.
        const written = { "settings.json": JSON.stringify(settings), "keybindings.json": JSON.stringify([{ key: "alt+space", command: "-quickOpen" }, ...keybindings]), ...own }
        for (const [name, text] of Object.entries(written)) host.writeUserFile(name, text)
        host.alerts = []
        host.alert = (text) => { host.alerts.push(text) }
        host.labels = () => host.view.rows.map(({ label }) => label)
        // No plugin comes by itself: neither those of the Spoon's folder nor those of other Spoons.
        host.spoons = { ...host.spoons, withPlugin: () => [] }
        const { list } = host.fs
        host.fs = { ...host.fs, list: (path) => path.endsWith("/CommandLayer.spoon2/plugins") ? [] : list(path) }
        for (const presenter of [host.presenter, ...Object.values(host.presenters)]) watchPresenter(host, presenter)
        spoon.plugins = factoriesOf(host, [...new Set([...plugins, "richchooser", "keypanel", "system"])], [...runs, "system.paste"], editor)
        return host
    }
    kernelModule.create = (...given) => kernel = create.kernel(...given)
    spoon.userDir = `${ROOT}/user-${++launches}`
    try {
        spoon.start()
    } finally {
        hostModule.create = create.host
        kernelModule.create = create.kernel
    }
    const wrong = [...host.alerts, ...kernel.getProblems().map(({ source, message }) => `${source}: ${message}`)]
    if (wrong.length) { spoon.stop(); throw new Error(wrong.join("; ")) }
    // The Spoon reads a changed file by itself, a moment later.
    return { host, kernel, load: () => sleep(1.5), editor, ...realHands.handsAt({ kernel }, { sleep, until, check, editor }), row: rowOf(host), stop: () => spoon.stop() }
}

/** Notes what a window is given, and lets it draw. */
function watchPresenter(host, presenter) {
    const notes = {
        show: (view) => { host.view = view; host.shownBy = presenter },
        update: (view) => { host.view = view },
        preview: (content) => { host.previewed = content },
    }
    for (const [name, note] of Object.entries(notes)) {
        const does = presenter[name]
        if (does) presenter[name] = (...given) => { note(...given); return does.apply(presenter, given) }
    }
}

/** Waits for a row by its label. */
const rowOf = (host) => (label) => until(`the row "${label}"`, () => host.view?.rows.find((each) => each.label === label))
    .catch((error) => { throw new Error(`${error.message} among: ${host.view?.rows.slice(0, 8).map((each) => each.label).join(" | ")}`) })

/** Takes what a check must not reach out of a host: passwords, tokens, and other apps. */
function harmless(host) {
    host.picked = []
    host.secrets = { get: async () => null, keys: () => [], ask: async () => false, delete: () => false }
    // Another profile in a check is not the person's.
    let profile = ""
    host.activeProfile = { get: () => profile, set: (name) => { profile = name } }
    // What is trusted in a check is not trusted later.
    const trusted = new Map()
    host.trust = { has: (name, text) => trusted.get(name) === text, add: (name, text) => { trusted.set(name, text) } }
    host.open = async (target) => { host.picked.push({ id: "open", args: { target } }); return { code: 0, stdout: "", stderr: "" } }
    return host
}

/** The named plugins, with every command that is not in `runs` only noted, and those that stand for what is outside. */
function factoriesOf(host, plugins, runs, editor) {
    const note = (id) => (args) => {
        host.picked.push({ id, args })
        if (id === "system.paste" && args.text) editor.paste(args.text)
    }
    const shipped = plugins.map((name) => (cl) => {
        const made = require(`../../CommandLayer.spoon2/plugins/${name}.js`)(cl)
        const commands = made.commands?.map((command) => runs.includes(command.id) ? command : { ...command, run: note(command.id) })
        return commands ? { ...made, commands } : made
    })
    const outside = Object.entries(OUTSIDE).filter(([name]) => !plugins.includes(name))
        .map(([name, ids]) => () => ({ name, commands: ids.map((id) => ({ id: `${name}.${id}`, run: note(`${name}.${id}`) })) }))
    return [...shipped, ...outside]
}

class Skipped extends Error {}
const mac = hostModule.create({ version: "test", userDir: `${ROOT}/user` })
/** A check that cannot run on this Mac says why, and counts neither as passed nor as failed. */
const needs = (what, isThere = mac.hasProgram(what)) => { if (!isThere) throw new Skipped(`needs ${what}`) }

/** What is on screen, for the message of a check that failed. No titles, as they can be the person's own. */
function stateOf({ host, kernel, field }) {
    if (!kernel.isOpen() || !host.view) return "the launcher is closed"
    return `the field has "${field()}", with ${host.view.rows.length} rows`
}

/** What the runner asks for: the word of a name, and whether with real keys. */
const asked = JSON.parse(hs.fs.read(`${ROOT}/asked.json`))

/**
 * Runs the checks that are asked for, one after the other.
 * @param {Record<string, (tools: any) => Promise<void>>} checks
 * @param {(...given: any[]) => any} launcher
 */
async function runAll(checks, launcher) {
    const results = []
    let stopped = ""
    for (const [name, check] of Object.entries(checks).filter(([each]) => asked.only.split(",").some((word) => each.includes(word)))) {
        const started = Date.now()
        /** @type {{ stop: () => void }[]} */
        const open = []
        let error = ""
        let skipped = stopped
        try {
            if (!stopped) await check({ launch: (...given) => { const made = launcher(...given); open.push(made); return made }, until, needs, mac, files, root: ROOT })
        } catch (thrown) {
            if (thrown instanceof realHands.Stopped) skipped = stopped = `stopped: ${thrown.message}`
            else if (thrown instanceof Skipped) skipped = thrown.message
            else error = `${thrown?.message ?? thrown}${open.length ? `; ${stateOf(open.at(-1))}` : ""}`
        }
        for (const each of open) each.stop()
        results.push({ name, ms: Date.now() - started, error, skipped })
    }
    return results
}

/** Runs the checks on keys with real ones, if the person at this Mac allows it now. */
async function runWithRealKeys() {
    if (!mac.permissions.granted("accessibility")) throw new Error("macOS does not let Hammerspoon press keys")
    if (!await realHands.mayTakeKeyboard()) throw new Error("not allowed in the dialog, so no key was pressed")
    let isStopped = false
    const check = () => { if (isStopped || hs.fs.exists(`${ROOT}/stop`)) throw new realHands.Stopped("by the person") }
    const stopKey = hs.hotkey.bind(["ctrl", "alt"], "escape", () => { isStopped = true })
    const front = hs.application.frontmost()
    const copied = hs.pasteboard.readItems()
    const count = hs.pasteboard.changeCount
    const editor = realHands.textEdit(`${files}/editor/command layer checks.txt`, { sleep, until, exec: mac.exec, check })
    try {
        await editor.open()
        return await runAll({ ...require("./keys.js"), ...require("./realkeys.js") }, (...given) => launchReal(editor, check, ...given))
    } finally {
        await editor.close()
        // What cannot be written back is not cleared either.
        if (copied.length && hs.pasteboard.changeCount !== count) hs.pasteboard.writeItems(copied)
        stopKey?.destroy()
        if (front?.pid !== hs.appinfo.pid) front?.activate()
        hs.ui.alert("The checks of Command Layer are done. The keyboard is yours.").duration(3).show()
    }
}

async function run() {
    const results = await (asked.keys ? runWithRealKeys() : runAll({ ...require("./checks.js"), ...require("./keys.js") }, launch))
        .catch((error) => [{ name: "the run", ms: 0, error: String(error?.message ?? error), skipped: "" }])
    hs.fs.write(`${ROOT}/part.json`, JSON.stringify(results))
    // The runner looks for the file, so it is there only once it is whole.
    hs.fs.move(`${ROOT}/part.json`, `${ROOT}/result.json`)
}

run()
