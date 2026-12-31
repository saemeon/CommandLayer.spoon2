"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

// A screen beside the main one, below its menu bar: 1440 by 875 usable points.
const SCREEN = { x: 1512, y: 25, w: 1440, h: 875 }
const win = (id, title, app, more = {}) => ({ id, title, app, appId: `com.example.${app.toLowerCase()}`, minimized: false, frame: { x: 0, y: 0, w: 100, h: 100 }, screen: SCREEN, ...more })
const WINDOWS = [win(11, "Inbox", "Mail"), win(12, "design.md", "Code"), win(13, "", "Finder"), win(14, "Old", "Notes")]

function launcher({ settings, focused = WINDOWS[0], ok = true, windows = WINDOWS } = {}) {
    const calls = []
    const timers = []
    const record = (name) => (...args) => { calls.push([name, ...args]); return ok }
    const made = setup([plugin("workbench"), plugin("windows")], {
        settings,
        services: {
            after: (seconds, fn) => timers.push(fn),
            windows: {
                list: (source) => { calls.push(["list", source]); return windows },
                observe: () => calls.push(["observe"]), unobserve: () => calls.push(["unobserve"]),
                focused: () => focused,
                focus: record("focus"), close: record("close"), minimize: record("minimize"),
                toggleFullScreen: record("toggleFullScreen"), setFrame: record("setFrame"), moveToNextScreen: record("moveToNextScreen"),
            },
        },
    })
    return Object.assign(made, { calls, timers, actions: () => calls.filter((call) => call[0] !== "list") })
}

describe("windows", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("works out a unit's frame on a screen that is not at the origin", () => {
        const { unitFrame } = plugin("windows")
        assert.deepEqual(unitFrame(SCREEN, [0.5, 0, 0.5, 1]), { x: 2232, y: 25, w: 720, h: 875 })
        assert.deepEqual(unitFrame(SCREEN, [1 / 3, 0, 1 / 3, 1]), { x: 1992, y: 25, w: 480, h: 875 })
        assert.deepEqual(unitFrame(SCREEN, [0.5, 0.5, 0.5, 0.5]), { x: 2232, y: 463, w: 720, h: 438 })
        assert.deepEqual(unitFrame(SCREEN, [0.15, 0.1, 0.7, 0.8]), { x: 1728, y: 113, w: 1008, h: 700 })
    })

    it("lists windows in the order it gets them with the one you were in last", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter({ query: "windows " })
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [
            ["design.md", "Window · Code"], ["Finder", "Window · Finder"], ["Old", "Window · Notes"], ["Inbox", "Window · Mail"],
        ])
        assert.deepEqual(host.view.rows[0].icon, { app: "com.example.code" })
        assert.deepEqual(calls[0], ["list", "recent"])
    })

    it("says which windows are minimised", async () => {
        const { kernel, host } = launcher({ windows: [win(12, "design.md", "Code", { minimized: true })] })
        kernel.enter({ query: "windows " })
        await tick()
        assert.equal(host.view.rows[0].description, "Window · Code · minimised")
    })

    it("lets the host watch who gets focus while the list needs it, from the start to the end", () => {
        for (const [settings, expected] of [["{}", ["observe", "unobserve"]], ['{ "windows.source": "ordered" }', ["unobserve"]], ['{ "windows.enabled": false }', []]]) {
            const { kernel, timers, calls } = launcher({ settings })
            for (const fn of timers.splice(0)) fn()
            kernel.stop()
            assert.deepEqual(calls.map(([name]) => name), expected, settings)
        }
    })

    it("finds a window by its app's name and focuses it", async () => {
        const { kernel, host, actions, calls } = launcher({ settings: '{ "windows.source": "all", "windows.limit": 3 }' })
        kernel.enter()
        await tick()
        // windows.limit is 3, so the fourth window, of Notes, is not listed.
        await host.type("notes")
        assert.equal(host.labels().includes("Old"), false)
        assert.deepEqual(calls[0], ["list", "all"])
        await host.type("code")
        await host.pick("design.md")
        assert.deepEqual(actions(), [["focus", 12]])
    })

    it("moves the window you were in without asking", async () => {
        const { kernel, host, actions } = launcher({ settings: '{ "windows.animationDuration": 0.2 }' })
        kernel.enter({ query: ">" })
        await tick()
        await host.type(">Window: Left Half")
        await host.pick("Window: Left Half")
        assert.deepEqual(actions(), [["setFrame", 11, { x: 1512, y: 25, w: 720, h: 875 }, 0.2]])
    })

    it("moves the window you are in with one key, where the controls are tiles, and closes", async () => {
        const { kernel, host, actions, problems } = launcher({ settings: '{ "pickers": { "windows.controls": { "presenter": "keyPanel" } } }' })
        assert.deepEqual(problems, [])
        const panel = host.presenters.keyPanel
        const press = async (letter) => {
            kernel.executeCommand("windows.showControls")
            await tick()
            panel.onPick(panel.view.rows.findIndex((row) => row.mnemonic === letter), [])
            await tick()
            assert.equal(kernel.isOpen(), false)
        }
        kernel.executeCommand("windows.showControls")
        await tick()
        assert.deepEqual(panel.view.rows.map((row) => `${row.mnemonic} ${row.label}`), [
            "s Left Half", "f Right Half", "e Top Half", "d Bottom Half", "j Left Third", "k Middle Third", "l Right Third", "u Left Two Thirds",
            "m Maximise", "c Centre", "n Move to Next Screen", "t Toggle Full Screen",
        ])
        kernel.hide()
        await press("f")
        await press("n")
        assert.deepEqual(actions(), [["setFrame", 11, { x: 2232, y: 25, w: 720, h: 875 }, 0], ["moveToNextScreen", 11, 0]])
    })

    it("asks which window when none has focus, and always for Focus", async () => {
        const none = launcher({ focused: null })
        none.kernel.executeCommand("windows.close")
        await tick()
        assert.equal(none.host.view.placeholder, "Which window")
        await none.host.pick("Old")
        assert.deepEqual(none.actions(), [["close", 14]])
        const some = launcher()
        some.kernel.executeCommand("windows.focus")
        await tick()
        assert.equal(some.host.visible, true)
        assert.deepEqual(some.actions(), [])
    })

    it("offers the moves on a window row", async () => {
        const { kernel, host, actions } = launcher()
        kernel.enter({ query: "windows " })
        await tick()
        host.highlight("Old")
        kernel.press("cmd+k")
        await tick()
        await host.type("next")
        await host.pick("Move to Next Screen")
        assert.deepEqual(actions(), [["moveToNextScreen", 14, 0]])
    })

    it("minimises and toggles full screen by id", async () => {
        const { kernel, actions } = launcher()
        await kernel.executeCommand("windows.minimize")
        await kernel.executeCommand("windows.toggleFullScreen")
        assert.deepEqual(actions(), [["minimize", 11], ["toggleFullScreen", 11]])
    })

    it("moves to a layout of your own, by name from a key or picked", async () => {
        const settings = '{ "windows.layouts": [{ "title": "Reading", "unit": [0.25, 0, 0.5, 1] }, { "title": "Broken", "unit": [1, 2] }] }'
        const { kernel, host, actions } = launcher({ settings })
        await kernel.executeCommand("windows.move", { layout: "reading" })
        assert.deepEqual(actions(), [["setFrame", 11, { x: 1872, y: 25, w: 720, h: 875 }, 0]])
        kernel.executeCommand("windows.move")
        await tick()
        assert.deepEqual(host.labels().slice(0, 3), ["Reading", "Maximise", "Left Half"])
        await host.pick("Maximise")
        assert.deepEqual(actions()[1], ["setFrame", 11, SCREEN, 0])
        assert.match(kernel.getProblems().map((problem) => problem.message).join("\n"), /windows.layouts, entry 2, unit: needs 4 values/)
    })

    it("says so when a layout has no such name or the window did not move", async () => {
        const { kernel, host } = launcher({ ok: false })
        await kernel.executeCommand("windows.move", { layout: "nowhere" })
        await kernel.executeCommand("windows.leftHalf")
        assert.deepEqual(host.alerts, ['There is no layout "nowhere"', "Could not move Inbox"])
    })
})

describe("windows.provider", () => {
    // The tools are installed at the paths given, and focus arrives `delay` timers after it is asked for.
    function provided(provider, { installed, delay = 1, answers, ok = true, settings = {}, focused = 11 } = {}) {
        const log = []
        let current = focused
        let wanted = null
        const made = setup([plugin("workbench"), plugin("windows")], {
            settings: JSON.stringify({ "windows.provider": provider, ...settings }),
            services: {
                fs: { exists: (path) => installed.includes(path) },
                after: (seconds, fn) => setImmediate(() => {
                    if (wanted !== null && delay-- <= 1) { current = wanted; wanted = null }
                    fn()
                }),
                windows: {
                    list: () => WINDOWS, observe() {}, unobserve() {},
                    focused: () => WINDOWS.find((each) => each.id === current),
                    focus: (id) => { log.push(["focus", id]); if (ok) wanted = id; return ok },
                    setFrame: (...args) => { log.push(["setFrame", ...args]); return true },
                    toggleFullScreen: (id) => { log.push(["toggleFullScreen", id]); return true },
                    moveToNextScreen: (id) => { log.push(["moveToNextScreen", id]); return true },
                },
            },
        })
        made.host.answers = (command, args) => { log.push([command, ...args, `focus on ${current}`]); return answers }
        return Object.assign(made, { log })
    }
    const messages = (kernel) => kernel.getProblems().map((problem) => problem.message)
    const RECTANGLE = "/Applications/Rectangle.app"
    const RAYCAST = "/Applications/Raycast.app"
    const YABAI = "/opt/homebrew/bin/yabai"
    const AEROSPACE = "/usr/local/bin/aerospace"

    it("sends a layout to Rectangle's URL scheme, in the background", async () => {
        const { kernel, log } = provided("rectangle", { installed: [RECTANGLE] })
        await kernel.executeCommand("windows.leftTwoThirds")
        await kernel.executeCommand("windows.moveToNextScreen")
        await tick()
        assert.deepEqual(log, [
            ["/usr/bin/open", "-g", "rectangle://execute-action?name=first-two-thirds", "focus on 11"],
            ["/usr/bin/open", "-g", "rectangle://execute-action?name=next-display", "focus on 11"],
        ])
        assert.deepEqual(messages(kernel), [])
    })

    it("sends a layout to Raycast's deeplinks", async () => {
        const { kernel, log } = provided("raycast", { installed: [RAYCAST] })
        await kernel.executeCommand("windows.topLeft")
        await kernel.executeCommand("windows.toggleFullScreen")
        assert.deepEqual(log.map((call) => call[2]), [
            "raycast://extensions/raycast/window-management/top-left-quarter",
            "raycast://extensions/raycast/window-management/toggle-fullscreen",
        ])
    })

    it("sends a layout to yabai with the window's id, without focusing it", async () => {
        const { kernel, log } = provided("yabai", { installed: [YABAI], focused: 12 })
        const window = { kind: "window", id: "14", window: 14, label: "Old" }
        await kernel.executeCommand("windows.rightThird", { window })
        await kernel.executeCommand("windows.move", { window, layout: "centre" })
        await kernel.executeCommand("windows.moveToNextScreen", { window })
        await kernel.executeCommand("windows.toggleFullScreen", { window })
        assert.deepEqual(log, [
            [YABAI, "-m", "window", "14", "--grid", "1:3:2:0:1:1", "focus on 12"],
            [YABAI, "-m", "window", "14", "--grid", "10:20:3:1:14:8", "focus on 12"],
            [YABAI, "-m", "window", "14", "--display", "next", "focus on 12"],
            [YABAI, "-m", "window", "14", "--toggle", "native-fullscreen", "focus on 12"],
        ])
    })

    it("sends the next screen and full screen to AeroSpace, and says it has no layouts", async () => {
        const { kernel, host, log } = provided("aerospace", { installed: [AEROSPACE] })
        await kernel.executeCommand("windows.moveToNextScreen")
        await kernel.executeCommand("windows.toggleFullScreen")
        await kernel.executeCommand("windows.leftHalf")
        assert.deepEqual(log, [
            [AEROSPACE, "move-node-to-monitor", "--window-id", "11", "--wrap-around", "next", "focus on 11"],
            [AEROSPACE, "macos-native-fullscreen", "--window-id", "11", "focus on 11"],
        ])
        assert.deepEqual(host.alerts, ['AeroSpace has no "Left Half"'])
    })

    it("waits until a picked window has focus before a tool that moves the focused one", async () => {
        const { kernel, log } = provided("rectangle", { installed: [RECTANGLE], delay: 4 })
        await kernel.executeCommand("windows.leftHalf", { window: { kind: "window", id: "14", window: 14, label: "Old" } })
        assert.deepEqual(log, [["focus", 14], ["/usr/bin/open", "-g", "rectangle://execute-action?name=left-half", "focus on 14"]])
    })

    it("moves nothing when the picked window is gone or never gets focus", async () => {
        const window = { kind: "window", id: "14", window: 14, label: "Old" }
        const gone = provided("raycast", { installed: [RAYCAST], ok: false })
        await gone.kernel.executeCommand("windows.leftHalf", { window })
        assert.deepEqual([gone.host.execs, gone.host.alerts], [[], ["Old is gone"]])
        const stuck = provided("raycast", { installed: [RAYCAST], delay: 1000 })
        await stuck.kernel.executeCommand("windows.leftHalf", { window })
        assert.deepEqual([stuck.host.execs, stuck.host.alerts], [[], ["Could not focus Old"]])
    })

    it("says so when the tool does not have the layout, one of your own included", async () => {
        const settings = { "windows.layouts": [{ title: "Reading", unit: [0.25, 0, 0.5, 1] }] }
        const { kernel, host, log } = provided("rectangle", { installed: [RECTANGLE], settings })
        await kernel.executeCommand("windows.centre")
        await kernel.executeCommand("windows.toggleFullScreen")
        await kernel.executeCommand("windows.move", { layout: "reading" })
        assert.deepEqual(host.alerts, ['Rectangle has no "Centre"', 'Rectangle has no "Toggle Full Screen"', 'Rectangle has no "Reading"'])
        assert.deepEqual(log, [])
    })

    it("reports a tool that is not installed, and uses no other in its place", async () => {
        const { kernel, host, log } = provided("yabai", { installed: [RECTANGLE, RAYCAST, AEROSPACE] })
        await tick()
        assert.deepEqual(messages(kernel), ['windows.provider is "yabai", but yabai is not installed, so the layout commands do nothing'])
        await kernel.executeCommand("windows.leftHalf")
        await kernel.executeCommand("windows.moveToNextScreen")
        assert.deepEqual(host.alerts, ["yabai is not installed", "yabai is not installed"])
        assert.deepEqual(log, [])
    })

    it("reports nothing while the plugin is off or the moves are Hammerspoon's", async () => {
        const off = provided("yabai", { installed: [], settings: { "windows.enabled": false } })
        const own = provided("hammerspoon", { installed: [] })
        await tick()
        assert.deepEqual([messages(off.kernel), messages(own.kernel)], [[], []])
        await own.kernel.executeCommand("windows.toggleFullScreen")
        assert.deepEqual(own.log, [["toggleFullScreen", 11]])
    })

    it("says so when the tool fails", async () => {
        const { kernel, host } = provided("yabai", { installed: [YABAI], answers: { code: 1, stderr: "could not locate the next display" } })
        await kernel.executeCommand("windows.moveToNextScreen")
        assert.deepEqual(host.alerts, ["yabai failed: Move to Next Screen"])
        assert.match(host.logs.join("\n"), /could not locate the next display/)
    })
})

describe("the windows service", () => {
    function service({ focused = null, windows = [] } = {}) {
        const log = []
        const filters = []
        const hsWindow = (id, more = {}) => ({
            id, title: `w${id}`, pid: 5, isStandard: true, isMinimized: false, application: { name: "A", bundleID: "a" }, frame: null, screen: null,
            focus: () => { log.push(["focus", id]); return true }, raise: () => { log.push(["raise", id]); return true },
            unminimize: () => { log.push(["unminimize", id]); return true }, ...more,
        })
        const all = windows.map(([id, more]) => hsWindow(id, more))
        globalThis.hs = /** @type {any} */ ({
            appinfo: { pid: 7 },
            window: { focusedWindow: () => focused && hsWindow(...focused), forID: (id) => all.find((each) => each.id === id) ?? null, orderedWindows: () => all.slice(0, 1) },
            windowfilter: { create: (rules) => { const filter = { rules, listeners: [], windows: (order) => { log.push(["windows", order]); return all }, on(event, fn) { this.listeners.push(fn) }, off(event, fn) { this.listeners = this.listeners.filter((each) => each !== fn) } }; filters.push(filter); return filter } },
        })
        return { log, filters, windows: require("../CommandLayer.spoon2/host/services/windows.js")({}).windows }
    }
    const WINDOWS_OF = [[1, {}], [2, { isMinimized: true }], [3, { isStandard: false }], [4, { pid: 7 }]]

    it("lists the windows last used first, without dialogs and its own, from one filter with one listener", () => {
        const { windows, log, filters } = service({ windows: WINDOWS_OF })
        windows.observe()
        assert.deepEqual(windows.list().map((each) => [each.id, each.minimized]), [[1, false], [2, true]])
        assert.deepEqual(log, [["windows", "focusedLast"]])
        assert.deepEqual(filters.map((filter) => [filter.rules, filter.listeners.length]),
            [[{ default: { visible: null, allowRoles: ["AXStandardWindow", "AXDialog"] } }, 1]])
        assert.deepEqual(windows.list("ordered").map((each) => each.id), [1])
        windows.unobserve()
        assert.equal(filters[0].listeners.length, 0)
    })

    it("does not take Finder's desktop for a window", () => {
        assert.equal(service({ focused: [9, { isStandard: false }] }).windows.focused(), null)
        assert.equal(service({ focused: [9] }).windows.focused().id, 9)
        assert.equal(service().windows.focused(), null)
    })

    it("brings a window out of the Dock, gives it focus and raises it", () => {
        const { windows, log } = service({ windows: WINDOWS_OF })
        assert.deepEqual([windows.focus(1), windows.focus(2), windows.focus(99)], [true, true, false])
        assert.deepEqual(log, [["focus", 1], ["raise", 1], ["unminimize", 2], ["focus", 2], ["raise", 2]])
    })
})
