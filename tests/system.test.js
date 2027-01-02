"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

function launcher() {
    const calls = []
    const timers = []
    const made = setup([plugin("workbench"), plugin("system")], {
        services: {
            open: async (target, options) => { calls.push(["open", target, options]); return { code: made.code ?? 0 } },
            clipboard: { write: (text) => calls.push(["copy", text]) },
            keyStroke: (modifiers, key) => calls.push(["key", modifiers, key]),
            lockScreen: () => calls.push(["lock"]),
            after: (seconds, fn) => timers.push([seconds, fn]),
        },
    })
    return Object.assign(made, { calls, timers })
}

describe("system", () => {
    it("presses the key of a paste once no modifier is held, and after two seconds anyway", async () => {
        const run = async (heldFor) => {
            const { kernel, host, calls, timers } = launcher()
            let turns = 0
            host.heldModifiers = () => turns < heldFor ? ["cmd"] : []
            await kernel.executeCommand("system.paste", { text: "word" })
            const waits = []
            while (timers.length) { const [seconds, fn] = timers.shift(); waits.push(seconds); fn(); turns++ }
            assert.deepEqual(calls, [["copy", "word"], ["key", ["cmd"], "v"]])
            return waits
        }
        assert.deepEqual(await run(0), [0.1])
        assert.deepEqual(await run(2), [0.1, 0.05, 0.05])
        assert.equal((await run(Infinity)).length, 41)
    })

    it("marks a private copy so that the launcher's own clipboard key and clipboard histories leave it out", async () => {
        const { kernel, host, calls } = launcher()
        let item = {}
        globalThis.hs = /** @type {any} */ ({ pasteboard: { writeObjects: (given) => { item = given }, changeCount: 1, types: () => Object.keys(item), readString: () => item["public.utf8-plain-text"] } })
        host.clipboard.writePrivate = require("../CommandLayer.spoon2/host/services/system.js")({}).clipboard.writePrivate
        await kernel.executeCommand("system.copy", { text: "s3cret", isPrivate: true })
        assert.deepEqual([calls, item["public.utf8-plain-text"]], [[], "s3cret"])
        assert.equal(require("../CommandLayer.spoon2/host/services/ambient.js")().ambient.clipboardText(), null)
        delete globalThis.hs
        await kernel.executeCommand("system.copy", { text: "word" })
        assert.deepEqual(calls, [["copy", "word"]])
    })

    it("says that something was copied, also files and what is on the clipboard already, and never what", async () => {
        const { kernel, host, calls } = launcher()
        let isWritten = true
        host.clipboard.writeFiles = (paths) => { calls.push(["files", paths]); return isWritten }
        host.clipboard.writePrivate = () => { calls.push(["private"]) }
        for (const args of [{ text: "word" }, { text: "s3cret", isPrivate: true }, { paths: ["/a"] }, { copied: true }]) await kernel.executeCommand("system.copy", args)
        assert.deepEqual([calls, host.alerts], [[["copy", "word"], ["private"], ["files", ["/a"]]], ["Copied", "Copied", "Copied", "Copied"]])
        isWritten = false
        await kernel.executeCommand("system.copy", { paths: ["/b"] })
        assert.equal(host.alerts.at(-1), "Could not copy the file")
    })

    it("opens several targets in one app by bundle id", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("system.open", { target: ["/a", "/b"], bundle: "com.apple.Preview", application: "Preview" })
        assert.deepEqual(calls, [["open", ["/a", "/b"], { bundle: "com.apple.Preview", application: undefined, reveal: false }]])
    })

    it("does not run a bare open when the target is missing", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("system.open", { target: "" })
        await kernel.executeCommand("system.reveal", {})
        assert.deepEqual(calls, [])
    })

    it("reveals and says so when open fails", async () => {
        const made = launcher()
        made.code = 1
        await made.kernel.executeCommand("system.reveal", { target: "/gone" })
        assert.deepEqual(made.calls, [["open", ["/gone"], { bundle: undefined, application: undefined, reveal: true }]])
        assert.deepEqual(made.host.alerts, ["Could not reveal /gone"])
    })

    it("pastes through the clipboard after the launcher has closed", async () => {
        const { kernel, calls, timers } = launcher()
        await kernel.executeCommand("system.paste", { text: "héllo" })
        assert.deepEqual(calls, [["copy", "héllo"]])
        assert.equal(timers[0][0], 0.1)
        timers[0][1]()
        assert.deepEqual(calls[1], ["key", ["cmd"], "v"])
    })

    it("lists its commands in the palette", async () => {
        const { kernel, host, calls, timers } = launcher()
        kernel.enter({ query: ">" })
        await tick()
        assert.deepEqual(host.labels().filter((label) => /System/.test(label)).sort(), [
            "System: Dismiss Notifications", "System: Eject…", "System: Emoji & Symbols", "System: Empty Trash…",
            "System: Lock Screen", "System: Log Out…", "System: Restart…", "System: Shut Down…", "System: Sleep", "System: Sleep Displays", "System: Start Dictation",
            "System: Start Screen Saver", "System: Toggle Dark Mode", "System: Toggle Hidden Files", "System: Toggle Stage Manager",
        ])
        await host.pick("System: Emoji & Symbols")
        assert.equal(host.visible, false)
        timers[0][1]()
        assert.deepEqual(calls, [["key", ["ctrl", "cmd"], "space"]])
    })

    it("locks the screen", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("system.lockScreen")
        assert.deepEqual(calls, [["lock"]])
    })
})

describe("the switches of macOS", () => {
    const script = (ran) => () => ({ name: "applescript", commands: [{ id: "applescript.run", run: (args) => { ran.push(args) } }] })
    // `values` is what `defaults` has, and a write changes it.
    function start(values = {}, fails = "") {
        const [ran, timers] = [[], []]
        const made = setup([plugin("workbench"), plugin("system"), script(ran)], { services: { after: (seconds, fn) => timers.push([seconds, fn]), isDark: () => false } })
        made.host.answers = (command, [verb, , key, , value]) => {
            if (verb === fails) return { code: 1 }
            if (verb === "write") values[key] = value === "true" ? "1" : "0"
            return verb === "read" ? (key in values ? { stdout: `${values[key]}\n` } : { code: 1, stderr: "does not exist" }) : null
        }
        const beside = async (title) => {
            made.kernel.hide(); made.kernel.enter({ query: `>${title}` })
            for (let turn = 0; turn < 4; turn++) await tick()
            return made.host.view.rows.find((row) => row.label === `System: ${title}`).description
        }
        return Object.assign(made, { ran, timers, values, beside })
    }
    const written = (host) => host.execs.filter(({ args }) => args[0] === "write").map(({ command, args }) => [command, ...args].join(" "))

    it("puts the displays to sleep a second later, once the key is let go", async () => {
        const { kernel, host, timers } = start()
        await kernel.executeCommand("system.sleepDisplays")
        assert.deepEqual([host.execs, timers.map(([seconds]) => seconds)], [[], [1]])
        await timers[0][1]()
        assert.deepEqual(host.execs.map(({ command, args }) => [command, args]), [["/usr/bin/pmset", ["displaysleepnow"]]])
        assert.deepEqual(host.alerts, [])
    })

    it("says when the displays cannot sleep or Stage Manager cannot be switched", async () => {
        const displays = start({}, "displaysleepnow")
        await displays.kernel.executeCommand("system.sleepDisplays")
        await displays.timers[0][1]()
        assert.deepEqual(displays.host.alerts, ["Could not put the displays to sleep"])
        const stage = start({}, "write")
        await stage.kernel.executeCommand("system.toggleStageManager")
        assert.deepEqual(stage.host.alerts, ["Could not switch Stage Manager"])
    })

    it("switches Stage Manager on and off, and says which beside it", async () => {
        const { kernel, host, beside } = start()
        assert.equal(await beside("Toggle Stage Manager"), "Off")
        await kernel.executeCommand("system.toggleStageManager")
        assert.equal(await beside("Toggle Stage Manager"), "On")
        await kernel.executeCommand("system.toggleStageManager")
        assert.equal(await beside("Toggle Stage Manager"), "Off")
        assert.deepEqual(written(host), ["true", "false"].map((value) => `/usr/bin/defaults write com.apple.WindowManager GloballyEnabled -bool ${value}`))
    })

    it("reads whether hidden files are shown, and asks Finder for the other", async () => {
        for (const [value, state, next] of [["1", "On", false], ["YES", "On", false], ["TRUE", "On", false], ["0", "Off", true], [undefined, "Off", true]]) {
            const { kernel, ran, beside } = start(value === undefined ? {} : { AppleShowAllFiles: value })
            assert.equal(await beside("Toggle Hidden Files"), state)
            await kernel.executeCommand("system.toggleHiddenFiles")
            assert.deepEqual(ran, [{ title: "Toggle Hidden Files", script: plugin("system").hiddenFilesScript(next) }])
        }
    })

    it("changes the setting only after Finder has quit, and starts it again", () => {
        const text = plugin("system").hiddenFilesScript(true)
        const order = ['"Finder" to quit', 'error "Finder did not quit"', "AppleShowAllFiles -bool true", 'launch application "Finder"'].map((part) => text.indexOf(part))
        assert.ok(order.every((at, index) => at > (order[index - 1] ?? -1)), String(order))
    })
})

// Rows of each kind Open With takes, and one it does not take.
const things = () => ({
    name: "projects", kinds: { project: "folder" },
    sources: {
        projects: {
            mode: "list", kinds: ["project"], pickers: ["root"],
            rows: () => [
                { kind: "file", id: "/d/a.md", path: "/d/a.md", label: "a.md" },
                { kind: "file", id: "/d/b.MD", path: "/d/b.MD", label: "b.MD" },
                { kind: "file", id: "/d/two", path: "/d/two", paths: ["/d/two", "/d/three"], label: "two" },
                { kind: "folder", id: "/d/sub", path: "/d/sub", label: "sub" },
                { kind: "url", id: "u", url: "https://example.com/a?b=c", label: "link" },
                { kind: "number", id: "n", label: "number" },
            ],
        },
    },
})

const OPENERS = [
    { path: "/Applications/Zed.app", name: "Zed", isDefault: false },
    { path: "/Applications/Preview.app", name: "Preview", isDefault: true },
    { path: "/Old/Xcode.app", name: "Xcode", isDefault: false },
    { path: "/Applications/BBEdit.app", name: "BBEdit", isDefault: false },
    { path: "/Applications/Xcode.app", name: "Xcode", isDefault: false },
]

function openWithLauncher() {
    const calls = []
    const asked = []
    const made = setup([plugin("workbench"), plugin("system"), things], {
        services: {
            open: async (target, options) => { calls.push([target, options.application, options.bundle]); return { code: made.code ?? 0 } },
            openers: (target) => { asked.push(target); return made.openers ?? OPENERS },
        },
    })
    assert.deepEqual(made.problems, [])
    // Picks a thing for Open With from the palette, which shows the apps.
    const choose = async (label) => {
        made.kernel.enter({ query: ">open with" })
        await tick()
        await made.host.pick("File: Open With…")
        await made.host.pick(label)
    }
    return Object.assign(made, { calls, asked, choose })
}

describe("system.openWith", () => {
    it("asks for a file, folder or URL, lists its apps with the default first, and opens it in the one picked", async () => {
        const { host, calls, asked, choose, kernel } = openWithLauncher()
        kernel.enter({ query: ">open with" })
        await tick()
        await host.pick("File: Open With…")
        assert.deepEqual(host.labels().sort(), ["a.md", "b.MD", "link", "sub", "two"])
        await host.pick("a.md")
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [
            ["Preview", "Default"], ["BBEdit", "/Applications/BBEdit.app"], ["Xcode", "/Old/Xcode.app"],
            ["Xcode", "/Applications/Xcode.app"], ["Zed", "/Applications/Zed.app"],
        ])
        await host.pick("Zed")
        assert.equal(host.visible, false)
        await choose("link")
        await host.pick("Preview")
        await choose("sub")
        await host.pick(3)
        assert.deepEqual(asked, ["/d/a.md", "https://example.com/a?b=c", "/d/sub"])
        assert.deepEqual(calls, [
            [["/d/a.md"], "/Applications/Zed.app", undefined],
            [["https://example.com/a?b=c"], "/Applications/Preview.app", undefined],
            [["/d/sub"], "/Applications/Xcode.app", undefined],
        ])
    })

    it("keeps the default first after another app was used, and filters by what is typed", async () => {
        const { host, choose } = openWithLauncher()
        await choose("a.md")
        await host.pick("Zed")
        await choose("a.md")
        assert.equal(host.labels()[0], "Preview")
        await host.type("bbed")
        assert.deepEqual(host.labels(), ["BBEdit"])
    })

    it("is offered on the item itself, and asks only for the app", async () => {
        const { host, kernel, calls } = openWithLauncher()
        kernel.enter()
        await tick()
        host.highlight("a.md")
        kernel.press("cmd+k")
        await tick()
        await host.pick("Open With…")
        await host.pick("BBEdit")
        assert.deepEqual(calls, [[["/d/a.md"], "/Applications/BBEdit.app", undefined]])
    })

    it("opens every file of a selection", async () => {
        const { host, calls, choose } = openWithLauncher()
        await choose("two")
        await host.pick("Zed")
        assert.deepEqual(calls[0][0], ["/d/two", "/d/three"])
    })

    it("keeps the list for 300 seconds per extension, and never an empty one", async () => {
        const made = openWithLauncher()
        const { host, asked, choose } = made
        made.openers = []
        await choose("a.md")
        assert.deepEqual(host.labels(), ["No app opens this"])
        await host.away()
        made.openers = undefined
        await choose("a.md")
        await host.away()
        host.time += 299_000
        await choose("b.MD")
        assert.equal(host.labels()[0], "Preview")
        await host.away()
        assert.deepEqual(asked, ["/d/a.md", "/d/a.md"])
        host.time += 1_000
        await choose("b.MD")
        assert.deepEqual(asked, ["/d/a.md", "/d/a.md", "/d/b.MD"])
    })

    it("says so when the app does not open it, and does nothing without a target or an app", async () => {
        const made = openWithLauncher()
        made.code = 1
        await made.choose("a.md")
        await made.host.pick("Zed")
        assert.deepEqual(made.host.alerts, ["Could not open Zed"])
        const app = { path: "/Applications/Zed.app", name: "Zed" }
        await made.kernel.executeCommand("system.openWith", { target: { kind: "url", url: "no scheme" }, app })
        await made.kernel.executeCommand("system.openWith", { target: { kind: "file", path: "/d/a.md" }, app: "Zed" })
        assert.equal(made.calls.length, 1)
        assert.equal(made.host.alerts.length, 1)
    })

    it("keeps lists apart by kind and extension, scheme, or the file itself", () => {
        const { openWithTarget } = plugin("system")
        const key = (kind, path) => openWithTarget({ kind, path })?.key
        assert.equal(key("folder", "/d/sub"), "folder")
        assert.equal(key("project", "/d.x/sub/"), "folder")
        assert.notEqual(key("folder", "/Applications/Zed.app"), "folder")
        assert.notEqual(key("folder", "/d/x.md"), key("file", "/d/x.md"))
        assert.equal(key("file", "/d/.zshrc"), "path:/d/.zshrc")
        assert.equal(openWithTarget({ kind: "url", url: "HTTPS://a.b" }).key, "scheme:https")
        assert.equal(openWithTarget(undefined), null)
        assert.equal(openWithTarget({ kind: "file", path: "" }), null)
    })
})

describe("the host's openers", () => {
    afterEach(() => { delete globalThis.hs })

    const openers = (target) => {
        const paths = { "com.a": "/Applications/A.app/", "com.b": "/Applications/B.app/" }
        globalThis.hs = /** @type {any} */ ({
            fs: {
                pathToAbsolute: (path) => path === "/link.md" ? "/real.md" : path === "/real.md" ? path : null,
                fileUTI: (path) => path === "/real.md" ? "markdown" : path === "/link.md" ? "public.symlink" : null,
                displayName: (path) => path === "/Applications/B.app/" ? null : "A.app",
            },
            application: {
                pathForFileType: (type) => type === "markdown" ? "/Applications/B.app/" : null,
                pathsForFileType: (type) => type === "markdown" ? ["/Applications/A.app/", "/Applications/B.app/"] : [],
                pathForBundleID: (id) => paths[id] ?? null,
            },
            urlevent: {
                getDefaultHandler: (scheme) => scheme === "https" ? "com.a" : null,
                getAllHandlersForScheme: (scheme) => scheme === "https" ? ["com.b", "com.gone"] : [],
            },
        })
        return require("../CommandLayer.spoon2/host/services/openwith.js")().openers(target)
    }
    const A = { path: "/Applications/A.app", name: "A" }
    const B = { path: "/Applications/B.app", name: "B" }

    it("lists the apps for a file's type, read behind a link, each once", () => {
        assert.deepEqual(openers("/link.md"), [{ ...B, isDefault: true }, { ...A, isDefault: false }])
        assert.deepEqual(openers("/gone.md"), [])
    })

    it("lists the apps for a URL's scheme, also a default that is not among the others", () => {
        assert.deepEqual(openers("https://example.com:8080/a"), [{ ...A, isDefault: true }, { ...B, isDefault: false }])
        assert.deepEqual(openers("zzz:foo"), [])
    })
})

describe("system.dismissNotifications", () => {
    function start(answers, { granted = true } = {}) {
        const timers = []
        const asked = []
        let closes = 0
        const made = setup([plugin("workbench"), plugin("system")], { services: {
            after: (seconds, fn) => timers.push(fn),
            permissions: { granted: () => granted, request: async (id) => { asked.push(id) } },
            notifications: { close: () => answers[Math.min(closes++, answers.length - 1)] },
        } })
        const run = async () => {
            await made.kernel.executeCommand("system.dismissNotifications")
            while (timers.length) timers.shift()()
            return { closes, alerts: made.host.alerts, asked }
        }
        return run()
    }

    it("closes until none is left, and says nothing", async () => {
        assert.deepEqual(await start([{ closed: 2, left: 0 }, { closed: 1, left: 0 }, { closed: 0, left: 0 }]), { closes: 3, alerts: [], asked: [] })
    })

    it("says when there is none, and when one stays", async () => {
        assert.deepEqual((await start([{ closed: 0, left: 0 }])).alerts, ["Found no notifications on screen"])
        assert.deepEqual((await start([{ closed: 1, left: 1 }, { closed: 0, left: 1 }])).alerts, ["One notification could not be closed"])
    })

    it("stops after ten rounds when macOS says closed and they stay", async () => {
        assert.deepEqual(await start([{ closed: 1, left: 0 }]), { closes: 10, alerts: ["There are still notifications on screen"], asked: [] })
    })

    it("asks for the permission and touches nothing without it", async () => {
        const { closes, alerts, asked } = await start([{ closed: 1, left: 0 }], { granted: false })
        assert.deepEqual([closes, alerts.length, asked], [0, 1, ["accessibility"]])
    })
})

describe("the host's notifications", () => {
    afterEach(() => { delete globalThis.hs })

    const named = (name) => `Name:${name}\nTarget:0x0\nSelector:(null)`
    /** An element that records what is pressed on it. */
    const element = (subrole, actions = [], children = [], pressed = []) => ({
        subrole, pressed, children: () => children, actionNames: () => actions,
        performAction: (action) => { if (action.includes("gone")) throw new Error("gone"); pressed.push(action); return true },
    })
    function close(...notifications) {
        const window = element("AXSystemDialog", ["AXRaise"], [element(null, [named("Close")], notifications)])
        globalThis.hs = /** @type {any} */ ({
            accessibilityTimeout: 0, application: { matchingBundleID: (id) => id === "com.apple.notificationcenterui" ? {} : null },
            ax: { applicationElement: () => element(null, [], [window]) },
        })
        const result = require("../CommandLayer.spoon2/host/services/notifications.js")().notifications.close()
        assert.equal(globalThis.hs.accessibilityTimeout, 0)
        return { ...result, pressed: notifications.map((each) => each.pressed) }
    }

    it("closes an alert, a banner and a stack by the action for it only", () => {
        const buttons = ["AXPress", named("Reply"), named("Delete"), named("Join"), named("Show Details")]
        const alert = element("AXNotificationCenterAlert", [...buttons, named("Close")])
        const banner = element("AXNotificationCenterBanner", [named("Schließen"), ...buttons])
        const stack = element("AXNotificationCenterAlertStack", [...buttons, named("Close"), named("Clear All")], [element("AXNotificationCenterAlert", [named("Close")])])
        assert.deepEqual(close(alert, banner, stack), { closed: 3, left: 0, pressed: [[named("Close")], [named("Schließen")], [named("Clear All")]] })
        assert.deepEqual(stack.children()[0].pressed, [])
    })

    it("leaves one without a known close, with a longer name for it, or with two of that name", () => {
        const unknown = element("AXNotificationCenterAlert", ["AXPress", named("Reply")])
        const longer = element("AXNotificationCenterAlert", [named("Close Ticket"), named("Close and Delete")])
        const twice = element("AXNotificationCenterAlert", [named("Close"), named("Close")])
        assert.deepEqual(close(unknown, longer, twice), { closed: 0, left: 3, pressed: [[], [], []] })
    })

    it("closes what is in a stack that has no action for all", () => {
        const inner = element("AXNotificationCenterAlert", [named("Close")])
        assert.equal(close(element("AXNotificationCenterAlertStack", ["AXPress"], [inner])).closed, 1)
        assert.deepEqual(inner.pressed, [named("Close")])
    })

    it("presses nothing in another structure, and finds nothing without Notification Centre", () => {
        assert.deepEqual(close(element("AXSomethingNew", [named("Close")])), { closed: 0, left: 0, pressed: [[]] })
        globalThis.hs.application.matchingBundleID = () => null
        assert.deepEqual(require("../CommandLayer.spoon2/host/services/notifications.js")().notifications.close(), { closed: 0, left: 0 })
    })

    it("goes on after one that is gone by itself", () => {
        const gone = element("AXNotificationCenterBanner", ["Name:Close\ngone"])
        assert.deepEqual(close(gone, element("AXNotificationCenterAlert", [named("Close")])), { closed: 1, left: 1, pressed: [[], [named("Close")]] })
    })
})
