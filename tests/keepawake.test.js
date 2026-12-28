"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const ASSERTIONS = `Assertion status system-wide:
   PreventUserIdleSystemSleep     1
Listed by owning process:
   pid 501(caffeinate): [0x0001] 00:02:11 PreventUserIdleSystemSleep named: "caffeinate command-line tool"
   pid 501(caffeinate): [0x0002] 00:02:11 PreventUserIdleDisplaySleep named: "caffeinate command-line tool"
   pid 77(coreaudiod): [0x0003] 00:00:05 PreventUserIdleSystemSleep named: "com.apple.audio"
`

// caffeinate runs until its signal aborts or the test ends it by hand.
function launcher(settings) {
    const made = setup([plugin("workbench"), plugin("keepawake")], { settings })
    const runs = []
    made.host.exec = (command, args, options) => {
        made.host.execs.push({ command, args, options })
        if (command !== "/usr/bin/caffeinate") return Promise.resolve({ code: 0, stdout: ASSERTIONS, stderr: "" })
        return new Promise((resolve) => {
            const run = { args, ended: false, end: () => { run.ended = true; resolve({ code: 0, stdout: "", stderr: "" }) } }
            options.signal.addEventListener("abort", run.end)
            runs.push(run)
        })
    }
    const row = (label) => made.host.view.rows.find((each) => each.label === label)?.description
    return Object.assign(made, { runs, row })
}

describe("keepawake", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("gives caffeinate the display flag and the time in seconds", () => {
        const { caffeinateArgs } = plugin("keepawake")
        assert.deepEqual(caffeinateArgs(null, true), ["-di"])
        assert.deepEqual(caffeinateArgs(15, false), ["-i", "-t", "900"])
        assert.deepEqual(caffeinateArgs(0, true), ["-di"])
    })

    it("names each process that holds the Mac awake once", () => {
        assert.deepEqual(plugin("keepawake").parseHolders(ASSERTIONS),
            ["caffeinate (PreventUserIdleSystemSleep)", "coreaudiod (PreventUserIdleSystemSleep)"])
    })

    it("starts caffeinate from the panel and shows that it is on", async () => {
        const { kernel, host, runs, row } = launcher('{ "keepawake.display": false }')
        kernel.enter({ query: "awake " })
        await tick()
        assert.equal(row("Keep Awake"), "Off")
        assert.equal(row("Now"), "Timer · Off")
        await host.pick("Keep Awake")
        await tick()
        assert.deepEqual(runs.map((run) => run.args), [["-i"]])
        assert.equal(row("Keep Awake"), "On")
        assert.equal(row("Now"), "Timer · Until you turn it off")
        await host.pick("Keep Awake")
        await tick()
        assert.equal(runs[0].ended, true)
        assert.equal(row("Keep Awake"), "Off")
    })

    it("keeps awake for a time picked from keepawake.durations", async () => {
        const { kernel, host, runs, row } = launcher('{ "keepawake.durations": [20, 90, 120, "x", -5] }')
        kernel.enter({ query: "awake " })
        await tick()
        await host.pick("Keep Awake For…")
        assert.deepEqual(host.labels(), ["20 minutes", "90 minutes", "2 hours"])
        await host.pick("2 hours")
        await tick()
        assert.deepEqual(runs[0].args, ["-di", "-t", "7200"])
        assert.equal(row("Now"), "Timer · 2 hours left")
        // 58 and a half minutes are left: a started minute counts.
        host.time += 61 * 60_000 + 30_000
        kernel.invalidate("keepawake.panel")
        await tick()
        assert.equal(row("Now"), "Timer · 59 minutes left")
    })

    it("adds and takes away a quarter of an hour, one caffeinate at a time", async () => {
        const { kernel, runs } = launcher()
        await kernel.executeCommand("keepawake.minutes.increase")
        await kernel.executeCommand("keepawake.minutes.increase")
        assert.deepEqual(runs.map((run) => [run.args.at(-1), run.ended]), [["900", true], ["1800", false]])
        await kernel.executeCommand("keepawake.minutes.decrease")
        await kernel.executeCommand("keepawake.minutes.decrease")
        assert.deepEqual(runs.map((run) => run.ended), [true, true, true])
        assert.equal(runs.length, 3)
    })

    it("shows off again when caffeinate ends by itself", async () => {
        const { kernel, host, runs, row } = launcher()
        await kernel.executeCommand("keepawake.for", { value: 15 })
        kernel.enter({ query: "awake " })
        await tick()
        assert.equal(row("Keep Awake"), "On")
        runs[0].end()
        await tick()
        assert.equal(row("Keep Awake"), "Off")
        assert.equal(host.visible, true)
    })

    it("offers Keep Awake or Allow Sleep in the palette, whichever applies", async () => {
        const { kernel, host, runs } = launcher()
        const offered = async () => {
            kernel.enter({ query: ">Keep Awake: " })
            await tick()
            const labels = host.labels().filter((label) => label === "Keep Awake: Keep Awake" || label === "Keep Awake: Allow Sleep")
            return labels
        }
        assert.deepEqual(await offered(), ["Keep Awake: Keep Awake"])
        await host.pick("Keep Awake: Keep Awake")
        assert.equal(host.visible, false)
        assert.deepEqual(await offered(), ["Keep Awake: Allow Sleep"])
        await host.pick("Keep Awake: Allow Sleep")
        assert.equal(runs[0].ended, true)
        assert.deepEqual(host.alerts, ["Keeping awake", "Sleep allowed again"])
    })

    it("says what keeps the Mac awake", async () => {
        const { kernel, host } = launcher()
        await kernel.executeCommand("keepawake.holders")
        assert.deepEqual(host.alerts, ["Kept awake by caffeinate (PreventUserIdleSystemSleep), coreaudiod (PreventUserIdleSystemSleep)"])
    })

    it("stops caffeinate when the plugin is unloaded", async () => {
        const { kernel, runs } = launcher()
        await kernel.executeCommand("keepawake.toggle")
        kernel.stop()
        assert.equal(runs[0].ended, true)
    })
})
