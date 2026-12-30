"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const DEEPLINK = "raycast://extensions/raycast/snippets/search-snippets"
const LABEL = "Raycast: Search Snippets"

// Loads the plugin with the real system plugin on an `open` that only records its targets.
function launcher({ installed = true, code = 0 } = {}) {
    const opened = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("snippets")], {
        services: {
            fs: { exists: (path) => installed && path === "/Applications/Raycast.app" },
            open: async (target) => { opened.push(target); return { code } },
        },
    })
    return Object.assign(made, { opened })
}

async function openPalette({ kernel }) {
    kernel.enter({ query: ">" })
    await tick()
}

describe("snippets", () => {
    it("loads without problems", () => {
        const { kernel, problems } = launcher()
        assert.deepEqual(problems, [])
        assert.equal(kernel.getCommands().some((command) => command.id === "snippets.open"), true)
    })

    it("shows in the palette with its title and icon, and a pick opens Raycast's snippet search", async () => {
        const made = launcher()
        await openPalette(made)
        const row = made.host.view.rows.find((each) => each.label === LABEL)
        assert.deepEqual(row?.icon, { symbol: "text.quote" })
        await made.host.pick(LABEL)
        assert.deepEqual(made.opened, [[DEEPLINK]])
        assert.deepEqual(made.host.alerts, [])
    })

    it("is found from the root by typing", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "" })
        await tick()
        await host.type("snippets")
        assert.equal(host.labels()[0], LABEL)
    })

    it("opens the snippet search when it runs by id", async () => {
        const { kernel, opened } = launcher()
        await kernel.executeCommand("snippets.open")
        assert.deepEqual(opened, [[DEEPLINK]])
    })

    it("is not in the palette without Raycast", async () => {
        const made = launcher({ installed: false })
        await openPalette(made)
        assert.equal(made.host.labels().includes(LABEL), false)
        assert.equal(made.host.labels().includes("System: Lock Screen"), true)
    })

    it("says so when it runs by id without Raycast, and opens nothing", async () => {
        const { kernel, host, opened } = launcher({ installed: false })
        await kernel.executeCommand("snippets.open")
        assert.deepEqual(host.alerts, ["This needs Raycast: brew install --cask raycast"])
        assert.deepEqual(opened, [])
    })

    it("says so when the deeplink does not open", async () => {
        const { kernel, host } = launcher({ code: 1 })
        await kernel.executeCommand("snippets.open")
        assert.deepEqual(host.alerts, ["Could not open Raycast's snippet search"])
    })
})
