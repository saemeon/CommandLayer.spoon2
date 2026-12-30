"use strict"

// The displays, the keyboard layouts, the effects, voice and AirDrop.

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async (turns = 25) => { for (let turn = 0; turn < turns; turn++) await tick() }

describe("displays", () => {
    const { best } = plugin("displays")
    const mode = (width, height, scale, frequency) => ({ width, height, scale, frequency })
    const MODES = [mode(1280, 720, 1, 60), mode(1280, 720, 2, 30), mode(1280, 720, 2, 60), mode(1920, 1080, 2, 60), mode(800, 600, 1, 75)]

    function world({ better = true, refuse = false } = {}) {
        const state = [
            { id: "in", name: "Built-in", main: true, mode: mode(1280, 720, 2, 60), brightness: 0.5 },
            { id: "ex", name: "Desk", main: false, mode: mode(1920, 1080, 2, 60), brightness: null },
        ]
        const done = []
        const timers = []
        const change = (what, field) => (id, value) => { done.push([what, id, value]); if (refuse) return false; state.find((each) => each.id === id)[field] = value; return true }
        const made = setup([plugin("workbench"), plugin("displays")], { services: {
            after: (seconds, fn) => { timers.push([seconds, fn]) }, hasProgram: () => better,
            displays: { list: () => state.map((each) => ({ ...each })), modes: () => MODES, setMode: change("mode", "mode"), setBrightness: change("brightness", "brightness"), setMain: change("main", "main") },
        } })
        made.host.answers = (command, args) => args[0] === "get" ? { stdout: "0.4\n" } : {}
        return Object.assign(made, { done, elapse: () => { for (const [seconds, fn] of timers.splice(0)) if (seconds === 15) fn() }, rows: () => made.host.view.rows.map((row) => [row.label, row.description]) })
    }
    const change = async (made, size) => {
        made.kernel.executeCommand("displays.resolution", { entry: "in" })
        await wait()
        await made.host.pick(size)
        await wait()
    }

    it("offers each size once, sharp before fast, the largest first", () => {
        assert.deepEqual(best(MODES), [MODES[3], MODES[2], MODES[4]])
    })

    it("lists the displays, and brightness from BetterDisplay for one that macOS cannot change", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        made.kernel.enter({ query: "displays " })
        await wait()
        assert.deepEqual(made.rows(), [["Built-in", "1280 × 720 · Retina · 60 Hz · Main display"], ["Desk", "1920 × 1080 · Retina · 60 Hz"]])
        await made.host.pick("Desk")
        await wait()
        assert.deepEqual(made.rows(), [["Resolution", "1920 × 1080"], ["Brightness: Increase", "40 %"], ["Brightness: Decrease", "40 %"], ["Make Main Display", ""]])
        await made.host.pick("Brightness: Increase")
        await wait()
        assert.deepEqual(made.host.execs.at(-1).args, ["set", "-UUID=ex", "-brightness=0.5"])
        assert.deepEqual(made.done, [])
    })

    it("says what is missing when nothing can change the brightness", async () => {
        const made = world({ better: false })
        await made.kernel.executeCommand("displays.brightness.increase", { entry: "ex" })
        assert.match(made.host.alerts.at(-1), /cannot change the brightness of Desk/)
        await made.kernel.executeCommand("displays.brightness.increase", { entry: "in" })
        assert.deepEqual(made.done, [["brightness", "in", 0.6]])
    })

    it("goes back to the size before, unless it is kept", async () => {
        const [before, after] = [MODES[2], MODES[3]]
        const kept = world()
        await change(kept, "1920 × 1080")
        await kept.host.pick("Keep")
        await wait()
        kept.elapse()
        assert.deepEqual(kept.done, [["mode", "in", after]])

        const blind = world()
        await change(blind, "1920 × 1080")
        blind.elapse()
        await wait()
        assert.deepEqual([blind.done, blind.host.visible], [[["mode", "in", after], ["mode", "in", before]], false])

        const left = world()
        await change(left, "1920 × 1080")
        await left.host.escape()
        await wait()
        left.elapse()
        assert.deepEqual(left.done.at(-1), ["mode", "in", before])

        const back = world()
        await change(back, "1920 × 1080")
        await back.host.pick("Go Back")
        await wait()
        back.elapse()
        assert.deepEqual(back.done, [["mode", "in", after], ["mode", "in", before]])
    })

    it("says when macOS refuses", async () => {
        const made = world({ refuse: true })
        await made.kernel.executeCommand("displays.makeMain", { entry: "ex" })
        assert.equal(made.host.alerts.at(-1), "Desk: could not make it the main display")
    })
})

describe("keyboard layouts", () => {
    function world(names) {
        let current = names[0]
        const made = setup([plugin("workbench"), plugin("layouts")], { services: { layouts: {
            list: () => names.map((name) => ({ name, method: name === "Kana", current: name === current })),
            select: ({ name }) => { current = name; return true },
        } } })
        return Object.assign(made, { current: () => current })
    }

    it("switches to the one picked, and to the next with the first after the last", async () => {
        const made = world(["U.S.", "Swiss German", "Kana"])
        made.kernel.executeCommand("layouts.select")
        await wait()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description ?? ""]), [["U.S.", "Current"], ["Swiss German", ""], ["Kana", ""]])
        await made.host.pick("Kana")
        await wait()
        assert.equal(made.current(), "Kana")
        await made.kernel.executeCommand("layouts.next")
        assert.equal(made.current(), "U.S.")
    })

    it("says so when there is only one", async () => {
        const made = world(["U.S."])
        await made.kernel.executeCommand("layouts.next")
        assert.match(made.host.alerts.at(-1), /only one keyboard layout/)
    })
})

describe("effects", () => {
    const { EFFECTS } = require("../CommandLayer.spoon2/host/services/effects.js")
    const SIZE = { w: 1000, h: 500 }
    const half = () => 0.5

    it("lets confetti start in the lower corners, fly up and end below the screen", () => {
        const { elements, changes: [up, down] } = EFFECTS.confetti(SIZE, half)
        assert.deepEqual([...new Set(elements.map(({ frame }) => `${frame.x},${frame.y}`))], ["0,500", "1000,500"])
        assert.ok(elements.every((_, index) => up.set(index).frame.y < 500 && down.set(index).frame.y > 500))
    })

    it("lets snow, rain and emoji fall from above the screen to below it", () => {
        const top = ({ frame, coordinates }) => frame ? frame.y : coordinates[0].y
        const bottom = ({ frame, coordinates }) => frame ? frame.y + frame.h : coordinates[1].y
        for (const name of ["snow", "rain", "emoji"]) for (const random of [() => 0, half, () => 0.999]) {
            const { elements, changes: [fall] } = EFFECTS[name](SIZE, random, "🎉")
            assert.ok(elements.length && elements.every((element) => bottom(element) < 0), `${name} starts in sight`)
            assert.ok(elements.every((_, index) => top(fall.set(index)) > SIZE.h), `${name} ends in sight`)
        }
    })

    it("takes the signs of a text whole, and none from an empty one", () => {
        const signs = EFFECTS.emoji(SIZE, half, "👩‍🚀 ❤️").elements.map(({ text }) => text)
        assert.deepEqual([...new Set(signs)], ["👩‍🚀", "❤️"])
        assert.deepEqual(EFFECTS.emoji(SIZE, half, " ").elements, [])
    })

    it("ends thunder and fireworks with nothing left to see", () => {
        const alphas = ({ fillColor, strokeColor, fillGradientColors }) => (fillGradientColors ?? [fillColor ?? strokeColor]).map(({ alpha }) => alpha)
        const above = ({ coordinates }) => coordinates?.every(({ y }) => y < 0)
        for (const name of ["thunder", "fireworks"]) for (const random of [() => 0, half, () => 0.999]) {
            const { elements, changes } = EFFECTS[name](SIZE, random)
            const last = elements.map((element) => ({ ...element }))
            for (const { set } of changes) last.forEach((element, index) => Object.assign(element, set(index)))
            assert.deepEqual(last.filter((element) => !above(element) && alphas(element).some((alpha) => alpha > 0)), [], name)
        }
    })

    it("lights the whole screen at most once a second, as fast flashing can harm", () => {
        for (const name of ["thunder", "fireworks"]) {
            const { elements, changes } = EFFECTS[name](SIZE, half)
            const lights = elements.flatMap((element, index) => element.type === "rectangle" && element.fillColor.hex === "#cfdcff" ? [index] : [])
            const times = changes.filter(({ set }) => lights.some((index) => set(index)?.fillColor.alpha > 0)).map(({ at }) => at)
            assert.equal(times.length, name === "thunder" ? 3 : 0)
            assert.ok(times.every((at, index) => !index || at - times[index - 1] > 1))
        }
    })

    it("plays the effect of a command, and asks for the emoji", async () => {
        const played = []
        const made = setup([plugin("workbench"), plugin("effects")], { services: { effects: { play: (...what) => { played.push(what) } } } })
        for (const { id } of made.kernel.getCommands().filter((command) => command.id.startsWith("effects.") && !command.args)) await made.kernel.executeCommand(id)
        await made.kernel.executeCommand("effects.emoji", { text: "🍕" })
        assert.deepEqual(played.map(([name]) => name).sort(), Object.keys(EFFECTS).sort())
        assert.deepEqual(played.at(-1), ["emoji", "🍕"])
    })
})

describe("spoken names", () => {
    const { clearMatch } = require("../CommandLayer.spoon2/lib/spoken.js")
    const named = (...labels) => labels.map((label) => ({ label }))

    it("takes the only one of a name, or the only one with all the words", () => {
        const rows = [...["Calendar", "Öffnungszeiten", "Safari"].map((each) => ({ label: each, kind: "app" })), ...named("System: Toggle Dark Mode", "Calendar: Next Event", "Safari: New Window", "Browser: New Window", "Preferences: Open Settings")]
        const label = (text) => clearMatch(text, rows)?.label ?? null
        assert.equal(label("Dark mode."), "System: Toggle Dark Mode")
        assert.equal(label("calendar"), "Calendar")
        assert.equal(label("Öffne Safari"), "Safari")
        assert.equal(label("Safari starten"), "Safari")
        assert.equal(label("open settings"), "Preferences: Open Settings")
        assert.equal(label("offnungszeiten"), "Öffnungszeiten")
        assert.equal(label("safari new window"), "Safari: New Window")
        // Of an app one word is enough, also where commands have it.
        const more = [{ label: "Visual Studio Code", kind: "app", names: ["VS Code"] }, ...named("VS Code: New Terminal", "QR Code: Show")]
        for (const said of ["VS Code", "open VS Code", "Oben Visual Studio", "code", "Visual Studio Code öffnen"]) assert.equal(clearMatch(said, more)?.label, "Visual Studio Code", said)
        // An app that was misheard, but no other app, and no command.
        const heard = [...["Brave Browser", "Preview", "Mail", "Maps"].map((each) => ({ label: each, kind: "app" })), ...named("Browser: Open in Browser", "Brave Tools: Run")]
        for (const said of ["open breathe browser, please", "Oben Brief Browser", "open breathe", "open in Brave browser"]) assert.equal(clearMatch(said, heard)?.label, "Brave Browser", said)
        for (const said of ["open printer", "breathe", "open chrome browser", "Oben Brief"]) assert.equal(clearMatch(said, heard)?.label ?? null, null, said)
        // Short words are too much alike.
        assert.equal(clearMatch("open the maid", [{ label: "Mail", kind: "app" }]), null)
        // A whole sentence; the small words count where a title has them.
        for (const said of ["Open Safari, please.", "Could you please open the Safari app?", "Kannst du bitte Safari öffnen", "Ich möchte zu Safari", "switch to Safari"]) assert.equal(label(said), "Safari", said)
        assert.equal(label("Please toggle the dark mode"), "System: Toggle Dark Mode")
        assert.equal(clearMatch("go to file", named("VS Code: Go to File", "File"))?.label, "VS Code: Go to File")
        for (const said of ["could you please", "please open"]) assert.equal(label(said), null, said)
        // Two windows, a half word, nothing, and a word that no row has.
        for (const text of ["new window", "mod", "", "...", "pizza"]) assert.equal(label(text), null, text)
    })
})

// The launcher with some commands and the real apps plugin, for what follows a spoken text.
function speakWorld(plugins, { settings = {}, services = {}, answer = () => null } = {}) {
    const [timers, ran] = [[], []]
    const command = (id, title, more = {}) => ({ id, title, category: "System", run: (args) => { ran.push([id, args]) }, ...more })
    const others = () => ({ name: "others", commands: [
        command("others.dark", "Toggle Dark Mode"), command("others.lock", "Lock Screen"), command("others.saver", "Start Screen Saver"),
        command("others.restart", "Restart", { confirm: "Restart now?" }), command("others.brave", "New Window", { category: "Brave Browser" }),
        command("others.take", "Take", { palette: false }),
    ] })
    const apps = (cl) => {
        const real = plugin("apps")(cl)
        return { ...real, commands: real.commands.map((each) => each.id === "apps.open" ? { ...each, run: ({ app }) => { ran.push(["apps.open", app.label]) } } : each) }
    }
    const made = setup([plugin("workbench"), others, apps, ...plugins.map((name) => plugin(name))], { settings: JSON.stringify({ ...(plugins.includes("fm") ? { "fm.enabled": true } : {}), ...settings }), services: {
        after: (seconds, fn) => { timers.push([seconds, fn]) }, hasProgram: () => true,
        expand: (path) => path, fs: { exists: () => false }, applications: { running: () => [], frontmost: () => null }, ...services,
    } })
    const app = (name, id) => `/Applications/${name}.app   kMDItemCFBundleIdentifier = ${id}   kMDItemDisplayName = ${name}`
    made.host.answers = (program, args, options) => program === "/usr/bin/mdfind" ? { stdout: [app("Brave Browser", "com.brave.Browser"), app("Safari", "com.apple.Safari"), app("Visual Studio Code", "com.microsoft.VSCode")].join("\n") } : answer(program, args, options)
    assert.deepEqual(made.problems, [])
    const elapse = async (turns = 80) => { for (let turn = 0; turn < turns && timers.length; turn++) { const [seconds, fn] = timers.shift(); made.host.time += seconds * 1000; await fn(); await wait(3) } }
    return Object.assign(made, { ran, elapse, waiting: () => timers.length })
}

describe("voice", () => {
    // `heard` is what the listener gives once it is told to finish.
    function world({ heard = { text: "" }, built = true, error = "", settings = {} } = {}) {
        const calls = []
        const made = speakWorld(["voice"], { settings, services: { voice: {
            isBuilt: () => built, build: async () => { calls.push("build"); built = !error; return error },
            listen: (languages, done) => { calls.push(["listen", ...languages]); return { finish: () => { calls.push("finish"); done(heard) }, cancel: () => { calls.push("cancel"); done(null) } } },
        } } })
        const press = async () => { made.kernel.executeCommand("voice.search"); await wait() }
        // As a key does it: the command's own `released`.
        const release = async (after) => { made.host.time += after; made.kernel.getCommands().find(({ id }) => id === "voice.search").released(); await wait() }
        return Object.assign(made, { press, release, calls })
    }
    const speak = async (options) => { const made = world(options); await made.press(); await made.release(900); return made }

    it("listens while the key is held, and runs what was said", async () => {
        const made = world({ heard: { text: "Dark mode" }, settings: { "voice.languages": ["en_US", "de_CH"] } })
        await made.press()
        assert.deepEqual([made.ran, made.calls], [[], [["listen", "en_US", "de_CH"]]])
        await made.release(900)
        assert.deepEqual([made.ran.map(([id]) => id), made.host.alerts], [["others.dark"], ["System: Toggle Dark Mode"]])
        for (const text of ["open Brave", "Brave öffnen"]) assert.deepEqual((await speak({ heard: { text } })).ran, [["apps.open", "Brave Browser"]])
    })

    it("knows the other names of apps, and the person's own words for all", async () => {
        const settings = { "quickOpen.synonyms": ["Safari, internet", "Toggle Dark Mode, night"] }
        assert.deepEqual((await speak({ heard: { text: "open VS Code" }, settings })).ran, [["apps.open", "Visual Studio Code"]])
        assert.deepEqual((await speak({ heard: { text: "internet" }, settings })).ran, [["apps.open", "Safari"]])
        assert.deepEqual((await speak({ heard: { text: "night" }, settings })).ran.map(([id]) => id), ["others.dark"])
        // The search knows "lock mac" for Lock Screen, but for a command only the person's own words count.
        assert.deepEqual((await speak({ heard: { text: "lock mac" }, settings })).ran, [])
    })

    it("takes a tap as the start, and the next one as the end", async () => {
        const made = world({ heard: { text: "lock screen" } })
        await made.press()
        await made.release(100)
        assert.deepEqual([made.ran, made.calls.length], [[], 1])
        await made.press()
        await made.release(100)
        assert.deepEqual([made.ran.map(([id]) => id), made.calls.at(-1)], [["others.lock"], "finish"])
    })

    it("stops by itself after a while", async () => {
        const made = world({ heard: { text: "lock screen" } })
        await made.press()
        await made.elapse()
        assert.deepEqual(made.ran.map(([id]) => id), ["others.lock"])
    })

    it("opens the search with the text when several fit, and still asks before a command that asks", async () => {
        const several = await speak({ heard: { text: "screen" } })
        assert.deepEqual([several.ran, several.host.visible, several.host.view.query], [[], true, "screen"])
        const restart = await speak({ heard: { text: "restart" } })
        assert.deepEqual([restart.ran, restart.host.visible], [[], true])
    })

    it("says what went wrong, and is quiet after a cancel", async () => {
        assert.deepEqual((await speak({ heard: { text: " " } })).host.alerts, ["Nothing heard"])
        assert.deepEqual((await speak({ heard: { error: "There is no microphone" } })).host.alerts, ["Voice: There is no microphone"])
        const left = await speak({ heard: null })
        assert.deepEqual([left.ran, left.host.alerts], [[], []])
    })

    it("builds the listener at the first use, and does not listen yet", async () => {
        const made = await speak({ built: false })
        assert.deepEqual(made.calls, ["build"])
        assert.match(made.host.alerts.at(-1), /^Ready/)
        assert.equal((await speak({ built: false, error: "no compiler" })).host.alerts.at(-1), "Voice: no compiler")
    })

    it("gives the text to the command in its setting", async () => {
        const made = await speak({ heard: { text: "Dark mode" }, settings: { "voice.command": "others.take" } })
        assert.deepEqual(made.ran, [["others.take", { text: "Dark mode" }]])
    })
})

describe("the listener", () => {
    function start() {
        const [written, log, before] = [[], [], global.hs]
        const made = {}
        const canvas = { level: () => canvas, clickActivating: () => canvas, ignoreMouseEvents: () => canvas, show() {}, replaceElements: (all) => { written.push(all[2].text) }, destroy: () => { log.push("display gone") } }
        global.hs = /** @type {any} */ ({
            screen: { main: () => ({ frame: { x: 0, y: 0, w: 1000, h: 800 } }) }, canvas: { create: () => canvas }, appinfo: { environment: {} },
            hotkey: { create: (_, name, pressed) => { made[name] = pressed; return { enable() {}, disable: () => { log.push("escape free") }, destroy() {} } } },
            task: { create: (_, args, ended, environment, stream) => { Object.assign(made, { args, ended, out: (text) => stream("stdout", text) }); return { isRunning: true, start() {}, closeInput: () => { log.push("input ends") }, terminate: () => { log.push("stopped") } } } },
        })
        const { voice } = require("../CommandLayer.spoon2/host/services/voice.js")({ home: "/home" })
        const heard = []
        const ear = voice.listen(["en_US"], (what) => { heard.push(what) })
        return { ...made, made, ear, heard, written, log, restore: () => { global.hs = before } }
    }

    it("shows what it hears, also in cut lines, and gives the last text once", () => {
        const { made, ear, heard, written, log, restore } = start()
        try {
            made.out('{"listening":true}\n{"live":"To')
            made.out('ggle"}\n')
            assert.deepEqual(written, ["…", "Speak now", "Toggle"])
            ear.finish()
            assert.deepEqual([heard, log], [[], ["input ends"]])
            made.out('{"text":"Toggle"}\n')
            made.ended()
            assert.deepEqual(heard, [{ text: "Toggle" }])
            assert.ok(log.includes("display gone") && log.includes("escape free"))
        } finally { restore() }
    })

    it("stops on escape, and says so when the program ends early", () => {
        const left = start()
        try {
            left.made.escape()
            assert.deepEqual(left.heard, [null])
            assert.ok(left.log.includes("stopped"))
        } finally { left.restore() }
        const broken = start()
        try {
            broken.made.ended()
            assert.deepEqual(broken.heard, [{ error: "The listener stopped" }])
        } finally { broken.restore() }
    })
})

describe("fm", () => {
    const { formOf, readChoice } = plugin("fm")
    const says = (command) => ({ stdout: `\x1b[38;2;1;2;3m${JSON.stringify({ command })}\x1b[0m\n` })

    async function run(text, reply, settings = {}) {
        const asked = []
        const made = speakWorld(["fm"], { settings, answer: (program, args, options) => { if (program !== "/bin/sh") return null; asked.push({ args, form: JSON.parse(options.input) }); return reply } })
        made.kernel.executeCommand("fm.run", { text })
        await wait(60)
        return Object.assign(made, { asked })
    }

    it("lets the model choose among the commands and apps, or none", () => {
        assert.deepEqual(JSON.parse(formOf(["A", "B"])).properties.command.enum, ["A", "B", "NONE"])
        assert.equal(readChoice(says("A").stdout), "A")
        for (const text of ["", "sorry", "{}", "null"]) assert.equal(readChoice(text), null)
    })

    it("shows what the model picked, and runs it on return", async () => {
        const made = await run("make it darker", says("System: Toggle Dark Mode"))
        const { args, form } = made.asked[0]
        assert.ok(["System: Lock Screen", "Safari", "NONE"].every((label) => form.properties.command.enum.includes(label)))
        // What was said is an argument and no part of the script.
        assert.ok(!args[1].includes("darker") && args.at(-1).endsWith('The user says: "make it darker"'))
        assert.deepEqual([made.ran, made.host.view.rows.map((row) => row.label)], [[], ["System: Toggle Dark Mode", "Search for it instead"]])
        await made.host.pick("System: Toggle Dark Mode")
        await wait()
        assert.deepEqual(made.ran.map(([id]) => id), ["others.dark"])
    })

    it("takes the sentence as it is typed, and shows it in the row", async () => {
        const made = await run("lock screen", says("System: Toggle Dark Mode"))
        made.kernel.enter({})
        await wait()
        await made.host.type("do make it darker")
        const row = made.host.view.rows[0].label
        assert.equal(row, "Apple's Language Model: Do What I Say make it darker")
        await made.host.pick(row)
        await wait(60)
        assert.ok(made.asked[0].args.at(-1).endsWith('The user says: "make it darker"'))
        assert.equal(made.host.view.rows[0].label, "System: Toggle Dark Mode")
    })

    it("runs it at once when it may, but for a command that asks", async () => {
        assert.deepEqual((await run("make it darker", says("System: Toggle Dark Mode"), { "fm.askFirst": false })).ran.map(([id]) => id), ["others.dark"])
        assert.deepEqual((await run("surf the web", says("Safari"), { "fm.askFirst": false })).ran, [["apps.open", "Safari"]])
        const restart = await run("start my mac again", says("System: Restart"), { "fm.askFirst": false })
        assert.deepEqual([restart.ran, restart.host.visible], [[], true])
    })

    it("does not ask the model about a name", async () => {
        const made = await run("lock screen", null)
        assert.deepEqual([made.asked, made.ran.map(([id]) => id)], [[], ["others.lock"]])
    })

    it("opens the search with the text when nothing fits or the model fails", async () => {
        const none = await run("order a pizza", says("NONE"))
        assert.deepEqual([none.ran, none.host.visible, none.host.view.query], [[], true, "order a pizza"])
        const terms = await run("order a pizza", { code: 1, stderr: "YOU HAVE NOT AGREED TO THE TERMS" })
        assert.ok(terms.host.alerts.some((text) => /sudo fm license/.test(text)) && terms.host.visible)
    })
})

describe("a key that is let go", () => {
    it("tells the command it ran, once, and no other", async () => {
        const heard = []
        const keys = () => ({
            name: "keys", commands: ["a", "b"].map((id) => ({ id: `keys.${id}`, title: id, run: () => { heard.push(`${id} down`) }, released: () => { heard.push(`${id} up`) } })),
            keybindings: [{ key: "ctrl+alt+a", global: true, command: "keys.a" }, { key: "ctrl+alt+b", global: true, command: "keys.b" }],
        })
        const { kernel, problems } = setup([keys])
        assert.deepEqual(problems, [])
        kernel.press("ctrl+alt+a")
        await wait()
        kernel.release("alt+ctrl+a")
        kernel.release("ctrl+alt+a")
        kernel.release("ctrl+alt+b")
        assert.deepEqual(heard, ["a down", "a up"])
    })
})

describe("share", () => {
    const TEXT = { kind: "text", text: "hello" }
    const PAGE = { kind: "tab", id: "t", label: "Page", url: "https://example.com/a" }
    const FILES = { kind: "file", id: "f", label: "a.md", path: "/a.md", paths: ["/a.md", "/b.md"] }

    async function send({ command = "share.airdrop", item, context = {}, fail } = {}) {
        const [sent, services] = [[], []]
        const others = () => ({ name: "others", context: Object.fromEntries(["finderSelection", "selectedText", "activeTab"].map((key) => [key, async () => context[key]])) })
        const made = setup([plugin("workbench"), others, plugin("share")], { services: { sharing: { send: async (service, what) => { sent.push(what); services.push(service); if (fail) throw new Error(fail) } } } })
        assert.deepEqual(made.problems, [])
        await made.kernel.executeCommand(command, item ? { item } : {})
        await wait()
        return { sent, services, alerts: made.host.alerts }
    }

    it("sends every selected file, a page's address, or a text", async () => {
        assert.deepEqual((await send({ item: FILES })).sent, [{ paths: ["/a.md", "/b.md"] }])
        assert.deepEqual((await send({ item: PAGE })).sent, [{ url: "https://example.com/a" }])
        assert.deepEqual((await send({ item: TEXT })).sent, [{ text: "hello" }])
        // Selected text that looks like a path is a text, never the file.
        assert.deepEqual((await send({ item: { kind: "text", text: "/etc/hosts" } })).sent, [{ text: "/etc/hosts" }])
        assert.deepEqual((await send({ item: { kind: "text", text: "see https://example.com" } })).sent, [{ text: "see https://example.com" }])
    })

    it("takes the selection first, then the page in front", async () => {
        assert.deepEqual((await send({ context: { selectedText: TEXT, activeTab: PAGE } })).sent, [{ text: "hello" }])
        assert.deepEqual((await send({ context: { activeTab: PAGE } })).sent, [{ url: "https://example.com/a" }])
        const nothing = await send()
        assert.deepEqual([nothing.sent, nothing.alerts], [[], ["Nothing is selected and no page is in front"]])
    })

    it("attaches the files selected in Finder to an email", async () => {
        const mail = await send({ command: "share.email", context: { finderSelection: FILES } })
        assert.deepEqual([mail.services, mail.sent], [["mail"], [{ paths: ["/a.md", "/b.md"] }]])
        assert.deepEqual((await send({ context: { finderSelection: FILES } })).services, ["airdrop"])
    })

    it("says why it was not sent", async () => {
        assert.deepEqual((await send({ item: PAGE, fail: "it was cancelled" })).alerts, ["AirDrop: it was cancelled"])
    })
})
