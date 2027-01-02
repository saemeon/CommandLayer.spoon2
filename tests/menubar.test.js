"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

/** The launcher with a menu bar that keeps what it was given; `settle` runs the timers. */
function launcher(settings = null, more = []) {
    const timers = []
    const bar = { shown: null, hidden: 0 }
    const restarts = []
    const made = setup([...["workbench", "menubar"].map(plugin), ...more], {
        settings,
        services: {
            after: (seconds, fn) => { timers.push(fn) }, restart: () => restarts.push(1),
            menubar: { show: (menu) => { bar.shown = menu }, hide: () => { bar.shown = null; bar.hidden++ } },
        },
    })
    const settle = () => { for (const fn of timers.splice(0)) fn() }
    return Object.assign(made, { bar, restarts, settle, titles: () => bar.shown.entries().map((entry) => entry.title) })
}

describe("menubar", () => {
    it("shows its commands by title, and an entry runs its command", () => {
        const { problems, settle, bar, titles, restarts, kernel } = launcher()
        settle()
        assert.deepEqual(problems, [])
        assert.equal(bar.shown.symbol, "command")
        assert.deepEqual(titles(), ["Open Launcher", "-", "Open Settings (JSON)", "Open Keyboard Shortcuts (JSON)", "-", "Show Problems", "Reload"])
        bar.shown.entries().at(-1).run()
        assert.deepEqual(restarts, [1])
        bar.shown.entries()[0].run()
        assert.equal(kernel.isOpen(), true)
    })

    it("has another sign and a first entry when a file has a mistake", async () => {
        const { settle, bar, titles, host } = launcher('{ "nothing.here": 1 }')
        settle()
        assert.equal(bar.shown.symbol, "exclamationmark.triangle")
        assert.deepEqual(titles().slice(0, 3), ["1 Problem in Your Files…", "-", "Open Launcher"])
        bar.shown.entries()[0].run()
        await tick()
        assert.match(host.alerts.at(-1), /nothing\.here/)
    })

    it("takes the person's entries, and names one that does not exist", () => {
        const { settle, titles, kernel } = launcher('{ "menubar.commands": ["workbench.reload", "-", { "command": "quickOpen", "title": "Go" }, "no.such"] }')
        settle()
        assert.deepEqual(titles(), ["1 Problem in Your Files…", "-", "Reload", "-", "Go"])
        assert.match(kernel.getProblems()[0].message, /entry 4: there is no command "no\.such"/)
    })

    it("leaves out a shipped entry whose plugin is off, without a problem", () => {
        const { settle, kernel, titles } = launcher()
        settle()
        assert.ok(!titles().includes("Open Settings"))
        assert.deepEqual(kernel.getProblems(), [])
    })

    it("shows nothing when it is off, or stopped before it was shown", () => {
        const off = launcher('{ "menubar.enabled": false }')
        off.settle()
        assert.equal(off.bar.shown, null)
        const stopped = launcher()
        stopped.kernel.stop()
        stopped.settle()
        assert.equal(stopped.bar.shown, null)
        assert.equal(stopped.bar.hidden, 0)
    })

    it("is shown once when the files are read again before it was shown", () => {
        const { settle, kernel, host } = launcher()
        let shows = 0
        host.menubar.show = () => { shows++ }
        kernel.start()
        settle()
        assert.equal(shows, 1)
    })

    it("is an hourglass while a command runs, also one that fails, and lists it", async () => {
        const ends = []
        const slow = () => ({ name: "slow", commands: [
            { id: "slow.go", title: "Go…", run: (args, ctx, signal) => new Promise((resolve, reject) => { ends.push({ resolve, reject, signal }) }) },
            { id: "slow.stop", title: "Stop Me", cancellable: true, run: (args, ctx, signal) => new Promise((resolve, reject) => { signal.addEventListener("abort", () => reject(new Error("aborted"))) }) },
            { id: "slow.quick", title: "Quick", run() {} },
        ] })
        const { settle, bar, titles, kernel, host } = launcher(null, [slow])
        settle()
        const shown = [bar.shown]
        kernel.executeCommand("slow.quick")
        kernel.executeCommand("slow.go")
        settle()
        assert.deepEqual([bar.shown.symbol, titles().slice(0, 2)], ["hourglass", ["Running…", "-"]])
        bar.shown.entries()[0].run()
        for (let i = 0; i < 5; i++) await tick()
        assert.deepEqual(host.view.rows.map(({ label, description, enabled }) => [label, description, enabled]), [["Go", "Just started · Cannot be stopped", false]])
        kernel.hide()
        kernel.executeCommand("slow.stop")
        ends[0].reject(new Error("broken"))
        await tick()
        await tick()
        assert.equal(bar.shown.symbol, "hourglass", "another one still runs")
        kernel.executeCommand("workbench.showRunning")
        for (let i = 0; i < 5; i++) await tick()
        await host.pick("Stop Me")
        for (let i = 0; i < 5; i++) await tick()
        assert.deepEqual([bar.shown.symbol, host.alerts], [shown[0].symbol, ["Could not run Go…: broken", "Stopped: Stop Me"]])
    })

    it("goes away with the launcher", () => {
        const { settle, kernel, bar } = launcher()
        settle()
        kernel.stop()
        assert.equal(bar.shown, null)
    })
})
