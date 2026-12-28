"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

function launcher() {
    const calls = []
    const timers = []
    const made = setup([plugin("workbench"), plugin("system")], {
        services: {
            open: async (target, options) => { calls.push(["open", target, options]); return { code: made.code ?? 0 } },
            clipboard: { write: (text) => calls.push(["copy", text]) },
            keyStroke: (modifiers, key) => calls.push(["key", modifiers, key]),
            lockScreen: () => calls.push(["lock"]),
            after: (seconds, fn) => timers.push([seconds, fn]),
        },
    })
    return Object.assign(made, { calls, timers })
}

describe("system", () => {
    it("opens several targets in one app by bundle id", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("system.open", { target: ["/a", "/b"], bundle: "com.apple.Preview", application: "Preview" })
        assert.deepEqual(calls, [["open", ["/a", "/b"], { bundle: "com.apple.Preview", application: undefined, reveal: false }]])
    })

    it("does not run a bare open when the target is missing", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("system.open", { target: "" })
        await kernel.executeCommand("system.reveal", {})
        assert.deepEqual(calls, [])
    })

    it("reveals and says so when open fails", async () => {
        const made = launcher()
        made.code = 1
        await made.kernel.executeCommand("system.reveal", { target: "/gone" })
        assert.deepEqual(made.calls, [["open", ["/gone"], { bundle: undefined, application: undefined, reveal: true }]])
        assert.deepEqual(made.host.alerts, ["Could not reveal /gone"])
    })

    it("pastes through the clipboard after the launcher has closed", async () => {
        const { kernel, calls, timers } = launcher()
        await kernel.executeCommand("system.paste", { text: "héllo" })
        assert.deepEqual(calls, [["copy", "héllo"]])
        assert.equal(timers[0][0], 0.1)
        timers[0][1]()
        assert.deepEqual(calls[1], ["key", ["cmd"], "v"])
    })

    it("lists the lock and the screenshots in the palette", async () => {
        const { kernel, host, calls, timers } = launcher()
        kernel.enter({ query: ">" })
        await tick()
        assert.deepEqual(host.labels().filter((label) => /System|Screenshot/.test(label)).sort(), [
            "Screenshot: Capture Entire Screen", "Screenshot: Capture Selected Portion", "Screenshot: Copy Entire Screen",
            "Screenshot: Copy Selected Portion", "Screenshot: Show Toolbar", "System: Emoji & Symbols", "System: Lock Screen",
        ])
        await host.pick("Screenshot: Copy Selected Portion")
        assert.equal(host.visible, false)
        timers[0][1]()
        assert.deepEqual(calls, [["key", ["ctrl", "cmd", "shift"], "4"]])
    })

    it("locks the screen", async () => {
        const { kernel, calls } = launcher()
        await kernel.executeCommand("system.lockScreen")
        assert.deepEqual(calls, [["lock"]])
    })
})
