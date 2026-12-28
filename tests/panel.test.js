"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const panel = require("../CommandLayer.spoon2/lib/panel.js")

// A plugin with every kind of item over plain variables.
function launcher(root = true) {
    const state = { on: false, speed: "slow", level: 3, sets: [] }
    const made = setup([plugin("workbench"), (cl) => {
        const parts = panel(cl, {
            name: "lamp", title: "Lamp", prefix: "lamp ", root,
            items: [
                panel.toggle({ id: "power", label: "Power", get: () => state.on, set: async (on) => { await tick(); state.on = on } }),
                panel.status({ label: "Bulb", get: () => state.on ? "warm" : "cold" }),
                panel.group("Fan", [
                    panel.choice({ id: "speed", label: "Speed", get: () => state.speed, set: (speed) => { state.speed = speed }, options: () => ["slow", "fast"] }),
                    panel.stepper({ id: "level", label: "Level", step: 2, min: 0, max: 6, get: () => state.level, set: (level) => { state.sets.push(level); state.level = level }, format: (level) => `${level} of 6` }),
                ]),
            ],
        })
        state.changed = parts.changed
        return { name: "lamp", ...parts }
    }])
    return Object.assign(made, { state })
}

const view = (host) => host.view.rows.map((row) => [row.label, row.description, row.enabled])
// A row by its label: the kernel orders rows by use, so a row's place changes after a pick.
const rowOf = (host, label) => view(host).find((row) => row[0] === label)

describe("panel", () => {
    it("shows each item with its value, a group's name before it", async () => {
        const { kernel, host, problems } = launcher()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "lamp " })
        await tick()
        assert.deepEqual(view(host), [
            ["Power", "Off", true], ["Bulb", "cold", false], ["Speed", "Fan · slow", true],
            ["Level: Increase", "Fan · 3 of 6", true], ["Level: Decrease", "Fan · 3 of 6", true],
        ])
    })

    it("toggles, stays open and shows the new values", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        await host.pick("Power")
        await tick()
        assert.equal(state.on, true)
        assert.equal(host.visible, true)
        assert.deepEqual([rowOf(host, "Power"), rowOf(host, "Bulb")], [["Power", "On", true], ["Bulb", "warm", false]])
        assert.equal(host.labels().length, 5)
        await host.pick("Power")
        await tick()
        assert.deepEqual(rowOf(host, "Power"), ["Power", "Off", true])
    })

    it("does nothing when a status row is picked", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        await host.pick("Bulb")
        assert.equal(state.on, false)
        assert.equal(host.visible, true)
    })

    it("asks which value of a choice and comes back to the panel", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        await host.pick("Speed")
        assert.deepEqual(host.labels(), ["slow", "fast"])
        await host.pick("fast")
        await tick()
        assert.equal(state.speed, "fast")
        assert.deepEqual(rowOf(host, "Speed"), ["Speed", "Fan · fast", true])
    })

    it("steps a number within its limits", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        for (const label of ["Level: Increase", "Level: Increase", "Level: Increase", "Level: Decrease"]) {
            await host.pick(label)
            await tick()
        }
        assert.deepEqual(state.sets, [5, 6, 6, 4])
        assert.deepEqual(rowOf(host, "Level: Increase"), ["Level: Increase", "Fan · 4 of 6", true])
        for (let n = 0; n < 3; n++) await kernel.executeCommand("lamp.level.decrease")
        assert.deepEqual(state.sets.slice(4), [2, 0, 0])
    })

    it("changes state by command id, for a key", async () => {
        const { kernel, state } = launcher()
        await kernel.executeCommand("lamp.speed", { value: "fast" })
        await kernel.executeCommand("lamp.level.decrease")
        assert.equal(state.speed, "fast")
        assert.equal(state.level, 1)
    })

    it("redraws an open panel when the state changed from outside", async () => {
        const { kernel, host, state } = launcher()
        kernel.enter({ query: "lamp " })
        await tick()
        state.level = 0
        state.changed()
        await tick()
        assert.deepEqual(rowOf(host, "Level: Decrease"), ["Level: Decrease", "Fan · 0 of 6", true])
    })

    it("opens from a row in the root picker only when asked for", async () => {
        const first = launcher()
        first.kernel.enter()
        await tick()
        await first.host.type("lamp")
        await first.host.pick("Lamp")
        assert.equal(first.host.labels().includes("Power"), true)
        const second = launcher(false)
        second.kernel.enter()
        await tick()
        await second.host.type("lamp")
        assert.equal(second.host.labels().includes("Lamp"), false)
    })

    it("keeps its commands out of the palette", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: ">" })
        await tick()
        assert.equal(host.labels().some((label) => label.startsWith("Lamp")), false)
    })

    it("refuses an item type it does not know", () => {
        assert.throws(() => panel({ invalidate() {} }, { name: "x", title: "X", items: [{ type: "dial", label: "D" }] }), /no item type "dial"/)
    })
})
