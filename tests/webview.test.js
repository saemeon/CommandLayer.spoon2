"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, plugin } = require("./fakehost.js")
const service = require("../CommandLayer.spoon2/host/services/webview.js")

const OWN = 100
const SCREEN = { x: 0, y: 25, w: 1000, h: 800 }
// The second is there only seen from the folder Hammerspoon runs in.
const FILES = ["/Users/me/notes/a #1.html", "notes/a.html"]

function launcher(settings, open = () => true) {
    const state = { opened: [], closed: 0 }
    const made = setup([plugin("workbench"), plugin("webview")], { settings, services: {
        expand: (path) => path.replace(/^~/, "/Users/me"),
        fs: { exists: (path) => FILES.includes(path) || path === "/Users/me/notes", isDirectory: (path) => path === "/Users/me/notes" },
        webview: { open: (page) => { state.opened.push(page); return open() }, close: () => { state.closed++ } },
    } })
    return Object.assign(made, { state })
}

const SIZE = { width: undefined, height: undefined, share: { w: 0.6, h: 0.7 } }

describe("webview.open", () => {
    it("loads without problems and is in no list", async () => {
        const { problems, kernel } = launcher()
        assert.deepEqual(problems, [])
        assert.equal(kernel.getCommands().find((command) => command.id === "webview.open").title, undefined)
    })

    it("shows a URL, HTML or a file", async () => {
        const { kernel, host, state } = launcher()
        await kernel.executeCommand("webview.open", { target: " https://example.com/a?b=c#d " })
        await kernel.executeCommand("webview.open", { html: "<p>hello</p>", title: "Hello" })
        await kernel.executeCommand("webview.open", { file: "~/notes/a #1.html" })
        assert.deepEqual(state.opened, [
            { url: "https://example.com/a?b=c#d", title: "Web View", ...SIZE },
            { html: "<p>hello</p>", title: "Hello", ...SIZE },
            { url: "file:///Users/me/notes/a%20%231.html", title: "Web View", ...SIZE },
        ])
        assert.deepEqual(host.alerts, [])
    })

    it("takes HTML before a file, and a file before a URL", async () => {
        const { kernel, state } = launcher()
        const all = { html: "<p>1</p>", file: FILES[0], target: "https://example.com" }
        await kernel.executeCommand("webview.open", all)
        await kernel.executeCommand("webview.open", { ...all, html: "" })
        assert.deepEqual(state.opened.map((page) => page.html ?? page.url), ["<p>1</p>", "file:///Users/me/notes/a%20%231.html"])
    })

    it("takes its size from the arguments, else from the settings", async () => {
        const { kernel, state } = launcher('{ "webview.width": 50, "webview.height": 25 }')
        await kernel.executeCommand("webview.open", { html: "x", width: 320, height: -1 })
        assert.deepEqual(state.opened[0], { html: "x", title: "Web View", width: 320, height: undefined, share: { w: 0.5, h: 0.25 } })
    })

    it("opens nothing when nothing is given", async () => {
        const { kernel, host, state } = launcher()
        for (const args of [undefined, {}, { target: "", html: " ", file: "" }]) await kernel.executeCommand("webview.open", args)
        assert.deepEqual([state.opened, host.alerts], [[], []])
    })

    it("says so when the file is missing, a folder or a relative path, or the URL is none", async () => {
        const { kernel, host, state } = launcher()
        for (const file of ["~/none.html", "~/notes", "notes/a.html"]) await kernel.executeCommand("webview.open", { file })
        for (const target of ["example.com", "hammerspoon2://x", "javascript:alert(1)"]) await kernel.executeCommand("webview.open", { target })
        assert.deepEqual(state.opened, [])
        assert.deepEqual(host.alerts, [
            "There is no file ~/none.html", "There is no file ~/notes", "There is no file notes/a.html",
            "Not a web address: example.com", "Not a web address: hammerspoon2://x", "Not a web address: javascript:alert(1)",
        ])
    })

    it("says so when macOS has no web view", async () => {
        const { kernel, host } = launcher(null, () => false)
        await kernel.executeCommand("webview.open", { html: "x" })
        assert.deepEqual(host.alerts, ["A web view needs macOS 26 or later"])
    })

    it("closes the window when the plugin is unloaded", () => {
        const { kernel, state } = launcher()
        const before = state.closed
        kernel.stop()
        assert.equal(state.closed, before + 1)
    })
})

/** Hammerspoon 2 as far as the service uses it. Timers run when the test says so. */
function fakeHammerspoon() {
    const world = { front: 7, focused: null, windows: [], taps: [], timers: [], returned: 0 }
    const editor = { pid: 7, title: "Editor", focus: () => { world.returned++; world.front = 7; world.focused = editor } }
    world.focused = editor
    const nativeOf = (win) => ({ pid: OWN, title: win.title, focus: () => { world.front = OWN; world.focused = nativeOf(win) } })
    const open = () => world.windows.filter((win) => win.visible)
    const apps = {
        7: { pid: 7, get focusedWindow() { return editor } },
        [OWN]: {
            pid: OWN, get focusedWindow() { return world.focused }, activate: () => { world.front = OWN },
            getWindow: (title) => { const win = open().find((each) => each.title === title); return win ? nativeOf(win) : null },
        },
    }
    globalThis.hs = /** @type {any} */ ({
        appinfo: { pid: OWN },
        screen: { main: () => ({ frame: SCREEN }) },
        application: { frontmost: () => apps[world.front], fromPID: (pid) => apps[pid] },
        window: { focusedWindow: () => world.focused },
        eventtap: {
            eventTypes: { keyDown: 10 }, emit: true, consume: false,
            addWatcher(types, callback) {
                const tap = { types, callback, running: false, start: () => { tap.running = true; return tap } }
                world.taps.push(tap)
                return tap
            },
            removeWatcher: (tap) => { tap.running = false; world.taps.splice(world.taps.indexOf(tap), 1) },
        },
        ui: {
            // A member the service should not use, such as onMessage, is not here and throws.
            webview() {
                const view = {
                    onNavigationDecision: (fn) => { view.decide = fn; return view },
                    loadURL: (url) => { view.url = url; return view },
                    loadHTML: (html) => { view.html = html; return view },
                }
                return view
            },
            window(frame) {
                const win = {
                    frame, visible: false, destroyed: false,
                    windowTitle: (title) => { win.title = title; return win },
                    webview: (view) => { win.view = view; return win },
                    onHide: (fn) => { win.hidden = fn; return win },
                    show: () => { win.visible = true; return win },
                    destroy: () => { win.visible = false; win.destroyed = true },
                    pressCloseButton: () => { win.visible = false; win.hidden() },
                }
                world.windows.push(win)
                return win
            },
        },
    })
    const host = { after: (seconds, fn) => { world.timers.push(fn) } }
    const settle = () => { while (world.timers.length) world.timers.shift()() }
    const press = (keyCode, flags = []) => {
        const passed = world.taps.filter((tap) => tap.running).map((tap) => tap.callback({ keyCode, flags }))
        settle()
        return passed
    }
    return { world, settle, press, open, webview: service(host).webview }
}

const page = (what) => ({ title: "Web View", share: { w: 0.6, h: 0.5 }, ...what })

describe("the web view's window", () => {
    afterEach(() => { delete globalThis.hs })

    it("shows the page in the middle of the screen and takes the focus", () => {
        const { world, webview, settle, open } = fakeHammerspoon()
        assert.equal(webview.open(page({ url: "https://example.com", title: "Example" })), true)
        assert.equal(world.front, 7)
        settle()
        assert.equal(world.front, OWN)
        assert.equal(world.focused.title, "Example")
        assert.equal(open()[0].view.url, "https://example.com")
        // 60 % of 1000 and 50 % of 800; the usable screen starts 25 points down.
        assert.deepEqual(open()[0].frame, { x: 200, y: 225, w: 600, h: 400 })
    })

    it("is never larger than the screen", () => {
        assert.deepEqual(service.centred(SCREEN, { width: 5000, height: 200, share: { w: 1, h: 1 } }), { x: 0, y: 325, w: 1000, h: 200 })
    })

    it("replaces the page before it, and gives the focus back to where it was at first", () => {
        const { world, webview, settle, open, press } = fakeHammerspoon()
        webview.open(page({ url: "https://example.com" }))
        settle()
        webview.open(page({ html: "<p>two</p>" }))
        settle()
        assert.equal(world.windows[0].destroyed, true)
        assert.deepEqual(open().map((win) => win.view.html), ["<p>two</p>"])
        assert.equal(world.taps.length, 1)
        assert.equal(world.returned, 0)
        press(53)
        assert.deepEqual([open().length, world.returned], [0, 1])
    })

    it("closes with escape, which the page does not get, and leaves nothing behind", () => {
        const { world, webview, settle, open, press } = fakeHammerspoon()
        webview.open(page({ html: "x" }))
        settle()
        assert.deepEqual(press(0), [true])
        assert.deepEqual(press(53, ["cmd", "leftCmd"]), [true])
        assert.equal(open().length, 1)
        assert.deepEqual(press(53), [false])
        assert.deepEqual([open().length, world.windows[0].destroyed, world.taps.length, world.focused.title], [0, true, 0, "Editor"])
    })

    it("leaves escape to another app and to the launcher", () => {
        const { world, webview, settle, open, press } = fakeHammerspoon()
        webview.open(page({ html: "x" }))
        settle()
        for (const focused of [{ pid: 7, title: "Web View" }, { pid: OWN, title: "" }, null]) {
            world.focused = focused
            assert.deepEqual(press(53), [true])
        }
        assert.equal(open().length, 1)
    })

    it("goes with its close button", () => {
        const { world, webview, settle } = fakeHammerspoon()
        webview.open(page({ html: "x" }))
        settle()
        world.windows[0].pressCloseButton()
        assert.deepEqual([world.windows[0].destroyed, world.taps.length, world.returned], [true, 0, 1])
    })

    it("does not take the focus from an app a person has gone on to", () => {
        const { world, webview, settle, open } = fakeHammerspoon()
        webview.open(page({ html: "x" }))
        settle()
        world.front = 8
        webview.close()
        assert.deepEqual([open().length, world.returned], [0, 0])
    })

    it("takes no focus when it was closed before the focus came", () => {
        const { world, webview, settle } = fakeHammerspoon()
        webview.open(page({ html: "x" }))
        webview.close()
        settle()
        assert.equal(world.front, 7)
    })

    it("lets a page go to web addresses only, and to files only from a file", () => {
        const { webview, open } = fakeHammerspoon()
        const urls = ["https://a.b", "HTTP://a.b", "about:srcdoc", "data:text/html,x", "blob:https://a.b/1", "file:///etc/hosts",
            "hammerspoon2://commandlayer?command=x", "mailto:a@b.c", "vscode://file/x", "x-apple.systempreferences:", ""]
        const allowed = () => urls.filter((url) => open()[0].view.decide(url))
        webview.open(page({ url: "https://example.com" }))
        assert.deepEqual(allowed(), urls.slice(0, 5))
        webview.open(page({ url: "file:///Users/me/a.html" }))
        assert.deepEqual(allowed(), urls.slice(0, 6))
    })

    it("opens nothing on a macOS without the web view", () => {
        const { world, webview } = fakeHammerspoon()
        delete globalThis.hs.ui.webview
        assert.equal(webview.open(page({ html: "x" })), false)
        assert.equal(world.windows.length, 0)
    })
})
