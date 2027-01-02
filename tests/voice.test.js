"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

// The listener that a test gives, in place of the real one.
let listener = null

// The Spoon VoiceInput around that listener: it ends after a silence or the longest time, as the real one.
function voiceInput(ear, now, after) {
    const methods = {
        isBuilt: () => ear.isBuilt(),
        build: async () => { const error = await ear.build(); if (error) throw new Error(`VoiceInput: ${error}`) },
        listen({ languages, silence, longest, escape = true, onResult, onError, onCancel }) {
            const began = now()
            let [last, changed, over] = ["", 0, false]
            const heard = (what) => {
                if (over) return
                over = true
                if (!what) onCancel()
                else if (what.error) onError(what.error)
                else onResult(what)
            }
            const listening = ear.listen(languages, heard, (text) => { if (text.trim() !== last) { last = text.trim(); changed = now() } }, escape)
            const look = () => {
                if (over) return
                const quiet = silence()
                if (now() - began >= longest * 1000 || (quiet > 0 && last && now() - changed >= quiet * 1000)) listening.finish()
                else after(0.2, look)
            }
            look()
            return listening
        },
    }
    return {
        list: () => ear ? [{ name: "VoiceInput", actions: [] }] : [], properties: () => [],
        call(name, method, args) {
            if (!ear || name !== "VoiceInput") return { found: false }
            try { return { found: true, value: methods[method](...args) } } catch (error) { return { found: true, error: error.message } }
        },
    }
}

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
        : ["Window: Left Half", "Window: Left Third", "Window: Top Left", "Window: Top Right", "Window: Maximize", "Window: Center", "Window: Move to Next Screen", "Desktops: Next Desktop", "System: Sleep"].map((label) => ({ label, command: label })) }

    it("finds the command, with it for the window", async () => {
        const { clearMatch, rowsToSay } = require("../CommandLayer.spoon2/lib/spoken.js")
        const rows = await rowsToSay(cl, [])
        const label = (said) => clearMatch(said, rows)?.label ?? null
        for (const [said, wanted] of [["put window in top right", "Top Right"], ["Please move this window to the top left corner.", "Top Left"], ["put it on the left", "Left Half"],
            ["maximise this window", "Maximize"], ["center the window", "Center"], ["move it to the next display", "Move to Next Screen"]]) assert.equal(label(said), `Window: ${wanted}`, said)
        // Too little, or another thing than a window.
        for (const said of ["put it down", "move left", "put Safari on the left", "put the Mac to sleep", "move this file to the trash"]) assert.equal(label(said), null, said)
    })
})

// The launcher with some commands and the real apps plugin, for what follows a spoken text.
function speakWorld(plugins, { settings = {}, services = {}, answer = () => null, extra = [] } = {}) {
    const [timers, ran] = [[], []]
    const command = (id, title, more = {}) => ({ id, title, category: "System", run: (args) => { ran.push([id, args]) }, ...more })
    const others = () => ({ name: "others", context: { wholeSelectedText: async () => ({ kind: "text", text: "hello" }) }, commands: [
        command("others.dark", "Toggle Dark Mode"), command("others.lock", "Lock Screen"), command("others.saver", "Start Screen Saver"),
        command("others.restart", "Restart", { confirm: "Restart now?" }), command("others.brave", "New Window", { category: "Brave Browser" }),
        command("others.take", "Take", { palette: false }), command("others.watch", "Watch ${title}", { prefix: "watch ", args: { title: { text: true } } }),
    ] })
    const apps = (cl) => {
        const real = plugin("apps")(cl)
        return { ...real, commands: real.commands.map((each) => each.id === "apps.open" ? { ...each, run: ({ app: [app] }) => { ran.push(["apps.open", app.label]) } } : each) }
    }
    const made = setup([plugin("workbench"), others, apps, ...plugins.map((name) => plugin(name)), ...extra], { settings: JSON.stringify({ ...(plugins.includes("fm") ? { "fm.enabled": true } : {}), ...settings }), services: {
        after: (seconds, fn) => { timers.push([made.host.time + seconds * 1000, fn]) }, hasProgram: () => true,
        expand: (path) => path, fs: { exists: () => false }, applications: { running: () => [], frontmost: () => null }, spoons: voiceInput(listener, () => made.host.time, (seconds, fn) => { timers.push([made.host.time + seconds * 1000, fn]) }), ...services,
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
    it("listens in the theme of the launcher, and without one where the Spoon cannot take it, with a problem shown once", async () => {
        const theme = { extends: "Amber", colors: { border: "#FF0033" } }
        async function dictate(error, times = 1) {
            const given = []
            const call = (name, method, [options] = []) => {
                if (method === "isBuilt") return { found: true, value: true }
                given.push(options.theme)
                return error && (options.theme || !/theme/.test(error)) ? { found: true, error } : { found: true, value: { finish: options.onCancel, cancel() {} } }
            }
            const { kernel, host } = setup([plugin("voice")], {
                settings: '{ "quickOpen.style": { "borderColor": "#FF0033" } }',
                services: { spoons: { list: () => [{ name: "VoiceInput", actions: [] }], properties: () => [], call } },
            })
            // The second press of each two ends what the first began.
            for (let i = 0; i < 2 * times - 1; i++) await kernel.executeCommand("voice.dictate")
            return [given, kernel.getProblems().map(({ message }) => message), host.alerts]
        }
        assert.deepEqual(await dictate(""), [[theme], [], []])
        const wrong = 'VoiceInput: there is no theme "Gone"'
        assert.deepEqual(await dictate(wrong, 2), [[theme, undefined, undefined], [`Voice listens in its own colours. ${wrong}`], []])
        // Another mistake is told as before, and is not tried again.
        assert.deepEqual(await dictate("VoiceInput: no microphone"), [[theme], [], ["Voice: no microphone"]])
    })

    it("has a key in every app while the Spoon is loaded, which the person can change or take away", () => {
        const keys = (names, keybindings = null) => {
            const { kernel, problems } = setup([plugin("voice")], { keybindings, services: { spoons: { list: () => names.map((name) => ({ name, actions: [] })), properties: () => [], call: () => ({ found: false }) } } })
            return [problems, kernel.chords().global]
        }
        assert.deepEqual(keys([]), [[], []])
        assert.deepEqual(keys(["VoiceInput"]), [[], ["ctrl+alt+v"]])
        // The same key in the person's own file, as the documentation said before, is no mistake.
        assert.deepEqual(keys(["VoiceInput"], '[{ "key": "ctrl+alt+v", "global": true, "command": "voice.search" }]'), [[], ["ctrl+alt+v"]])
        assert.deepEqual(keys(["VoiceInput"], '[{ "key": "ctrl+alt+v", "command": "-voice.search" }]'), [[], []])
    })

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

    it("dictates into the app in front, and runs nothing of what was said", async () => {
        const pasted = []
        const system = () => ({ name: "system", commands: [{ id: "system.paste", title: "Paste", palette: false, run: ({ text }) => { pasted.push(text) } }] })
        const made = world({ heard: { text: " Dark mode \n" }, extra: [system], settings: { "voice.confirm": false } })
        const { run, released } = made.kernel.getCommands().find(({ id }) => id === "voice.dictate")
        assert.ok(run)
        made.kernel.executeCommand("voice.dictate")
        await wait()
        made.host.time += 900
        released()
        await wait()
        assert.deepEqual([pasted, made.ran, made.host.alerts], [["Dark mode"], [], []])
        const silent = world({ heard: { text: " " }, extra: [system] })
        silent.kernel.executeCommand("voice.dictate")
        await wait()
        silent.kernel.executeCommand("voice.dictate")
        await wait()
        assert.deepEqual([pasted.length, silent.host.alerts], [1, ["Nothing heard"]])
    })

    it("shows what was dictated in the launcher first, where it can be changed", async () => {
        for (const [leave, wanted] of [[(host) => host.pick(0), ["Two words."]], [async (host) => { await host.type("Three words."); await host.pick(0) }, ["Three words."]], [(host) => host.escape(), []]]) {
            const pasted = []
            const system = () => ({ name: "system", commands: [{ id: "system.paste", title: "Paste", palette: false, run: ({ text }) => { pasted.push(text) } }] })
            const made = world({ heard: { text: "Two words." }, extra: [system] })
            made.kernel.executeCommand("voice.dictate")
            await wait()
            made.kernel.executeCommand("voice.dictate")
            await wait()
            assert.deepEqual([made.host.visible, made.host.view.query, pasted], [true, "Two words.", []])
            await leave(made.host)
            await wait()
            assert.deepEqual([pasted, JSON.stringify(made.host.saved ?? "").includes("words")], [wanted, false])
        }
    })

    it("shows it in a form with several lines, and writes what is left there", async () => {
        for (const [answers, wanted] of [[{ text: "One.\nTwo." }, ["One.\nTwo."]], [undefined, []]]) {
            const pasted = []
            const forms = []
            const system = () => ({ name: "system", commands: [{ id: "system.paste", run: ({ text }) => { pasted.push(text) } }] })
            const form = () => ({ name: "form", commands: [{ id: "form.open", run: async (asked) => { forms.push(asked.fields); return answers } }] })
            const made = world({ heard: { text: "One. Two." }, extra: [system, form] })
            made.kernel.executeCommand("voice.dictate")
            await wait()
            made.kernel.executeCommand("voice.dictate")
            await wait()
            assert.deepEqual([forms, pasted], [[[{ name: "text", placeholder: "Text", value: "One. Two.", multiline: true }]], wanted])
        }
    })

    it("gives Dictate the words, the replacements, the clean-up and the muting that are set, and Speak a Command none", async () => {
        async function use(id, settings, error = "") {
            const given = []
            const pasted = []
            const call = (name, method, [options] = []) => {
                if (method === "isBuilt") return { found: true, value: true }
                given.push(Object.fromEntries(["words", "replace", "cleanUp", "mute"].filter((each) => each in options).map((each) => [each, options[each]])))
                return error ? { found: true, error } : { found: true, value: { finish: () => options.onResult({ text: "Quarto", heard: "um cordo", guesses: [], problem: "the model is not there" }), cancel() {} } }
            }
            const system = () => ({ name: "system", commands: [{ id: "system.paste", run: ({ text }) => { pasted.push(text) } }] })
            const { kernel, host, problems } = setup([plugin("voice"), system], { settings: JSON.stringify(settings), services: { spoons: { list: () => [{ name: "VoiceInput", actions: [] }], properties: () => [], call } } })
            assert.deepEqual(problems, [])
            await kernel.executeCommand(id)
            if (!error && id === "voice.dictate") await kernel.executeCommand(id)
            await wait()
            return { given, pasted, alerts: host.alerts, problems: kernel.getProblems() }
        }
        const all = { "voice.words": ["Zotero"], "voice.replace": { cordo: "Quarto" }, "voice.cleanUp": true, "voice.mute": true, "voice.confirm": false }
        // The text is there also when the clean-up failed, and why is said.
        assert.deepEqual(await use("voice.dictate", all), { given: [{ words: ["Zotero"], replace: { cordo: "Quarto" }, cleanUp: true, mute: true }], pasted: ["Quarto"], alerts: ["Not cleaned up: the model is not there"], problems: [] })
        assert.deepEqual((await use("voice.dictate", {})).given, [{}])
        assert.deepEqual((await use("voice.search", all)).given, [{}])
        // An older Spoon names all its options, `theme` too. That is no fault of the theme.
        const old = 'VoiceInput: there is no option "words". There are: languages, theme'
        assert.deepEqual(await use("voice.dictate", all, old), { given: [{ words: ["Zotero"], replace: { cordo: "Quarto" }, cleanUp: true, mute: true }], pasted: [], alerts: [`Voice: ${old.slice(12)}`], problems: [] })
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

    it("finds no command that the person switched off", async () => {
        const { rowsToSay, matchPrefix } = require("../CommandLayer.spoon2/lib/spoken.js")
        const rows = [{ kind: "command", command: "a.off", label: "Off" }, { kind: "command", command: "a.on", label: "On" }]
        const cl = {
            setting: (name) => name === "quickOpen.without" ? ["a.off"] : [], getSources: () => [], getRows: async (name) => name === "commands" ? rows : [],
            getCommands: () => [{ id: "a.off", prefix: "watch ", args: { text: { text: true } } }],
        }
        assert.deepEqual((await rowsToSay(cl)).map((row) => row.command), ["a.on"])
        assert.equal(matchPrefix(cl, { text: "watch house" }, ["watch"]), null)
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

    it("says so when the Spoon cannot start to listen, or is not loaded", async () => {
        const made = world()
        listener.listen = () => { throw new Error('VoiceInput: the option "languages" must be a list') }
        await made.press()
        await made.press()
        assert.deepEqual(made.host.alerts, Array(2).fill('Voice: the option "languages" must be a list'))
        listener = null
        const without = speakWorld(["voice"])
        without.kernel.executeCommand("voice.search")
        await wait()
        assert.match(without.host.alerts.join(), /Spoon VoiceInput.*init\.js/)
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
