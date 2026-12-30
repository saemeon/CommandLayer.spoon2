"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const realListener = require("../CommandLayer.spoon2/host/services/voice.js")

// The listener that a test gives, in place of the real one.
let listener = null

const wait = async (turns = 25) => { for (let turn = 0; turn < turns; turn++) await tick() }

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

describe("a sentence about a window", () => {
    const cl = { setting: () => [], getSources: () => [], getRows: async (source) => source === "apps" ? [{ label: "Safari", kind: "app", command: "apps.open" }]
        : ["Window: Left Half", "Window: Left Third", "Window: Top Left", "Window: Top Right", "Window: Maximise", "Window: Centre", "Window: Move to Next Screen", "Spaces: Next Desktop", "System: Sleep"].map((label) => ({ label, command: label })) }

    it("finds the command, with it for the window", async () => {
        const { clearMatch, rowsToSay } = require("../CommandLayer.spoon2/lib/spoken.js")
        const rows = await rowsToSay(cl, [])
        const label = (said) => clearMatch(said, rows)?.label ?? null
        for (const [said, wanted] of [["put window in top right", "Top Right"], ["Please move this window to the top left corner.", "Top Left"], ["put it on the left", "Left Half"],
            ["maximise this window", "Maximise"], ["center the window", "Centre"], ["move it to the next display", "Move to Next Screen"]]) assert.equal(label(said), `Window: ${wanted}`, said)
        // Too little, or another thing than a window.
        for (const said of ["put it down", "move left", "put Safari on the left", "put the Mac to sleep", "move this file to the trash"]) assert.equal(label(said), null, said)
    })
})

// The launcher with some commands and the real apps plugin, for what follows a spoken text.
function speakWorld(plugins, { settings = {}, services = {}, answer = () => null, extra = [] } = {}) {
    const [timers, ran] = [[], []]
    const command = (id, title, more = {}) => ({ id, title, category: "System", run: (args) => { ran.push([id, args]) }, ...more })
    const others = () => ({ name: "others", context: { selectedText: async () => ({ kind: "text", text: "hello" }) }, commands: [
        command("others.dark", "Toggle Dark Mode"), command("others.lock", "Lock Screen"), command("others.saver", "Start Screen Saver"),
        command("others.restart", "Restart", { confirm: "Restart now?" }), command("others.brave", "New Window", { category: "Brave Browser" }),
        command("others.take", "Take", { palette: false }), command("others.watch", "Watch ${title}", { prefix: "watch ", args: { title: { text: true } } }),
    ] })
    const apps = (cl) => {
        const real = plugin("apps")(cl)
        return { ...real, commands: real.commands.map((each) => each.id === "apps.open" ? { ...each, run: ({ app }) => { ran.push(["apps.open", app.label]) } } : each) }
    }
    const made = setup([plugin("workbench"), others, apps, ...plugins.map((name) => plugin(name)), ...extra], { settings: JSON.stringify({ ...(plugins.includes("fm") ? { "fm.enabled": true } : {}), ...settings }), services: {
        after: (seconds, fn) => { timers.push([made.host.time + seconds * 1000, fn]) }, hasProgram: () => true,
        expand: (path) => path, fs: { exists: () => false }, applications: { running: () => [], frontmost: () => null }, voice: listener, ...services,
    } })
    const app = (name, id) => `/Applications/${name}.app   kMDItemCFBundleIdentifier = ${id}   kMDItemDisplayName = ${name}`
    made.host.answers = (program, args, options) => program === "/usr/bin/mdfind" ? { stdout: [app("Brave Browser", "com.brave.Browser"), app("Safari", "com.apple.Safari"), app("Visual Studio Code", "com.microsoft.VSCode")].join("\n") } : answer(program, args, options)
    assert.deepEqual(made.problems, [])
    // The timers in the order in which they are due.
    const elapse = async (turns = 200) => {
        for (let turn = 0; turn < turns && timers.length; turn++) {
            const [[due, fn]] = timers.sort((a, b) => a[0] - b[0]).splice(0, 1)
            made.host.time = Math.max(made.host.time, due)
            await fn()
            await wait(3)
        }
    }
    return Object.assign(made, { ran, elapse, waiting: () => timers.length })
}

describe("voice", () => {
    // `heard` is what the listener gives once it is told to finish.
    function world({ heard = { text: "" }, built = true, error = "", settings = {}, plugins = [], services = {}, extra = [] } = {}) {
        const calls = []
        listener = {
            isBuilt: () => built, build: async () => { calls.push("build"); built = !error; return error },
            listen: (languages, done, onText) => { made.say = onText; calls.push(["listen", ...languages]); return { finish: () => { calls.push("finish"); done(heard) }, cancel: () => { calls.push("cancel"); done(null) } } },
        }
        const made = speakWorld(["voice", ...plugins], { settings, services, extra })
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

    it("quits the app that was named, not the one in front, and says which", async () => {
        const quit = []
        const applications = { running: () => [], frontmost: () => ({ id: "com.apple.Safari", name: "Safari" }), quit: (id) => { quit.push(id); return true } }
        const say = (text, settings = {}) => speak({ heard: { text }, settings, services: { applications } })
        const made = await say("Close Brave Browser.")
        assert.deepEqual([made.host.view.placeholder, made.host.alerts, quit], ["Quit Brave Browser?", ["App: Quit Brave Browser"], []])
        for (const text of ["quit VS Code", "please exit VS Code"]) await say(text, { "apps.confirmQuit": false })
        await say("quit app", { "apps.confirmQuit": false, "quickOpen.synonyms": ["Quit, quit app"] })
        assert.deepEqual(quit, ["com.microsoft.VSCode", "com.microsoft.VSCode", "com.apple.Safari"])
        assert.equal((await say("close the window of Safari")).host.view.query, "close window Safari")
    })

    it("opens the list for a word that fits an app and other commands, and the app after open", async () => {
        const { clearMatch } = require("../CommandLayer.spoon2/lib/spoken.js")
        const rows = [{ label: "Screen Sharing", kind: "app" }, { label: "System: Lock Screen" }, { label: "System: Start Screen Saver" }, { label: "Brave Browser", kind: "app" }, { label: "Brave Browser: New Window" }]
        assert.deepEqual(["screen", "open screen", "screen sharing", "brave"].map((text) => clearMatch(text, rows)?.label), [undefined, "Screen Sharing", "Screen Sharing", "Brave Browser"])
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

    it("finds the row of a list, with the word for the list as a hint", async () => {
        const row = (kind, label) => ({ kind, id: label, label, command: `lists.${kind}` })
        const lists = {
            name: "lists", commands: [{ id: "lists.project", args: { project: { kind: "project" } }, run: ({ project }) => { opened.push(project.label) } }, { id: "lists.folder", args: { folder: { kind: "folder" } }, run: ({ folder }) => { opened.push(`folder ${folder.label}`) } }],
            sources: {
                "lists.projects": { mode: "list", pickers: ["root"], rows: () => ["CommandLayer.spoon2", "Commandlayer.spoon", "vscode-command-layer-extension", "wiki", "toolkit", "Safari", "pytemplate", "dotfiles"].map((label) => row("project", label)) },
                "lists.folders": { mode: "list", rows: () => [row("folder", "wiki"), row("folder", "music"), row("folder", "CommandLayer.spoon")] },
            },
        }
        const opened = []
        const say = (text) => { opened.length = 0; return speak({ heard: { text }, extra: [() => lists], settings: { "voice.lists": { project: "lists.projects", folder: "lists.folders", app: "apps" } } }) }
        for (const [text, name] of [["project wiki", "wiki"], ["Open the wiki project, please.", "wiki"], ["wiki", "wiki"], ["project Safari", "Safari"], ["projects tool kit", "toolkit"], ["folder wiki", "folder wiki"], ["CommandLayer folder", "folder CommandLayer.spoon"], ["dotfiles", "dotfiles"], ["open dot files", "dotfiles"], ["project command layer spoon2", "CommandLayer.spoon2"]]) {
            await say(text)
            assert.deepEqual(opened, [name], text)
        }
        const three = ["CommandLayer.spoon2", "Commandlayer.spoon", "vscode-command-layer-extension"]
        // Without the word, only names that begin so.
        for (const [text, names] of [["project command layer", three], ["CommandLayer project", three], ["Open command layer project, please.", three], ["vscode command", three.slice(2)]]) {
            const { host } = await say(text)
            assert.deepEqual([opened, host.view.rows.map(({ label }) => label)], [[], [...names, "Search for it instead"]], text)
        }
        // The launcher's own commands have that name too, so the search shows all.
        assert.equal((await say("command layer")).host.view.query, "command layer")
        // What only sounds like it is shown first, an app stays the app, and a folder needs its word.
        const near = await say("project pie template")
        assert.deepEqual([opened, near.host.view.rows[0].label], [[], "pytemplate"])
        for (const text of ["Safari", "Safari app"]) assert.deepEqual([(await say(text)).ran, opened], [[["apps.open", "Safari"]], []])
        assert.deepEqual((await say("the studio app")).ran, [["apps.open", "Visual Studio Code"]])
        assert.deepEqual([(await say("music")).host.view.query, opened], ["music", []])
    })

    it("has the lists read while the person speaks, since some come late", async () => {
        let asked = 0
        const slow = () => ({ name: "slow", sources: { slow: { mode: "list", rows: () => { asked++; return [] } } } })
        const made = world({ heard: { text: "" }, extra: [slow], settings: { "voice.lists": { tab: "slow", gone: "no.list" } } })
        await made.press()
        assert.equal(asked, 1)
    })

    it("gives what follows a prefix to its command", async () => {
        assert.deepEqual((await speak({ heard: { text: "Watch Dr. House, please." } })).ran, [["others.watch", { title: "Dr. House" }]])
        assert.deepEqual((await speak({ heard: { text: "What's house?", guesses: ["What's house?", "Watch house."] } })).ran, [["others.watch", { title: "house" }]])
        // Only the prefixes in the setting, and only with a text.
        for (const settings of [{ "voice.prefixes": [] }]) assert.deepEqual((await speak({ settings, heard: { text: "watch house" } })).ran, [])
    })

    it("knows the emails that the person named", async () => {
        const sent = []
        await speak({
            heard: { text: "Please send this mail to work." }, plugins: ["share"], settings: { "share.mails": [{ title: "Send Mail to Work", to: "me@example.com" }] },
            services: { sharing: { send: async (service, what, more) => { sent.push([service, more.recipients]) } } },
        })
        assert.deepEqual(sent, [["mail", ["me@example.com"]]])
    })

    it("sends what was said after a silence, later while the key is held", async () => {
        const tapped = world({ heard: { text: "lock screen" } })
        await tapped.press()
        await tapped.release(100)
        await tapped.elapse(20)
        // Nothing is said yet, so it goes on.
        assert.deepEqual(tapped.ran, [])
        tapped.say("lock screen")
        await tapped.elapse(5)
        assert.deepEqual(tapped.ran, [])
        await tapped.elapse(3)
        assert.deepEqual(tapped.ran.map(([id]) => id), ["others.lock"])
        const held = world({ heard: { text: "lock screen" } })
        await held.press()
        held.say("lock screen")
        await held.elapse(9)
        assert.deepEqual(held.ran, [])
        await held.elapse(6)
        assert.deepEqual(held.ran.map(([id]) => id), ["others.lock"])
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

    it("takes the first guess that names something, and no loose word from further down", async () => {
        assert.deepEqual((await speak({ heard: { text: "Lizard dark mode", guesses: ["Lizard dark mode", "Chocolate", "Dark mode"] } })).ran.map(([id]) => id), ["others.dark"])
        const loose = await speak({ heard: { text: "Chocolate", guesses: ["Chocolate", "Shock", "Safari"] } })
        assert.deepEqual([loose.ran, loose.host.view.query], [[], "Chocolate"])
    })

    it("asks the matchers of its setting in their order, and any command can be one", async () => {
        const asked = []
        const matcher = (id, found) => ({ name: id, commands: [{ id: `${id}.match`, title: id, palette: false, run: (said) => { asked.push([id, said]); return found } }] })
        const row = (label, command) => ({ label, command, args: {} })
        const extra = [() => matcher("none", { rows: [] }), () => matcher("sure", { rows: [row("Lock It", "others.lock")], certain: true }), () => matcher("later", { rows: [row("Dark", "others.dark")], certain: true })]
        const made = await speak({ heard: { text: "make it darker" }, extra, settings: { "voice.matchers": ["voice.matchName", "none.match", "sure.match", "later.match"] } })
        assert.deepEqual(asked, ["none", "sure"].map((id) => [id, { text: "make it darker", guesses: ["make it darker"] }]))
        assert.deepEqual([made.ran.map(([id]) => id), made.host.alerts], [["others.lock"], ["Lock It"]])
    })

    it("searches without the small words of a sentence", async () => {
        const { withoutSmall } = require("../CommandLayer.spoon2/lib/spoken.js")
        for (const [said, kept] of [["Could you please open the screen?", "screen"], ["Safari öffnen", "Safari"], ["put this window on the left", "window left"], ["screen", "screen"], ["Open.", "Open"], ["please", "please"], ["Dr. House", "Dr. House"]]) assert.equal(withoutSmall(said), kept, said)
        assert.equal((await speak({ heard: { text: "Could you open the screen, please?" } })).host.view.query, "screen")
    })
})

describe("a list that is answered by voice", () => {
    // "screen" fits two commands, so the search opens with it.
    async function world(...answers) {
        const heard = [{ text: "screen" }, ...answers]
        const calls = []
        listener = { isBuilt: () => true, listen: (languages, done) => { calls.push("listen"); return { finish: () => done(heard.shift() ?? { text: "" }), cancel: () => { calls.push("cancel"); done(null) } } } }
        const made = speakWorld(["voice"])
        const listen = async () => { made.kernel.executeCommand("voice.search"); await wait(60) }
        await listen()
        await listen()
        return Object.assign(made, { calls, end: listen })
    }

    it("picks the row with the number that was said", async () => {
        for (const text of ["Two.", "Number two, please", "the second one", "to"]) {
            const made = await world({ text })
            const second = made.host.view.rows[1].label
            assert.deepEqual([made.host.view.query, made.calls.length, made.ran], ["screen", 2, []])
            await made.end()
            assert.deepEqual([made.ran.length, made.host.visible], [1, false], text)
            assert.equal(made.ran[0][0], second.includes("Lock") ? "others.lock" : "others.saver", text)
        }
    })

    it("hears again after a number that no row has, takes yes for the highlighted row, and another sentence as the next", async () => {
        const made = await world({ text: "Nine" }, { text: "Yes" })
        const first = made.host.view.rows[0].label
        await made.end()
        assert.deepEqual([made.ran, made.calls.length, made.host.visible], [[], 3, true])
        await made.end()
        assert.equal(made.ran[0][0], first.includes("Lock") ? "others.lock" : "others.saver")
        const other = await world({ text: "Dark mode" })
        await other.end()
        assert.deepEqual([other.ran.map(([id]) => id), other.host.visible], [["others.dark"], false])
    })

    it("stops listening when the list was closed by hand", async () => {
        const made = await world({ text: "Two" })
        made.kernel.hide()
        await made.elapse(3)
        assert.deepEqual([made.calls, made.ran], [["listen", "listen", "cancel"], []])
    })
})

describe("a pick that is answered by voice", () => {
    async function world(...answers) {
        const heard = [{ text: "make it darker" }, ...answers]
        const calls = []
        listener = { isBuilt: () => true, listen: (languages, done, onText, takesEscape) => {
            const said = heard.shift()
            calls.push(takesEscape ? "escape" : "no escape")
            return { finish: () => done(said ?? { text: "" }), cancel: () => { calls.push("cancel"); done(null) } }
        } }
        const made = speakWorld(["voice", "fm"], { answer: (program) => program === "/bin/sh" ? { stdout: JSON.stringify({ command: "System: Toggle Dark Mode" }) } : null })
        const listen = async () => { made.kernel.executeCommand("voice.search"); await wait(60) }
        await listen()
        await listen()
        return Object.assign(made, { calls, heard, end: listen })
    }

    it("runs it on go, and listens by itself for that", async () => {
        const made = await world({ text: "Go.", guesses: ["Go.", "No."] })
        assert.deepEqual([made.ran, made.host.view.rows[0].label, made.calls], [[], "System: Toggle Dark Mode", ["escape", "no escape"]])
        await made.end()
        assert.deepEqual([made.ran.map(([id]) => id), made.host.visible], [["others.dark"], false])
    })

    it("closes on stop, and takes anything else as the next command", async () => {
        const stop = await world({ text: "Stop." })
        await stop.end()
        assert.deepEqual([stop.ran, stop.host.visible], [[], false])
        const other = await world({ text: "Lock screen" })
        await other.end()
        assert.deepEqual(other.ran.map(([id]) => id), ["others.lock"])
    })

    it("runs it on continue, and listens for the next command", async () => {
        const made = await world({ text: "Continue." }, { text: "Lock screen" })
        await made.end()
        assert.deepEqual([made.ran.map(([id]) => id), made.calls, made.host.visible], [["others.dark"], ["escape", "no escape", "escape"], false])
        await made.end()
        assert.deepEqual(made.ran.map(([id]) => id), ["others.dark", "others.lock"])
    })

    it("listens again after a sentence that ends with continue", async () => {
        const { withoutContinue } = require("../CommandLayer.spoon2/lib/sentence.js")
        for (const said of ["Lock screen and continue.", "Lock screen, continue", "Lock screen. Continue."]) assert.deepEqual(withoutContinue({ text: said }), { text: "Lock screen", guesses: ["Lock screen"], next: true }, said)
        for (const said of ["Continue.", "continue the music", "Discontinue"]) assert.deepEqual(withoutContinue({ text: said }), { text: said, guesses: [said], next: false }, said)
        // Named outright, and picked by the model after a yes.
        const named = await world({ text: "Stop." })
        await named.end()
        named.heard.push({ text: "Lock screen and continue." })
        await named.end()
        await named.end()
        assert.deepEqual([named.ran.map(([id]) => id), named.calls.length], [["others.lock"], 4])
        const picked = await world({ text: "Stop." })
        await picked.end()
        picked.heard.push({ text: "make it darker and continue" }, { text: "Yes." })
        await picked.end()
        await picked.end()
        await picked.end()
        assert.deepEqual([picked.ran.map(([id]) => id), picked.calls.length], [["others.dark"], 5])
    })

    it("asks again after no, which sounds like go", async () => {
        const made = await world({ text: "No.", guesses: ["No.", "Go."] }, { text: "Go." })
        await made.end()
        assert.deepEqual([made.ran, made.host.visible, made.calls.length], [[], true, 3])
        await made.end()
        assert.deepEqual(made.ran.map(([id]) => id), ["others.dark"])
    })

    it("stays open when nothing is said, and stops listening after a pick by hand", async () => {
        const silent = await world({ text: "" })
        await silent.end()
        assert.deepEqual([silent.ran, silent.host.visible], [[], true])
        const picked = await world()
        await picked.host.pick("System: Toggle Dark Mode")
        await wait(60)
        assert.deepEqual([picked.ran.map(([id]) => id), picked.calls.at(-1)], [["others.dark"], "cancel"])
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
        const { voice } = realListener({ home: "/home" })
        const [heard, live] = [[], []]
        const ear = voice.listen(["en_US"], (what) => { heard.push(what) }, (text) => { live.push(text) })
        return { ...made, made, ear, heard, live, written, log, restore: () => { global.hs = before } }
    }

    it("shows what it hears, also in cut lines, and gives the last text once", () => {
        const { made, ear, heard, live, written, log, restore } = start()
        try {
            made.out('{"listening":true}\n{"live":"To')
            made.out('ggle"}\n')
            assert.deepEqual([written, live], [["…", "Speak now", "Toggle"], ["Toggle"]])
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

    async function run(text, reply, settings = {}, services = {}) {
        const asked = []
        const made = speakWorld(["fm"], { settings, services, answer: (program, args, options) => { if (program !== "/bin/sh") return null; asked.push({ args, form: JSON.parse(options.input) }); return reply } })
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

    it("shows which app the picked command is for", async () => {
        const applications = { running: () => [], frontmost: () => ({ id: "com.apple.Safari", name: "Safari" }) }
        for (const [text, app] of [["I am done with Brave Browser", "Brave Browser"], ["I am done with this", "Safari"]]) {
            const made = await run(text, says("App: Quit"), {}, { applications })
            assert.equal(made.host.view.rows[0].label, `App: Quit ${app}`)
        }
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

    it("leaves words that several names have to the search", async () => {
        const made = await run("screen, please", says("System: Lock Screen"))
        assert.deepEqual([made.asked, made.host.visible, made.host.view.rows.length > 1], [[], true, true])
    })

    it("opens the search with the text when nothing fits or the model fails", async () => {
        const none = await run("order a pizza", says("NONE"))
        assert.deepEqual([none.ran, none.host.visible, none.host.view.query], [[], true, "order a pizza"])
        const terms = await run("order a pizza", { code: 1, stderr: "YOU HAVE NOT AGREED TO THE TERMS" })
        assert.ok(terms.host.alerts.some((text) => /sudo fm license/.test(text)) && terms.host.visible)
    })
})

