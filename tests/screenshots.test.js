"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

describe("screenshots", () => {
    const line = (path, time) => `${path}   kMDItemFSCreationDate = 2026-12-31 ${time} +0000`
    const made = ({ location, found = "", code = 0, written = true, small = "" }) => {
        const [copied, keys, asked] = [[], [], []]
        const world = setup([plugin("workbench"), plugin("apps"), plugin("files"), plugin("system"), plugin("screenshots")], { services: {
            home: "/me", expand: (path) => path.replace(/^~/, "/me"), fs: { isDirectory: () => false, list: () => [] }, applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) },
            clipboard: { writeFiles: (paths) => { copied.push(paths); return written } }, after: (seconds, fn) => fn(), keyStroke: (modifiers, key) => keys.push([...modifiers, key]),
        } })
        world.host.answers = (command, args) => {
            if (command === "/usr/bin/defaults") return location === undefined ? { code: 1, stderr: "does not exist" } : { stdout: `${location}\n` }
            if (command === "/usr/bin/mktemp") return { stdout: `${small}\n` }
            if (args.includes("kMDItemFSCreationDate")) { asked.push(args); return { code, stdout: found } }
            return null
        }
        assert.deepEqual(world.problems, [])
        return Object.assign(world, { copied, keys, asked })
    }
    const found = [line("/me/Shots/Bildschirmfoto 1.png", "08:00:00"), line("/me/Shots/b.png", "10:00:00"), line("/me/Shots/old/c.png", "11:00:00")].join("\n")

    it("pastes the newest one of the folder in macOS's setting, as a file", async () => {
        const { kernel, host, copied, keys, asked } = made({ location: "~/Shots/", found })
        await kernel.executeCommand("screenshots.pasteLatest")
        assert.deepEqual(asked.map((args) => args.slice(0, 2)), [["-onlyin", "/me/Shots"]])
        assert.match(asked[0].at(-1), /kMDItemIsScreenCapture == 1 && .* != "public\.movie"/)
        assert.deepEqual([copied, keys, host.alerts], [[["/me/Shots/b.png"]], [["cmd", "v"]], []])
    })

    it("looks on the desktop without that setting, and presses no key when there is none", async () => {
        const { kernel, host, copied, keys, asked } = made({})
        await kernel.executeCommand("screenshots.pasteLatest")
        assert.equal(asked[0][1], "/me/Desktop")
        assert.deepEqual([copied, keys, host.alerts], [[], [], ["No screenshot found in ~/Desktop"]])
    })

    it("presses no key when the file could not be copied", async () => {
        const { kernel, host, keys } = made({ location: "/me/Shots", found, written: false })
        await kernel.executeCommand("screenshots.pasteLatest")
        assert.deepEqual([keys, host.alerts], [[], ["Could not copy the file"]])
    })

    it("lists them as files, the latest first", async () => {
        const { kernel, host } = made({ location: "/me/Shots", found })
        kernel.enter({ query: "screenshots " })
        for (let i = 0; i < 5; i++) await tick()
        assert.deepEqual(host.view.rows.map(({ label, kind }) => [label, kind]), [["b.png", "file"], ["Bildschirmfoto 1.png", "file"]])
    })

    it("draws small pictures of them once, and shows the icon of the file until then", async () => {
        const { kernel, host } = made({ location: "/me/Shots", found, small: "/tmp/small" })
        const icons = () => host.view.rows.map((row) => row.icon)
        const drawn = () => host.execs.filter(({ command }) => command === "/usr/bin/qlmanage").map(({ args }) => args)
        kernel.enter({ query: "screenshots " })
        for (let i = 0; i < 4 && host.view.rows[0]?.label !== "b.png"; i++) await tick()
        assert.deepEqual(icons()[0], { file: "/me/Shots/b.png" })
        for (let i = 0; i < 20; i++) await tick()
        assert.deepEqual(drawn(), [["-t", "-s", "256", "-o", "/tmp/small", "/me/Shots/b.png", "/me/Shots/Bildschirmfoto 1.png"]])
        assert.deepEqual(icons()[0], { path: "/tmp/small/b.png.png", fallback: { file: "/me/Shots/b.png" } })
        kernel.hide()
        kernel.enter({ query: "screenshots " })
        for (let i = 0; i < 20; i++) await tick()
        assert.equal(drawn().length, 1)
    })

    it("makes one folder for the small pictures, also when the list opens twice at once", async () => {
        const { kernel, host } = made({ location: "/me/Shots", found, small: "/tmp/small" })
        const count = (program) => host.execs.filter(({ command }) => command === program).length
        const answers = host.answers
        host.answers = async (command, args) => {
            if (command === "/usr/bin/mktemp") for (let i = 0; i < 20; i++) await tick()
            return answers(command, args)
        }
        kernel.enter({ query: "screenshots " })
        for (let i = 0; i < 20 && !count("/usr/bin/mktemp"); i++) await tick()
        kernel.hide()
        kernel.enter({ query: "screenshots " })
        for (let i = 0; i < 60; i++) await tick()
        assert.deepEqual(["/usr/bin/mktemp", "/usr/bin/qlmanage"].map(count), [1, 1])
    })

    it("removes the small pictures when the launcher loads again, and only if there are some", async () => {
        const { kernel, host } = made({ location: "/me/Shots", found, small: "/tmp/small" })
        const removed = () => host.execs.filter(({ command }) => command === "/bin/rm").map(({ args }) => args)
        kernel.stop()
        assert.deepEqual(removed(), [])
        kernel.start({})
        kernel.enter({ query: "screenshots " })
        for (let i = 0; i < 20; i++) await tick()
        kernel.stop()
        assert.deepEqual(removed(), [["-r", "/tmp/small"]])
    })

    it("takes one with macOS's own shortcut once the launcher has closed, or shows macOS's toolbar", async () => {
        const [calls, timers] = [[], []]
        const { kernel, host } = setup([plugin("workbench"), plugin("system"), plugin("screenshots")], { services: {
            open: async (target, options) => { calls.push(["open", target, options.bundle]); return { code: 0 } },
            keyStroke: (modifiers, key) => calls.push(["key", modifiers, key]), after: (seconds, fn) => timers.push(fn),
        } })
        kernel.enter({ query: ">" })
        await tick()
        assert.deepEqual(host.labels().filter((label) => /Screenshot/.test(label)).sort(), [
            "Screenshot: Capture Entire Screen", "Screenshot: Capture Selected Portion", "Screenshot: Copy Entire Screen",
            "Screenshot: Copy Selected Portion", "Screenshot: Paste Latest Screenshot", "Screenshot: Show Toolbar",
        ])
        await host.pick("Screenshot: Copy Selected Portion")
        assert.equal(host.visible, false)
        timers[0]()
        await kernel.executeCommand("screenshots.showToolbar")
        assert.deepEqual(calls, [["key", ["ctrl", "cmd", "shift"], "4"], ["open", [], "com.apple.screenshot.launcher"]])
    })
})
