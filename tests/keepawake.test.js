"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const ASSERTIONS = `Assertion status system-wide:
   PreventUserIdleSystemSleep     1
Listed by owning process:
   pid 501(caffeinate): [0x0001] 00:02:11 PreventUserIdleSystemSleep named: "caffeinate command-line tool"
   pid 501(caffeinate): [0x0002] 00:02:11 PreventUserIdleDisplaySleep named: "caffeinate command-line tool"
   pid 77(coreaudiod): [0x0003] 00:00:05 PreventUserIdleSystemSleep named: "com.apple.audio"
   pid 78(Brave Browser): [0x0004] 00:00:36 NoDisplaySleepAssertion named: "Video Wake Lock"
   pid 9(WindowServer): [0x0005] 00:00:00 UserIsActive named: "PreventNothing"
   pid 362(powerd): [0x0006] 00:00:38 InternalPreventDisplaySleep named: "delayDisplayOff"
`

// The Mac as the plugin sees it: what is held, and what a reload finds again.
function launcher(settings, { power = { held: null, kept: null, refuses: false }, start = true } = {}) {
    const timers = []
    const holds = []
    const made = setup([plugin("workbench"), plugin("keepawake")], {
        settings,
        services: {
            after: (seconds, fn) => timers.push([seconds, fn]),
            power: {
                prevent: (display) => { if (power.refuses) return false; power.held = display ? "display" : "system"; holds.push(power.held); return true },
                allow: () => { power.held = null },
                remember: (until) => { power.kept = { until } },
                forget: () => { power.kept = null },
                remembered: () => power.kept,
            },
        },
    })
    made.host.exec = async () => ({ code: 0, stdout: ASSERTIONS, stderr: "" })
    // The timers of the start.
    if (start) for (const [, fn] of timers.splice(0)) fn()
    const row = (label) => made.host.view.rows.find((each) => each.label === label)?.description
    return Object.assign(made, { timers, holds, power, row })
}

describe("keepawake", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("names each process that holds the Mac awake once", () => {
        assert.deepEqual(plugin("keepawake").parseHolders(ASSERTIONS),
            ["caffeinate (PreventUserIdleSystemSleep)", "coreaudiod (PreventUserIdleSystemSleep)", "Brave Browser (NoDisplaySleepAssertion)"])
    })

    it("starts from the panel and shows that it is on", async () => {
        const { kernel, host, power, row } = launcher('{ "keepawake.display": false }')
        kernel.enter({ query: "awake " })
        await tick()
        assert.equal(row("Keep Awake"), "Off")
        assert.equal(row("Now"), "Timer · Off")
        await host.pick("Keep Awake")
        await tick()
        assert.equal(power.held, "system")
        assert.equal(row("Keep Awake"), "On")
        assert.equal(row("Now"), "Timer · Until you turn it off")
        await host.pick("Keep Awake")
        await tick()
        assert.equal(power.held, null)
        assert.equal(row("Keep Awake"), "Off")
    })

    it("keeps awake for a time picked from keepawake.durations", async () => {
        const { kernel, host, power, timers, row } = launcher('{ "keepawake.durations": [20, 90, 120, "x", -5] }')
        kernel.enter({ query: "awake " })
        await tick()
        await host.pick("Keep Awake For…")
        assert.deepEqual(host.labels(), ["20 minutes", "90 minutes", "2 hours"])
        await host.pick("2 hours")
        await tick()
        assert.equal(power.held, "display")
        assert.equal(timers.at(-1)[0], 7200)
        assert.equal(row("Now"), "Timer · 2 hours left")
        // 58 and a half minutes are left: a started minute counts.
        host.time += 61 * 60_000 + 30_000
        kernel.invalidate("keepawake.panel")
        await tick()
        assert.equal(row("Now"), "Timer · 59 minutes left")
    })

    it("ends with the last time given, not with one before it", async () => {
        const { kernel, power, timers } = launcher()
        await kernel.executeCommand("keepawake.minutes.increase")
        await kernel.executeCommand("keepawake.minutes.increase")
        assert.deepEqual(timers.map(([seconds]) => seconds), [900, 1800])
        timers[0][1]()
        assert.equal(power.held, "display")
        await kernel.executeCommand("keepawake.minutes.decrease")
        await kernel.executeCommand("keepawake.minutes.decrease")
        assert.deepEqual([power.held, power.kept], [null, null])
    })

    it("shows off again when the time is over", async () => {
        const { kernel, host, timers, power, row } = launcher()
        await kernel.executeCommand("keepawake.for", { value: 15 })
        kernel.enter({ query: "awake " })
        await tick()
        assert.equal(row("Keep Awake"), "On")
        timers.at(-1)[1]()
        await tick()
        assert.equal(row("Keep Awake"), "Off")
        assert.equal(host.visible, true)
        assert.deepEqual([power.held, power.kept], [null, null])
    })

    it("says so when macOS refuses, and shows off", async () => {
        const { kernel, host, power } = launcher("{}", { power: { held: null, kept: null, refuses: true } })
        await kernel.executeCommand("keepawake.on")
        assert.deepEqual(host.alerts, ["macOS refused to stay awake"])
        assert.equal(power.kept, null)
    })

    it("offers Keep Awake or Allow Sleep in the palette, whichever applies", async () => {
        const { kernel, host, power } = launcher()
        const offered = async () => {
            kernel.enter({ query: ">Keep Awake: " })
            await tick()
            return host.labels().filter((label) => label === "Keep Awake: Keep Awake" || label === "Keep Awake: Allow Sleep")
        }
        assert.deepEqual(await offered(), ["Keep Awake: Keep Awake"])
        await host.pick("Keep Awake: Keep Awake")
        assert.equal(host.visible, false)
        assert.deepEqual(await offered(), ["Keep Awake: Allow Sleep"])
        await host.pick("Keep Awake: Allow Sleep")
        assert.equal(power.held, null)
        assert.deepEqual(host.alerts, ["Keeping awake", "Sleep allowed again"])
    })

    it("says what keeps the Mac awake", async () => {
        const { kernel, host } = launcher()
        await kernel.executeCommand("keepawake.holders")
        assert.deepEqual(host.alerts, ["Kept awake by caffeinate (PreventUserIdleSystemSleep), coreaudiod (PreventUserIdleSystemSleep), Brave Browser (NoDisplaySleepAssertion)"])
    })

    it("goes on after a reload until the same time, and not after that time", async () => {
        const first = launcher()
        await first.kernel.executeCommand("keepawake.for", { value: 15 })
        first.kernel.stop()
        assert.equal(first.power.held, null)
        const { until } = first.power.kept
        const second = launcher("{}", { power: first.power })
        assert.equal(second.power.held, "display")
        assert.equal(second.timers.at(-1)[0], (until - second.host.time) / 1000)
        second.kernel.stop()
        const late = launcher("{}", { power: { held: null, kept: { until: 5 }, refuses: false } })
        assert.equal(late.power.held, null)
        const endless = launcher("{}", { power: { held: null, kept: { until: null }, refuses: false } })
        assert.equal(endless.power.held, "display")
    })

    it("holds nothing after a reload that switches the plugin off", () => {
        const power = { held: null, kept: { until: null }, refuses: false }
        launcher('{ "keepawake.enabled": false }', { power })
        assert.equal(power.held, null)
        // Loaded again before its first timer: only the new one may hold the Mac awake.
        const { kernel, timers, holds } = launcher("{}", { power, start: false })
        const old = timers.splice(0)
        kernel.stop()
        kernel.start({ settings: "{}", keybindings: null })
        for (const [, fn] of old) fn()
        assert.deepEqual(holds, [])
    })
})

describe("the power service", () => {
    function service(pid, stored = {}) {
        const on = new Set()
        globalThis.hs = /** @type {any} */ ({
            appinfo: { pid },
            power: { preventSleep: (type) => { on.add(type); return true }, allowSleep: (type) => on.delete(type), isSleepPrevented: (type) => on.has(type) },
            userdefaults: { get: (key) => stored[key] ?? null, set: (key, value) => { stored[key] = value }, clear: (key) => delete stored[key] },
        })
        return { on, stored, power: require("../CommandLayer.spoon2/host/services/power.js")().power }
    }

    it("holds the machine, and the display when asked", () => {
        const { on, power } = service(1)
        assert.equal(power.prevent(false), true)
        assert.deepEqual([...on], ["systemIdle"])
        power.prevent(true)
        assert.deepEqual([...on], ["systemIdle", "display"])
        power.allow()
        assert.deepEqual([...on], [])
    })

    it("remembers for this run of the app only", () => {
        const { power, stored } = service(1)
        power.remember(42)
        assert.deepEqual(power.remembered(), { until: 42 })
        assert.equal(service(2, stored).power.remembered(), null)
        service(1, stored).power.forget()
        assert.equal(service(1, stored).power.remembered(), null)
    })
})
