"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const LIST = "Remove Paywall\nPhotos From Today’s Date\nStart Speak Screen\n"

function launcher() {
    const made = setup([plugin("workbench"), plugin("shortcuts")])
    made.list = { stdout: LIST }
    made.run = { code: 0 }
    made.host.answers = (command, args) => {
        if (command !== "/usr/bin/shortcuts") return null
        return args[0] === "list" ? made.list : made.run
    }
    made.runs = () => made.host.execs.filter((call) => call.args[0] !== "list").map((call) => [call.command, ...call.args])
    return made
}

// Opens the picker, waits for the list, then escapes until the launcher is closed.
async function openAndClose({ kernel, host }) {
    kernel.enter({ query: "shortcuts " })
    await tick()
    await tick()
    while (kernel.isOpen()) await host.escape()
}

describe("shortcuts", () => {
    it("loads with the workbench without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("reads what shortcuts list prints: names with spaces, no empty lines", () => {
        assert.deepEqual(plugin("shortcuts").parseShortcuts("Remove Paywall\n\n Two  Spaces \nPhotos From Today’s Date\n"),
            ["Remove Paywall", " Two  Spaces ", "Photos From Today’s Date"])
    })

    it("lists the shortcuts behind its prefix", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "shortcuts " })
        await tick()
        await tick()
        assert.deepEqual(host.execs.map((call) => [call.command, ...call.args]), [["/usr/bin/shortcuts", "list"]])
        assert.deepEqual(host.labels().sort(), ["Photos From Today’s Date", "Remove Paywall", "Start Speak Screen"])
        assert.equal(host.view.rows[0].description, "Shortcut")
        assert.deepEqual(host.view.rows[0].icon, { app: "com.apple.shortcuts" })
    })

    it("lists the shortcuts in the root", async () => {
        const { kernel, host } = launcher()
        kernel.enter()
        await tick()
        await tick()
        await host.type("paywall")
        assert.deepEqual(host.labels(), ["Remove Paywall"])
    })

    it("shows the list it has at once on the next open, and a new list replaces it", async () => {
        const made = launcher()
        const { kernel, host } = made
        await openAndClose(made)
        made.list = { stdout: "Remove Paywall\nBrand New\n" }
        kernel.enter({ query: "shortcuts " })
        // Two microtask turns: the launcher is drawn, and the tool, which needs a tick, has not answered.
        await Promise.resolve()
        await Promise.resolve()
        assert.deepEqual(host.labels().sort(), ["Photos From Today’s Date", "Remove Paywall", "Start Speak Screen"])
        await tick()
        await tick()
        assert.deepEqual(host.labels().sort(), ["Brand New", "Remove Paywall"])
    })

    it("runs the picked shortcut with its name as one argument", async () => {
        const { kernel, host, runs } = launcher()
        kernel.enter({ query: "shortcuts " })
        await tick()
        await tick()
        await host.pick("Photos From Today’s Date")
        await tick()
        assert.deepEqual(runs(), [["/usr/bin/shortcuts", "run", "Photos From Today’s Date"]])
        assert.equal(kernel.isOpen(), false)
        assert.deepEqual(host.alerts, [])
    })

    it("asks which shortcut when run from the palette", async () => {
        const { kernel, host, runs } = launcher()
        kernel.enter({ query: ">shortcuts" })
        await tick()
        await host.pick("Shortcuts: Run")
        await tick()
        await tick()
        assert.equal(host.view.placeholder, "Run which shortcut?")
        await host.pick("Start Speak Screen")
        await tick()
        assert.deepEqual(runs(), [["/usr/bin/shortcuts", "run", "Start Speak Screen"]])
    })

    it("runs a shortcut by name, as a keybinding gives it", async () => {
        const { kernel, runs } = launcher()
        await kernel.executeCommand("shortcuts.run", { shortcut: "Remove Paywall" })
        assert.deepEqual(runs(), [["/usr/bin/shortcuts", "run", "Remove Paywall"]])
    })

    it("says which shortcut failed", async () => {
        const made = launcher()
        made.run = { code: 1, stderr: "Error: boom" }
        await made.kernel.executeCommand("shortcuts.run", { shortcut: "Remove Paywall" })
        assert.deepEqual(made.host.alerts, ["Shortcut failed: Remove Paywall"])
        assert.deepEqual(made.host.logs, ["error: shortcuts: run Remove Paywall: Error: boom"])
    })

    it("shows no rows when the list fails, and asks again on the next open", async () => {
        const made = launcher()
        made.list = { code: 1, stdout: "Half a list\n", stderr: "no access" }
        made.kernel.enter({ query: "shortcuts " })
        await tick()
        await tick()
        assert.deepEqual(made.host.logs, ["error: shortcuts: list: no access"])
        assert.ok(made.host.view.rows.every((row) => !row.enabled), made.host.labels().join())
        while (made.kernel.isOpen()) await made.host.escape()
        made.list = { stdout: LIST }
        made.kernel.enter({ query: "shortcuts " })
        await tick()
        await tick()
        assert.equal(made.host.labels().length, 3)
    })

    it("keeps the rows it has when a later list fails", async () => {
        const made = launcher()
        await openAndClose(made)
        made.list = { code: 1, stderr: "no access" }
        await openAndClose(made)
        made.kernel.enter({ query: "shortcuts " })
        await tick()
        await tick()
        assert.equal(made.host.labels().length, 3)
    })
})
