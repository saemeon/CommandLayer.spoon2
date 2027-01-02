"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const PS = [
    "    1   3.7   0:03.00  28144 /sbin/launchd",
    "98043  45.1 351:55.14 392848 /Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper (Renderer).app/Contents/MacOS/Code Helper (Renderer)",
    "  399   0.0   0:00.10    528 autofsd",
    " 5769  12.0   1:00.50  17104 Core Audio Driver (ARK.driver)",
    "",
].join("\n")
const CODE = "/Applications/Visual Studio Code.app/Contents/Frameworks/Code Helper (Renderer).app/Contents/MacOS/Code Helper (Renderer)"
const commandOf = (pid) => plugin("processes").parseProcesses(PS).find((process) => String(process.pid) === pid)?.command ?? ""
const BUSIEST_FIRST = ["Code Helper (Renderer)", "Core Audio Driver (ARK.driver)", "launchd", "autofsd"]

function launcher({ settings, kill, extra = [] } = {}) {
    const timers = []
    const state = { ps: { stdout: PS } }
    const made = setup([plugin("workbench"), plugin("processes"), ...extra], {
        settings,
        services: { after: (seconds, fn) => timers.push([seconds, fn]) },
    })
    made.host.answers = (command, args) => command === "/bin/ps" ? args[0] === "-o" ? { stdout: `${state.now ?? commandOf(args[3])}\n` } : state.ps : command === "/bin/kill" ? kill : undefined
    const calls = (command) => made.host.execs.filter((call) => call.command === command).map((call) => call.args)
    // Lets a read of ps start, answer and be drawn.
    const settle = async () => { for (let turn = 0; turn < 4; turn++) await tick() }
    return Object.assign(made, {
        timers, state, settle,
        reads: () => calls("/bin/ps").filter((args) => args[0] === "-Ao").length,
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
            { pid: 98043, cpu: 45.1, seconds: 21115.14, mb: 383, name: "Code Helper (Renderer)", command: CODE },
            { pid: 5769, cpu: 12, seconds: 60.5, mb: 16, name: "Core Audio Driver (ARK.driver)", command: "Core Audio Driver (ARK.driver)" },
            { pid: 1, cpu: 3.7, seconds: 3, mb: 27, name: "launchd", command: "/sbin/launchd" },
            { pid: 399, cpu: 0, seconds: 0.1, mb: 0, name: "autofsd", command: "autofsd" },
        ])
    })

    it("parses the decimal comma ps prints in some locales", () => {
        assert.deepEqual(plugin("processes").parseProcesses("    1   3,7   1:02:03,50  28144 /sbin/launchd\n"), [{ pid: 1, cpu: 3.7, seconds: 3723.5, mb: 27, name: "launchd", command: "/sbin/launchd" }])
    })

    it("lists the processes busiest first, and keeps that order after one was used", async () => {
        const { host, open, act, kernel, settle, reads } = launcher()
        await open()
        assert.deepEqual(host.execs[0].args, ["-Ao", "pid=,pcpu=,time=,rss=,comm="])
        assert.deepEqual(host.labels(), BUSIEST_FIRST)
        assert.equal(host.view.rows[0].description, "45.1% CPU · 383 MB · pid 98043")
        // Return on a row opens its actions, and counts as a use of the row.
        await host.pick("autofsd")
        assert.deepEqual(host.labels(), ["Quit", "Force Quit", "Select Several"])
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
        state.ps = { stdout: "    1  80.0 0:03.00  28144 /sbin/launchd\n98043  95.1 0:09.00 392848 /x/Code\n" }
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

    it("sends nothing when the id belongs to another program by now", async () => {
        const { host, open, act, kills, state } = launcher()
        await open()
        state.now = "/usr/bin/other"
        await act("launchd", "Quit")
        assert.deepEqual(kills(), [])
        assert.deepEqual(host.alerts, ["launchd is no longer running"])
    })

    it("works the CPU use out from two reads, and keeps what ps says for a process that is new", () => {
        const { measured } = plugin("processes")
        const process = (pid, seconds, cpu, command = "/a") => ({ pid, seconds, cpu, command, mb: 1, name: "a" })
        const before = [process(1, 10, 50), process(2, 10, 50), process(3, 10, 50), process(5, 10, 50)]
        const now = [process(1, 10, 50), process(2, 13, 50), process(3, 13, 7, "/other"), process(4, 90, 8), process(5, 1, 9)]
        assert.deepEqual(measured(now, before, 2000).map(({ pid, cpu }) => [pid, cpu]), [[2, 150], [5, 9], [4, 8], [3, 7], [1, 0]])
    })

    it("shows the use since the last read, unless that was long ago or just now", async () => {
        const { host, open, elapse, state } = launcher()
        const read = (time) => { state.ps = { stdout: `    1  80.0  0:${time}  28144 /sbin/launchd\n` } }
        const shown = () => host.view.rows[0].description.split(" ")[0]
        read("10.00")
        await open()
        assert.equal(shown(), "80.0%")
        host.time += 2000
        read("10.50")
        await elapse()
        assert.equal(shown(), "25.0%")
        // Too close to the last one, which stays the one to measure from.
        host.time += 100
        await elapse()
        assert.equal(shown(), "80.0%")
        host.time += 900
        read("11.50")
        await elapse()
        assert.equal(shown(), "100.0%")
        host.time += 6001
        await elapse()
        assert.equal(shown(), "80.0%")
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

    describe("ports", () => {
        const LSOF = "p5769\ncCore Aud\nf35\nn127.0.0.1:5432\nf36\nn[::1]:5432\np98043\ncCode Hel\nf3\nn*:3000\nf4\nn127.0.0.1:3000\nf5\nn[::1]:80\np1\ncx\nf1\nn*:*\n"

        it("reads one for each program and port, and who can connect", () => {
            assert.deepEqual(plugin("processes").parsePorts(LSOF), [
                { port: 80, pid: 98043, name: "Code Hel", isLocal: true }, { port: 3000, pid: 98043, name: "Code Hel", isLocal: false }, { port: 5432, pid: 5769, name: "Core Aud", isLocal: true },
            ])
            assert.deepEqual(plugin("processes").parsePorts(""), [])
        })

        it("lists them with the program's whole name, quits the program and opens the page", async () => {
            const opened = []
            const made = launcher({ extra: [() => ({ name: "browser", commands: [{ id: "browser.open", title: "Open", palette: false, run: ({ page }) => { opened.push(page.url) } }] })] })
            const answers = made.host.answers
            made.host.answers = (command, args) => command === "/usr/sbin/lsof" ? { stdout: LSOF } : answers(command, args)
            made.kernel.enter({ query: "ports " })
            await made.settle()
            const label = "Code Helper (Renderer) on port 3000"
            assert.deepEqual(made.host.labels(), ["Code Helper (Renderer) on port 80", label, "Core Audio Driver (ARK.driver) on port 5432"])
            assert.equal(made.host.view.rows[1].description, "Also from the network · pid 98043")
            await made.host.pick(label)
            assert.deepEqual(made.host.labels(), ["Quit", "Force Quit", "Open in Browser", "Select Several"])
            await made.host.pick("Open in Browser")
            await made.settle()
            assert.deepEqual(opened, ["http://localhost:3000"])
            made.kernel.enter({ query: "ports " })
            await made.settle()
            await made.act(label, "Quit")
            assert.deepEqual(made.kills(), [["-TERM", "98043"]])
        })
    })
})
