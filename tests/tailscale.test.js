"use strict"

const assert = require("node:assert/strict")
const { describe, it } = require("node:test")
const { setup, tick, plugin } = require("./fakehost.js")

describe("tailscale", () => {
    function world(on) {
        const sent = []
        const made = setup([plugin("workbench"), plugin("tailscale")], { settings: "{}", services: { hasProgram: () => true } })
        made.host.answers = (program, args) => {
            if (program !== "tailscale") return null
            if (args[0] === "status") return { code: on ? 0 : 1 }
            sent.push(args[0])
            return args[0] === "up" ? { code: 1, stderr: "not signed in" } : { code: 0 }
        }
        return Object.assign(made, { sent })
    }

    it("offers to connect while it is off, and to disconnect while it is on", async () => {
        for (const [on, title] of [[false, "Tailscale: Connect"], [true, "Tailscale: Disconnect"]]) {
            const made = world(on)
            made.kernel.enter({ query: ">tailscale" })
            for (let turn = 0; turn < 30; turn++) await tick()
            assert.deepEqual(made.host.labels().filter((label) => label.startsWith("Tailscale")), [title])
        }
    })

    it("is listed outside the launcher, as for voice, by how it is now", async () => {
        const made = world(true)
        let labels = []
        const asks = (cl) => ({ name: "asks", commands: [{ id: "asks.rows", title: "Rows", run: async () => { labels = (await cl.getRows("commands")).map((row) => row.label) } }] })
        const all = setup([plugin("workbench"), plugin("tailscale"), asks], { settings: "{}", services: { hasProgram: () => true } })
        all.host.answers = made.host.answers
        await all.kernel.executeCommand("asks.rows")
        assert.deepEqual(labels.filter((label) => label.startsWith("Tailscale")), ["Tailscale: Disconnect"])
    })

    it("connects and disconnects, and tells what went wrong", async () => {
        const made = world(true)
        await made.kernel.executeCommand("tailscale.down")
        assert.equal((await made.kernel.executeCommand("tailscale.up")).code, 1)
        assert.deepEqual([made.sent, made.host.alerts], [["down", "up"], ["Tailscale is disconnected", "Tailscale: not signed in"]])
    })
})
