"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const LABEL = "Maccy: Clipboard History"
const OPEN = ["/usr/bin/open", ["-g", "/Applications/Maccy.app"]]

// Loads the plugin on a host whose timers wait for `later`, with Maccy there or not.
function launcher({ installed = true, running = true, code = 0 } = {}) {
    const timers = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("maccy")], {
        services: {
            fs: { exists: (path) => installed && path === "/Applications/Maccy.app" },
            after: (seconds, fn) => { timers.push({ seconds, fn }) },
        },
    })
    made.host.answers = (command) => ({ code: command === "/usr/bin/pgrep" ? (running ? 0 : 1) : code })
    const later = async () => { for (const { fn } of timers.splice(0)) await fn() }
    const opened = () => made.host.execs.filter((each) => each.command === "/usr/bin/open").map((each) => [each.command, each.args])
    return Object.assign(made, { timers, later, opened })
}

async function openPalette({ kernel }) {
    kernel.enter({ query: ">" })
    await tick()
}

describe("maccy", () => {
    it("shows in the palette with its title and icon, and a pick opens Maccy's window in the background", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await openPalette(made)
        assert.deepEqual(made.host.view.rows.find((row) => row.label === LABEL)?.icon, { symbol: "doc.on.clipboard" })
        await made.host.pick(LABEL)
        await made.later()
        assert.deepEqual(made.opened(), [OPEN])
        assert.deepEqual(made.host.alerts, [])
    })

    it("waits until the launcher has closed", async () => {
        const made = launcher()
        await openPalette(made)
        await made.host.pick(LABEL)
        assert.equal(made.host.visible, false)
        assert.deepEqual(made.timers.map((timer) => timer.seconds), [0.1])
        // The palette reads which switches of macOS are on.
        assert.deepEqual(made.host.execs.filter(({ command, args }) => command !== "/usr/bin/defaults" || args[0] !== "read"), [])
    })

    it("is found from the root by typing", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "" })
        await tick()
        await host.type("clipboard")
        assert.equal(host.labels()[0], LABEL)
    })

    it("is not in the palette without Maccy", async () => {
        const made = launcher({ installed: false })
        await openPalette(made)
        assert.equal(made.host.labels().includes(LABEL), false)
        assert.equal(made.host.labels().includes("System: Lock Screen"), true)
    })

    it("says so when it runs by id without Maccy, and opens nothing", async () => {
        const made = launcher({ installed: false })
        await made.kernel.executeCommand("maccy.open")
        await made.later()
        assert.deepEqual(made.host.alerts, ["This needs Maccy: brew install --cask maccy"])
        assert.deepEqual(made.opened(), [])
    })

    it("starts Maccy when it does not run, and says that its window needs a second run", async () => {
        const made = launcher({ running: false })
        await made.kernel.executeCommand("maccy.open")
        await made.later()
        assert.deepEqual(made.opened(), [OPEN])
        assert.deepEqual(made.host.alerts, ["Maccy was not running and starts now; run Clipboard History again"])
    })

    it("says so when Maccy does not open", async () => {
        const made = launcher({ code: 1 })
        await made.kernel.executeCommand("maccy.open")
        await made.later()
        assert.deepEqual(made.host.alerts, ["Could not open Maccy"])
    })
})
