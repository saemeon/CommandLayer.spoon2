// Runs inside Hammerspoon 2, started by `run.js`. Each check gets a launcher of its own.
/* global hs */

"use strict"

const hostModule = require("../../CommandLayer.spoon2/host/index.js")
const kernelModule = require("../../CommandLayer.spoon2/core/kernel.js")
const { seat, giveVoice } = require("../person.js")
const { handsAt, editor: makeEditor } = require("./hands.js")
const checks = { ...require("./checks.js"), ...require("./keys.js") }

// What leaves the launcher: another app, the clipboard, a window. Where a check does not load the
// plugin, these only note what they were given.
const OUTSIDE = { system: ["copy", "paste", "open", "reveal"], editor: ["open"], terminal: ["run"], browser: ["open"], webview: ["open"] }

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
    const load = () => {
        const problems = kernel.start({ settings: host.readUserFile("settings.json"), keybindings: null })
        if (problems.length) throw new Error(problems.map(({ source, message }) => `${source}: ${message}`).join("; "))
    }
    load()

    return { host, kernel, load, editor, ...handsAt({ host, kernel }, sleep), row: rowOf(host) }
}

/** Waits for a row by its label. */
const rowOf = (host) => (label) => until(`the row "${label}"`, () => host.view?.rows.find((each) => each.label === label))
    .catch((error) => { throw new Error(`${error.message} among: ${host.view?.rows.slice(0, 8).map((each) => each.label).join(" | ")}`) })

/** Takes what a check must not reach out of a host: passwords, tokens, and other apps. */
function harmless(host) {
    host.picked = []
    host.secrets = { get: async () => null, keys: () => [], ask: async () => false, delete: () => false }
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

async function run() {
    const only = JSON.parse(hs.fs.read(`${ROOT}/only.json`))
    const results = []
    for (const [name, check] of Object.entries(checks).filter(([each]) => each.includes(only))) {
        const started = Date.now()
        const open = []
        let error = ""
        let skipped = ""
        try {
            await check({ launch: (...given) => { const made = launch(...given); open.push(made.kernel); return made }, until, needs, mac, files, root: ROOT })
        } catch (thrown) {
            if (thrown instanceof Skipped) skipped = thrown.message
            else error = String(thrown?.message ?? thrown)
        }
        for (const kernel of open) kernel.stop()
        results.push({ name, ms: Date.now() - started, error, skipped })
    }
    hs.fs.write(`${ROOT}/part.json`, JSON.stringify(results))
    // The runner looks for the file, so it is there only once it is whole.
    hs.fs.move(`${ROOT}/part.json`, `${ROOT}/result.json`)
}

run()
