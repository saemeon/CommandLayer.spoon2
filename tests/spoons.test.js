"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

function launcher(settings) {
    const calls = []
    const opened = []
    const loaded = {
        CommandLayer: { actions: [{ name: "enter", message: "Open the launcher" }] },
        Caffeine: { actions: [{ name: "toggle", message: "Toggle caffeine" }, { name: "break", message: "" }], methods: ["start", "boom"] },
        Plain: { actions: [], methods: ["show"] },
    }
    const spoons = {
        list: () => Object.keys(loaded).map((name) => ({ name, actions: loaded[name].actions })),
        run(name, action) {
            if (!loaded[name]?.actions.some((each) => each.name === action)) return { found: false }
            if (action === "break") return { found: true, error: "no display" }
            calls.push(`${name}.${action}`)
            return { found: true }
        },
        call(name, method, args) {
            if (!loaded[name]?.methods?.includes(method)) return { found: false }
            if (method === "boom") return { found: true, error: "it broke" }
            calls.push(`${name}.${method}(${args.join(",")})`)
            return { found: true, value: 42 }
        },
    }
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: (args) => { opened.push(args.target) } }] })
    const made = setup([plugin("workbench"), plugin("spoons"), system], { settings, services: { spoons } })
    return Object.assign(made, { calls, opened })
}

describe("spoons", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("offers each action of each other Spoon, by its message, and runs the one picked", async () => {
        const { kernel, host, calls } = launcher()
        kernel.enter({ query: "spoons " })
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]).sort(), [["Caffeine: Toggle caffeine", "Spoon"], ["Caffeine: break", "Spoon"]])
        await host.type("spoons toggle")
        await host.pick("Caffeine: Toggle caffeine")
        await tick()
        assert.deepEqual(calls, ["Caffeine.toggle"])
        assert.equal(kernel.isOpen(), false)
    })

    it("offers the actions in the root picker too, and of this Spoon when the setting says so", async () => {
        const { kernel, host } = launcher('{ "spoons.skip": [] }')
        kernel.enter()
        await tick()
        assert.equal(host.labels().includes("CommandLayer: Open the launcher"), true)
        assert.equal(host.labels().includes("Caffeine: Toggle caffeine"), true)
        // An action is found by its name too, when the message does not hold it.
        await host.type("spoons 'enter")
        assert.deepEqual(host.labels(), ["CommandLayer: Open the launcher"])
    })

    it("says so when the Spoons export nothing", async () => {
        const { kernel, host } = launcher('{ "spoons.skip": ["CommandLayer", "Caffeine"] }')
        kernel.enter({ query: "spoons " })
        await tick()
        assert.deepEqual(host.labels(), ["No other Spoon exports actions"])
    })

    it("says so when an action fails or is not there", async () => {
        const { kernel, host, calls } = launcher()
        await kernel.executeCommand("spoons.run", { spoon: "Caffeine", action: "break" })
        await kernel.executeCommand("spoons.run", { spoon: "Caffeine", action: "none" })
        assert.deepEqual(host.alerts, ["Caffeine: break failed", "There is no action none in the Spoon Caffeine"])
        assert.match(host.logs.join("\n"), /Caffeine: break: no display/)
        assert.deepEqual(calls, [])
    })

    it("calls a method of a Spoon with arguments and returns what it returned", async () => {
        const { kernel, host, calls } = launcher()
        assert.equal(await kernel.executeCommand("spoons.call", { spoon: "Caffeine", method: "start", args: [1, "a"] }), 42)
        await kernel.executeCommand("spoons.call", { spoon: "Plain", method: "show" })
        assert.deepEqual(calls, ["Caffeine.start(1,a)", "Plain.show()"])
        assert.deepEqual(host.alerts, [])
    })

    it("opens the fallback when the Spoon or the method is not there, or says which is missing", async () => {
        const { kernel, host, opened, calls } = launcher()
        await kernel.executeCommand("spoons.call", { spoon: "Missing", method: "show", fallback: "raycast://x" })
        await kernel.executeCommand("spoons.call", { spoon: "Missing", method: "show" })
        await kernel.executeCommand("spoons.call", { spoon: "Plain", method: "hide" })
        await kernel.executeCommand("spoons.call", { spoon: "Caffeine", method: "boom", fallback: "raycast://y" })
        assert.deepEqual(opened, ["raycast://x"])
        assert.deepEqual(host.alerts, ["The Spoon Missing is not loaded", "The Spoon Plain has no hide()", "Caffeine.boom() failed"])
        assert.deepEqual(calls, [])
    })
})
