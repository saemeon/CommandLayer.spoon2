"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, plugin } = require("./fakehost.js")

describe("text from the screen", () => {
    function launcher(loaded) {
        const calls = []
        const spoons = {
            list: () => loaded.map((name) => ({ name, actions: [{ name: "capture", message: "" }] })), properties: () => [], setProperty() {},
            call: (...given) => { calls.push(given); return { found: true, value: Promise.resolve() } },
        }
        return { ...setup(["workbench", "spoons", "textcapture"].map(plugin), { services: { spoons } }), calls }
    }

    it("is found by what it does, and hands over to the Spoon", async () => {
        const { kernel, host, problems, calls } = launcher(["TextCapture"])
        kernel.enter()
        await host.type("ocr")
        // One row: that of the Spoon's own action would be a second one for the same.
        assert.deepEqual([problems, host.labels().filter((label) => /text|capture/i.test(label))], [[], ["Text: Copy Text from Screen"]])
        await host.type("capture")
        assert.deepEqual(host.labels().filter((label) => /capture/i.test(label)), [])
        await kernel.executeCommand("textcapture.capture")
        assert.deepEqual(calls, [["TextCapture", "capture", []]])
    })

    it("says what it needs while the Spoon is not loaded", async () => {
        const { kernel, calls } = launcher([])
        const about = kernel.getProblems()
        await kernel.executeCommand("textcapture.capture")
        assert.deepEqual([about, calls], [[], []])
    })
})
