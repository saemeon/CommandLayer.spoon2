"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

// A screen beside the main one, below its menu bar: 1440 by 875 usable points.
const SCREEN = { x: 1512, y: 25, w: 1440, h: 875 }
const DISPLAY = { id: "B", name: "DELL" }
const win = (id, title, app, more = {}) => ({ id, title, app, appId: `com.example.${app.toLowerCase()}`, minimized: false, frame: { x: 0, y: 0, w: 100, h: 100 }, screen: SCREEN, display: DISPLAY, ...more })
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
                remembered: () => null, remember() {}, displays: () => [],
                observe: () => calls.push(["observe"]), unobserve: () => calls.push(["unobserve"]),
                focused: () => focused, get: (id) => windows.find((each) => each.id === id) ?? null,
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

    it("works out a layout's frame on a screen that is not at the origin", () => {
        const { layoutFrame, LAYOUTS } = plugin("windows")
        const now = { x: 2500, y: 300, w: 600, h: 400 }
        const builtin = (id) => layoutFrame(SCREEN, LAYOUTS.find((layout) => layout.id === id), now)
        const expected = {
            rightHalf: [2232, 25, 720, 875], middleThird: [1992, 25, 480, 875], bottomRight: [2232, 463, 720, 438],
            maximizeHeight: [2500, 25, 600, 875], maximizeWidth: [1512, 300, 1440, 400],
            firstFourth: [1512, 25, 360, 875], secondFourth: [1872, 25, 360, 875], thirdFourth: [2232, 25, 360, 875], lastFourth: [2592, 25, 360, 875],
            topLeftSixth: [1512, 25, 480, 438], topMiddleSixth: [1992, 25, 480, 438], topRightSixth: [2472, 25, 480, 438],
            bottomLeftSixth: [1512, 463, 480, 438], bottomMiddleSixth: [1992, 463, 480, 438], bottomRightSixth: [2472, 463, 480, 438],
        }
        for (const [id, [x, y, w, h]] of Object.entries(expected)) assert.deepEqual(builtin(id), { x, y, w, h }, id)
    })

    it("takes sizes and offsets in points before shares, and keeps what a layout leaves out", () => {
        const { layoutFrame } = plugin("windows")
        const now = { x: 2500, y: 300, w: 600, h: 400 }
        for (const [layout, [x, y, w, h]] of /** @type {[any, number[]][]} */ ([
            [{ x: 100, y: 50, width: 1280, height: 720 }, [1612, 75, 1280, 720]],
            [{ width: 400 }, [2500, 300, 400, 400]],
            // 2500 + 800 is past the right edge at 2952, and 300 + 700 past the bottom at 900.
            [{ width: 800, height: 700 }, [2152, 200, 800, 700]],
            [{ width: 2000 }, [1512, 300, 2000, 400]],
            [{ unit: [1, 0, 0, 1], width: 420 }, [2532, 25, 420, 875]],
            [{ unit: [0, 0, 0.5, 1], x: 0, y: 30 }, [1512, 55, 720, 875]],
            [{ x: 1000, width: 800 }, [2512, 300, 800, 400]],
        ])) assert.deepEqual(layoutFrame(SCREEN, layout, now), { x, y, w, h }, JSON.stringify(layout))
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
            "m Maximize", "c Center", "r Restore", "n Move to Next Screen", "t Toggle Full Screen",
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
        assert.deepEqual(host.labels().slice(0, 3), ["Reading", "Maximize", "Left Half"])
        await host.pick("Maximize")
        assert.deepEqual(actions()[1], ["setFrame", 11, SCREEN, 0])
        assert.match(kernel.getProblems().map((problem) => problem.message).join("\n"), /windows.layouts, entry 2, unit: needs 4 values/)
    })

    it("moves to a layout in points from where the window is now, and reports one that says nothing", async () => {
        const moved = [win(11, "Inbox", "Mail", { frame: { x: 1600, y: 100, w: 500, h: 300 } })]
        const settings = '{ "windows.layouts": [{ "title": "Wide", "width": 900 }, { "title": "Empty" }, { "title": "Flat", "height": 0 }] }'
        const { kernel, host, timers, actions } = launcher({ settings, windows: moved })
        for (const fn of timers.splice(0)) fn()
        await kernel.executeCommand("windows.move", { layout: "wide" })
        await kernel.executeCommand("windows.maximizeHeight")
        assert.deepEqual(actions().filter(([name]) => name === "setFrame"),
            [["setFrame", 11, { x: 1600, y: 100, w: 900, h: 300 }, 0], ["setFrame", 11, { x: 1600, y: 25, w: 500, h: 875 }, 0]])
        await kernel.executeCommand("windows.move", { layout: "empty" })
        assert.deepEqual(host.alerts, ['There is no layout "empty"'])
        const messages = kernel.getProblems().map((problem) => problem.message)
        assert.equal(messages.length, 2, messages.join("\n"))
        assert.match(messages.join("\n"), /entry 3, height[\s\S]*"Empty" needs a unit, or one of x, y, width and height/)
    })

    it("says so when the window to move is gone", async () => {
        const { kernel, host, actions } = launcher({ windows: [] })
        await kernel.executeCommand("windows.leftHalf")
        assert.deepEqual([host.alerts, actions()], [["Inbox is gone"], []])
    })

    it("says so when a layout has no such name or the window did not move", async () => {
        const { kernel, host } = launcher({ ok: false })
        await kernel.executeCommand("windows.move", { layout: "nowhere" })
        await kernel.executeCommand("windows.leftHalf")
        assert.deepEqual(host.alerts, ['There is no layout "nowhere"', "Could not move Inbox"])
    })
})

// A desk whose windows move: the main display, and the one beside it.
const MAIN = { id: "A", name: "Built-in", screen: { x: 0, y: 25, w: 1500, h: 900 } }
const BESIDE = { ...DISPLAY, screen: SCREEN }
function desk({ windows, displays = [MAIN, BESIDE], settings, file = null, rounds = (frame) => frame } = {}) {
    const world = { windows, displays, file, focused: windows[0]?.id, log: [] }
    const places = new Map()
    const at = (id) => world.windows.find((each) => each.id === id) ?? null
    const on = ({ x }) => world.displays.find(({ screen }) => x >= screen.x && x < screen.x + screen.w)
    const made = setup([plugin("workbench"), plugin("windows")], {
        settings,
        services: {
            after() {},
            readUserFile: (name) => { assert.equal(name, "arrangements.json"); return world.file },
            writeUserFile: (name, text) => { assert.equal(name, "arrangements.json"); world.file = text; return true },
            windows: {
                // As the host does, a description that stays as it was.
                observe() {}, unobserve() {}, get: (id) => at(id) && { ...at(id) }, focused: () => at(world.focused), displays: () => world.displays,
                list: (source) => world.windows.filter((each) => source !== "ordered" || (!each.minimized && !each.elsewhere)).map((each) => ({ ...each })),
                isFullScreen: (id) => Boolean(at(id)?.full),
                unminimize: (id) => { world.log.push(["unminimize", id]); at(id).minimized = false; return true },
                setFrame(id, frame) {
                    if (!at(id) || at(id).stuck) return false
                    const display = on(frame)
                    Object.assign(at(id), { frame: rounds(frame), screen: display.screen, display: { id: display.id, name: display.name } })
                    return true
                },
                moveToNextScreen(id) {
                    const next = world.displays[(world.displays.findIndex((each) => each.id === at(id).display.id) + 1) % world.displays.length]
                    return this.setFrame(id, { ...at(id).frame, x: next.screen.x })
                },
                remember: (id, place) => places.set(id, place), remembered: (id) => places.get(id) ?? null,
            },
        },
    })
    const run = async (id, args) => { await made.kernel.executeCommand(`windows.${id}`, args); await tick() }
    return Object.assign(made, { world, run, frame: (id) => Object.values(at(id).frame) })
}
const onMain = (id, title, app, [x, y, w, h], more = {}) => win(id, title, app, { frame: { x, y, w, h }, screen: MAIN.screen, display: { id: "A", name: "Built-in" }, ...more })

describe("windows.restore", () => {
    const mail = (more) => [onMain(1, "Inbox", "Mail", [100, 200, 600, 400], more)]

    it("puts a window back where it was before the last move, and the second time undoes that", async () => {
        const { run, frame, host } = desk({ windows: mail() })
        await run("leftHalf")
        assert.deepEqual(frame(1), [0, 25, 750, 900])
        await run("restore")
        assert.deepEqual(frame(1), [100, 200, 600, 400])
        await run("restore")
        assert.deepEqual(frame(1), [0, 25, 750, 900])
        await run("rightHalf")
        await run("restore")
        assert.deepEqual(frame(1), [0, 25, 750, 900])
        assert.deepEqual(host.alerts, [])
    })

    it("does not take the same layout twice for a move, also where the app rounds its size", async () => {
        for (const rounds of [(frame) => frame, (frame) => ({ ...frame, w: frame.w - 7, h: frame.h - 12 })]) {
            const { run, world } = desk({ windows: mail(), rounds })
            await run("leftHalf")
            await run("leftHalf")
            await run("restore")
            const { x, y } = world.windows[0].frame
            assert.deepEqual([x, y], [100, 200])
        }
        const there = desk({ windows: [onMain(1, "Inbox", "Mail", [0, 25, 750, 900])] })
        await there.run("leftHalf")
        await there.run("restore")
        assert.deepEqual(there.host.alerts, ["The launcher has not moved Inbox"])
    })

    it("brings a window back from the next screen, and remembers nothing with one display", async () => {
        const two = desk({ windows: mail() })
        await two.run("moveToNextScreen")
        assert.equal(two.world.windows[0].display.id, "B")
        await two.run("restore")
        assert.deepEqual([two.world.windows[0].display.id, two.frame(1)], ["A", [100, 200, 600, 400]])
        const one = desk({ windows: mail(), displays: [MAIN] })
        await one.run("moveToNextScreen")
        await one.run("restore")
        assert.deepEqual(one.host.alerts, ["The launcher has not moved Inbox"])
    })

    it("follows a display that lies elsewhere or has another resolution", () => {
        const { placedFrame } = plugin("windows")
        const place = { display: { id: "A" }, screen: MAIN.screen, frame: { x: 150, y: 115, w: 600, h: 450 } }
        assert.deepEqual(placedFrame(place, [{ id: "A", screen: { x: -1500, y: 25, w: 1500, h: 900 } }]), { x: -1350, y: 115, w: 600, h: 450 })
        assert.deepEqual(placedFrame(place, [{ id: "A", screen: { x: 0, y: 25, w: 3000, h: 1800 } }]), { x: 300, y: 205, w: 1200, h: 900 })
        const beside = { display: DISPLAY, screen: SCREEN, frame: { x: 1612, y: 125, w: 600, h: 400 } }
        assert.deepEqual(placedFrame(beside, [{ id: "B", screen: { ...SCREEN, x: -1440 } }]), { x: -1340, y: 125, w: 600, h: 400 })
        assert.equal(placedFrame(place, [BESIDE]), null)
    })

    it("says so when there is nothing to put back, the display is gone or the window did not move", async () => {
        const { run, frame, host, world } = desk({ windows: [win(2, "Notes", "Notes", { frame: { x: 1600, y: 100, w: 400, h: 300 } })] })
        await run("restore")
        await run("moveToNextScreen")
        world.displays = [MAIN]
        const now = frame(2)
        await run("restore")
        assert.deepEqual(frame(2), now)
        world.displays = [MAIN, BESIDE]
        world.windows[0].stuck = true
        await run("restore")
        assert.deepEqual(host.alerts, ["The launcher has not moved Notes", "Notes was on DELL, which is not connected", "Could not move Notes"])
    })
})

describe("window arrangements", () => {
    const three = () => [
        onMain(1, "Inbox", "Mail", [0, 25, 750, 900]), onMain(2, "a.js", "Code", [750, 25, 750, 900]),
        win(3, "b.js", "Code", { frame: { x: 1512, y: 25, w: 720, h: 875 } }),
    ]
    const ELSEWHERE = { x: 300, y: 300, w: 200, h: 200 }
    const scatter = (world) => { for (const each of world.windows) Object.assign(each, { frame: ELSEWHERE, screen: MAIN.screen, display: { id: "A", name: "Built-in" } }) }
    const saved = async (options = {}) => {
        const made = desk({ windows: three(), ...options })
        await made.run("saveArrangement", { name: "Desk" })
        made.host.alerts.length = 0
        return made
    }

    it("saves the windows in sight and puts each back, on its display", async () => {
        const made = desk({ windows: [...three(), onMain(4, "Film", "TV", [0, 0, 1500, 925], { full: true }), onMain(5, "Old", "Notes", [1, 30, 9, 9], { minimized: true }), onMain(6, "Far", "Maps", [2, 30, 9, 9], { elsewhere: true })] })
        await made.run("saveArrangement", { name: " Desk " })
        assert.deepEqual(made.host.alerts, ["Saved 3 windows as Desk"])
        const file = JSON.parse(made.world.file)
        assert.deepEqual([file.version, file.arrangements.map((each) => [each.name, each.windows.map(({ id }) => id)])], [1, [["Desk", [1, 2, 3]]]])
        assert.deepEqual(file.arrangements[0].windows[2], {
            id: 3, app: "Code", appId: "com.example.code", title: "b.js", display: DISPLAY, screen: SCREEN, frame: { x: 1512, y: 25, w: 720, h: 875 },
        })
        scatter(made.world)
        await made.run("restoreArrangement", { arrangement: "desk" })
        assert.deepEqual([1, 2, 3, 4, 5, 6].map(made.frame), [
            [0, 25, 750, 900], [750, 25, 750, 900], [1512, 25, 720, 875], [300, 300, 200, 200], [300, 300, 200, 200], [300, 300, 200, 200],
        ])
        assert.deepEqual(made.host.alerts, ["Saved 3 windows as Desk"])
        // Each window can go back on its own.
        await made.run("restore")
        assert.deepEqual(made.frame(1), [300, 300, 200, 200])
    })

    it("names what is not open and a display that is missing, and puts the others back", async () => {
        const made = await saved()
        scatter(made.world)
        made.world.windows = made.world.windows.filter(({ id }) => id !== 1)
        made.world.displays = [MAIN]
        await made.run("restoreArrangement", { arrangement: "Desk" })
        assert.deepEqual([made.frame(2), made.frame(3)], [[750, 25, 750, 900], [300, 300, 200, 200]])
        assert.deepEqual(made.host.alerts, ["Desk\nNo window of: Mail\nDisplay not connected: DELL"])
    })

    it("takes a window out of the Dock, and says which did not move", async () => {
        const made = await saved()
        scatter(made.world)
        Object.assign(made.world.windows[0], { minimized: true })
        Object.assign(made.world.windows[1], { full: true })
        Object.assign(made.world.windows[2], { stuck: true })
        await made.run("restoreArrangement", { arrangement: "Desk" })
        assert.deepEqual([made.world.log, made.frame(1)], [[["unminimize", 1]], [0, 25, 750, 900]])
        assert.deepEqual(made.host.alerts, ["Desk\nCould not move: a.js, b.js"])
    })

    it("finds a window by itself, then by its title, then by its order, and never one of another app", () => {
        const { matchWindows } = plugin("windows")
        const of = (id, title, app = "Code") => ({ id, title, app, appId: app })
        const ids = (saved, open) => matchWindows(saved, open).map((each) => each?.id)
        // The title moved from one window to the other.
        assert.deepEqual(ids([of(1, "a"), of(2, "b")], [of(2, "a"), of(1, "b")]), [1, 2])
        // Both were closed and opened again.
        assert.deepEqual(ids([of(1, "a"), of(2, "b")], [of(8, "b"), of(9, "a")]), [9, 8])
        // The first has a new title; the second keeps its own, so the first gets what is left.
        assert.deepEqual(ids([of(1, "a"), of(2, "b"), of(3, "c")], [of(7, "b"), of(8, "x"), of(9, "y")]), [8, 7, 9])
        assert.deepEqual(ids([of(1, "a"), of(2, "b")], [of(5, "z"), of(1, "a", "Mail")]), [5, undefined])
    })

    it("lists an arrangement under its name, asks before it replaces or deletes one", async () => {
        const made = await saved()
        const { kernel, host, world } = made
        kernel.enter()
        await tick()
        await host.type("desk")
        assert.equal(host.view.rows[0].description, "Window arrangement · Mail, Code")
        scatter(world)
        await host.pick("Desk")
        assert.deepEqual(made.frame(2), [750, 25, 750, 900])
        world.windows = world.windows.slice(0, 1)
        kernel.executeCommand("windows.saveArrangement", { name: "DESK" })
        await tick()
        assert.equal(host.view.placeholder, "Replace the arrangement Desk?")
        await host.pick("Yes")
        assert.deepEqual(JSON.parse(world.file).arrangements.map((each) => [each.name, each.windows.length]), [["DESK", 1]])
        kernel.executeCommand("windows.deleteArrangement", { arrangement: "desk" })
        await tick()
        assert.equal(host.view.placeholder, "Delete the arrangement desk?")
        await host.pick("Yes")
        assert.deepEqual(JSON.parse(world.file).arrangements, [])
    })

    it("does not touch a file that it cannot read, and reports it once", async () => {
        for (const [file, message] of [["{ broken", /does not parse/], ['{ "version": 2, "arrangements": [] }', /newer version/], ['{ "version": 1 }', /no list of arrangements/]]) {
            const { run, host, world, kernel } = desk({ windows: three(), file })
            await run("saveArrangement", { name: "Desk" })
            await run("restoreArrangement", { arrangement: "Desk" })
            assert.equal(world.file, file)
            assert.deepEqual(host.alerts.slice(-2), ["arrangements.json has a mistake, so nothing was saved", 'There is no arrangement "Desk"'])
            const messages = kernel.getProblems().map((problem) => problem.message)
            assert.equal(messages.length, 1)
            assert.match(messages[0], message)
        }
    })

    it("saves nothing without windows, and leaves the moving to the tool that is chosen", async () => {
        const none = desk({ windows: [] })
        await none.run("saveArrangement", { name: "Empty" })
        assert.deepEqual([none.world.file, none.host.alerts], [null, ["There are no windows to save"]])
        const made = await saved({ settings: '{ "windows.provider": "yabai" }' })
        scatter(made.world)
        await made.run("restoreArrangement", { arrangement: "Desk" })
        assert.deepEqual([made.frame(1), made.host.alerts], [[300, 300, 200, 200], ['yabai has no "Restore Arrangement"']])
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
                    remembered: () => null, remember() {}, displays: () => [], get: (id) => WINDOWS.find((each) => each.id === id),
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
        await kernel.executeCommand("windows.move", { window, layout: "center" })
        await kernel.executeCommand("windows.moveToNextScreen", { window })
        await kernel.executeCommand("windows.toggleFullScreen", { window })
        assert.deepEqual(log, [
            [YABAI, "-m", "window", "14", "--grid", "1:3:2:0:1:1", "focus on 12"],
            [YABAI, "-m", "window", "14", "--grid", "10:20:3:1:14:8", "focus on 12"],
            [YABAI, "-m", "window", "14", "--display", "next", "focus on 12"],
            [YABAI, "-m", "window", "14", "--toggle", "native-fullscreen", "focus on 12"],
        ])
    })

    it("sends fourths and sixths to each tool that has them, and says who lacks full height or width", async () => {
        const ids = ["firstFourth", "secondFourth", "thirdFourth", "lastFourth", "topLeftSixth", "topMiddleSixth", "topRightSixth", "bottomLeftSixth", "bottomMiddleSixth", "bottomRightSixth", "maximizeHeight", "restore", "maximizeWidth"]
        const names = ["first-fourth", "second-fourth", "third-fourth", "last-fourth", "top-left-sixth", "top-center-sixth", "top-right-sixth", "bottom-left-sixth", "bottom-center-sixth", "bottom-right-sixth", "maximize-height", "restore", "maximize-width"]
        const all = async (made) => { for (const id of ids) await made.kernel.executeCommand(`windows.${id}`); return made }
        const raycast = await all(provided("raycast", { installed: [RAYCAST] }))
        assert.deepEqual([raycast.log.map((call) => call[2].split("/").pop()), raycast.host.alerts], [names, []])
        const rectangle = await all(provided("rectangle", { installed: [RECTANGLE] }))
        assert.deepEqual([rectangle.log.map((call) => call[2].split("=").pop()), rectangle.host.alerts], [names.slice(0, -1), ['Rectangle has no "Maximize Width"']])
        const yabai = await all(provided("yabai", { installed: [YABAI] }))
        assert.deepEqual(yabai.log.map((call) => call[5]), [
            "1:4:0:0:1:1", "1:4:1:0:1:1", "1:4:2:0:1:1", "1:4:3:0:1:1",
            "2:3:0:0:1:1", "2:3:1:0:1:1", "2:3:2:0:1:1", "2:3:0:1:1:1", "2:3:1:1:1:1", "2:3:2:1:1:1",
        ])
        assert.deepEqual(yabai.host.alerts, ['yabai has no "Maximize Height"', 'yabai has no "Restore"', 'yabai has no "Maximize Width"'])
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
        await kernel.executeCommand("windows.center")
        await kernel.executeCommand("windows.toggleFullScreen")
        await kernel.executeCommand("windows.move", { layout: "reading" })
        assert.deepEqual(host.alerts, ['Rectangle has no "Center"', 'Rectangle has no "Toggle Full Screen"', 'Rectangle has no "Reading"'])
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

    it("says which display a window is on, and keeps the last 200 places", () => {
        const frame = { x: 0, y: 25, w: 1500, h: 900 }
        const screen = { uuid: "A", name: "Built-in", frame }
        const { windows } = service({ windows: [[1, { screen }]] })
        globalThis.hs.screen = /** @type {any} */ ({ all: () => [screen] })
        assert.deepEqual([windows.get(1).display, windows.get(1).screen], [{ id: "A", name: "Built-in" }, frame])
        assert.deepEqual(windows.displays(), [{ id: "A", name: "Built-in", screen: frame }])
        for (let id = 1; id <= 200; id++) windows.remember(id, { id })
        windows.remember(1, { id: "again" })
        windows.remember(201, { id: 201 })
        assert.deepEqual([windows.remembered(1), windows.remembered(2), windows.remembered(3)], [{ id: "again" }, null, { id: 3 }])
    })

    it("brings a window out of the Dock, gives it focus and raises it", () => {
        const { windows, log } = service({ windows: WINDOWS_OF })
        assert.deepEqual([windows.get(2).minimized, windows.get(99)], [true, null])
        assert.deepEqual([windows.focus(1), windows.focus(2), windows.focus(99)], [true, true, false])
        assert.deepEqual(log, [["focus", 1], ["raise", 1], ["unminimize", 2], ["focus", 2], ["raise", 2]])
    })
})
