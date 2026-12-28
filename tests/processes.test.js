"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const PS = [
    "    1   3.7  28144 /sbin/launchd",
    "98043  45.1 392848 /Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper (Renderer).app/Contents/MacOS/Code Helper (Renderer)",
    "  399   0.0    528 autofsd",
    " 5769  12.0  17104 Core Audio Driver (ARK.driver)",
    "",
].join("\n")
const BUSIEST_FIRST = ["Code Helper (Renderer)", "Core Audio Driver (ARK.driver)", "launchd", "autofsd"]

function launcher({ settings, kill } = {}) {
    const timers = []
    const state = { ps: { stdout: PS } }
    const made = setup([plugin("workbench"), plugin("processes")], {
        settings,
        services: { after: (seconds, fn) => timers.push([seconds, fn]) },
    })
    made.host.answers = (command) => command === "/bin/ps" ? state.ps : command === "/bin/kill" ? kill : undefined
    const calls = (command) => made.host.execs.filter((call) => call.command === command).map((call) => call.args)
    // Lets a read of ps start, answer and be drawn.
    const settle = async () => { for (let turn = 0; turn < 4; turn++) await tick() }
    return Object.assign(made, {
        timers, state, settle,
        reads: () => calls("/bin/ps").length,
        kills: () => calls("/bin/kill"),
        // Runs the timers that are waiting, as the app would after their delay.
        elapse: async () => { for (const [, fn] of timers.splice(0)) fn(); await settle() },
        open: async () => { made.kernel.enter({ query: "processes " }); await settle() },
        act: async (row, action) => {
            made.host.highlight(row)
            made.kernel.press("cmd+k")
            await tick()
            await made.host.pick(action)
            await settle()
        },
    })
}

describe("processes", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("parses what ps prints, busiest first, with spaces in a command", () => {
        assert.deepEqual(plugin("processes").parseProcesses(PS), [
            { pid: 98043, cpu: 45.1, mb: 383, name: "Code Helper (Renderer)" },
            { pid: 5769, cpu: 12, mb: 16, name: "Core Audio Driver (ARK.driver)" },
            { pid: 1, cpu: 3.7, mb: 27, name: "launchd" },
            { pid: 399, cpu: 0, mb: 0, name: "autofsd" },
        ])
    })

    it("parses the decimal comma ps prints in some locales", () => {
        assert.deepEqual(plugin("processes").parseProcesses("    1   3,7  28144 /sbin/launchd\n"), [{ pid: 1, cpu: 3.7, mb: 27, name: "launchd" }])
    })

    it("lists the processes busiest first, and keeps that order after one was used", async () => {
        const { host, open, act, kernel, settle, reads } = launcher()
        await open()
        assert.deepEqual(host.execs[0].args, ["-Ao", "pid=,pcpu=,rss=,comm="])
        assert.deepEqual(host.labels(), BUSIEST_FIRST)
        assert.equal(host.view.rows[0].description, "45.1% CPU · 383 MB · pid 98043")
        // Return on a row opens its actions, and counts as a use of the row.
        await host.pick("autofsd")
        assert.deepEqual(host.labels(), ["Quit", "Force Quit"])
        await host.escape()
        await act("autofsd", "Quit")
        kernel.enter({ query: "processes " })
        await settle()
        assert.equal(reads(), 2)
        assert.deepEqual(host.labels(), BUSIEST_FIRST)
    })

    it("lists at most `limit` processes, the busiest", async () => {
        const { host, open } = launcher({ settings: '{ "processes.limit": 2 }' })
        await open()
        assert.deepEqual(host.labels(), BUSIEST_FIRST.slice(0, 2))
    })

    it("reads again after each interval while open, and keeps the highlighted process", async () => {
        const { host, open, state, timers, elapse, reads } = launcher({ settings: '{ "processes.refreshSeconds": 5 }' })
        await open()
        assert.equal(reads(), 1)
        assert.deepEqual(timers.map(([seconds]) => seconds), [5])
        host.highlight("launchd")
        state.ps = { stdout: "    1  80.0  28144 /sbin/launchd\n98043  95.1 392848 /x/Code\n" }
        await elapse()
        assert.equal(reads(), 2)
        assert.deepEqual(host.labels(), ["Code", "launchd"])
        assert.equal(host.view.selected, 1)
        assert.equal(timers.length, 1)
        await elapse()
        assert.equal(reads(), 3)
    })

    it("does not read again after the launcher closed", async () => {
        const { host, open, timers, elapse, reads } = launcher()
        await open()
        await host.away()
        await elapse()
        assert.equal(reads(), 1)
        assert.deepEqual(timers, [])
    })

    it("starts no timer when the launcher closes during a read", async () => {
        const { kernel, host, timers, settle, reads } = launcher()
        kernel.enter({ query: "processes " })
        await host.away()
        await settle()
        assert.equal(reads(), 1)
        assert.deepEqual(timers, [])
    })

    it("does not read while another picker is shown, and reads again on the way back", async () => {
        const { host, open, elapse, reads, timers, settle } = launcher()
        await open()
        await host.type("something else")
        await elapse()
        assert.equal(reads(), 1)
        assert.deepEqual(timers, [])
        await host.type("processes ")
        await settle()
        assert.equal(reads(), 2)
        assert.equal(timers.length, 1)
    })

    it("quits the process of the row", async () => {
        const { host, open, act, kills } = launcher()
        await open()
        await act("Core Audio Driver (ARK.driver)", "Quit")
        assert.deepEqual(kills(), [["-TERM", "5769"]])
        assert.deepEqual(host.alerts, [])
    })

    it("asks before a force quit, and does it only on yes", async () => {
        const { host, open, act, kills, settle } = launcher()
        await open()
        await act("launchd", "Force Quit")
        assert.equal(host.view.placeholder, "Force quit launchd? Anything unsaved in it is lost.")
        assert.deepEqual(kills(), [])
        await host.pick("No")
        await settle()
        assert.deepEqual(kills(), [])
        await host.away()
        await open()
        await act("launchd", "Force Quit")
        await host.pick("Yes")
        await settle()
        assert.deepEqual(kills(), [["-9", "1"]])
    })

    it("says so when a process could not be quit", async () => {
        const { host, open, act } = launcher({ kill: { code: 1, stderr: "kill: 1: Operation not permitted\nmore\n" } })
        await open()
        await act("launchd", "Quit")
        assert.deepEqual(host.alerts, ["Could not quit launchd: kill: 1: Operation not permitted"])
    })

    it("sends nothing to a pid that means a group of processes", async () => {
        const { kernel, host, kills } = launcher()
        for (const pid of [0, -1, "1", undefined]) await kernel.executeCommand("processes.quit", { process: { pid } })
        assert.deepEqual(kills(), [])
        assert.equal(host.alerts.length, 4)
    })

    it("lists nothing when ps fails, and tries again", async () => {
        const { host, open, state, elapse } = launcher()
        state.ps = { code: 1, stdout: PS, stderr: "ps: no" }
        await open()
        assert.deepEqual(host.labels(), ["No processes"])
        assert.deepEqual(host.alerts, [])
        assert.deepEqual(host.logs, ["error: processes: ps: ps: no"])
        state.ps = { stdout: PS }
        await elapse()
        assert.deepEqual(host.labels(), BUSIEST_FIRST)
    })
})
