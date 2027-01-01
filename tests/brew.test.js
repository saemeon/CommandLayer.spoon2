"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

function launcher() {
    const calls = []
    const terminal = () => ({
        name: "terminal",
        commands: [{ id: "terminal.run", run: (args) => { calls.push(args) } }],
    })
    return { ...setup([plugin("workbench"), plugin("brew"), terminal]), calls }
}

async function typed(made, text) {
    made.kernel.enter()
    await tick()
    await made.host.type(text)
}

describe("brew", () => {
    it("loads without a problem, each command with an SF Symbol", () => {
        const { kernel, problems } = launcher()
        assert.deepEqual(problems, [])
        const commands = kernel.getCommands().filter((command) => command.id.startsWith("brew."))
        assert.deepEqual(commands.map((command) => command.id).sort(), [
            "brew.cleanup", "brew.doctor", "brew.info", "brew.install",
            "brew.outdated", "brew.search", "brew.update", "brew.upgrade",
        ])
        for (const command of commands) assert.equal(typeof command.icon?.symbol, "string", command.id)
    })

    for (const [id, args, expected] of [
        ["brew.install", { query: "wget" }, { cmd: ["brew", "install", "wget"], title: "Brew: Install" }],
        ["brew.search", { query: "wget" }, { cmd: ["brew", "search", "wget"], title: "Brew: Search" }],
        ["brew.info", { query: "wget" }, { cmd: ["brew", "info", "wget"], title: "Brew: Info" }],
        ["brew.update", undefined, { cmd: ["brew", "update"], title: "Brew: Update" }],
        ["brew.upgrade", undefined, { cmd: ["brew", "upgrade"], title: "Brew: Upgrade" }],
        ["brew.outdated", undefined, { cmd: ["brew", "outdated"], title: "Brew: Outdated" }],
        ["brew.cleanup", undefined, { cmd: ["brew", "cleanup"], title: "Brew: Cleanup" }],
        ["brew.doctor", undefined, { cmd: ["brew", "doctor"], title: "Brew: Doctor" }],
    ]) {
        it(`runs ${id} in the terminal`, async () => {
            const { kernel, calls } = launcher()
            await kernel.executeCommand(id, args)
            assert.deepEqual(calls, [expected])
        })
    }

    for (const [text, label, cmd] of [
        ["brew install wget", "Brew: Install wget", ["brew", "install", "wget"]],
        ["brew search wget", "Brew: Search for wget", ["brew", "search", "wget"]],
        ["brew info wget", "Brew: Info on wget", ["brew", "info", "wget"]],
    ]) {
        it(`offers one command alone for "${text}"`, async () => {
            const made = launcher()
            await typed(made, text)
            assert.deepEqual(made.host.labels(), [label])
            await made.host.pick(label)
            assert.deepEqual(made.calls.map((call) => call.cmd), [cmd])
        })
    }

    it("keeps spaces and shell characters in one argument", async () => {
        const made = launcher()
        await typed(made, "brew install a b; echo $HOME 'c' && \"d\"")
        await made.host.pick(0)
        assert.deepEqual(made.calls.map((call) => call.cmd), [["brew", "install", "a b; echo $HOME 'c' && \"d\""]])
    })

    for (const [id, placeholder, verb] of [
        ["brew.install", "Formula or cask to install", "install"],
        ["brew.search", "Search Homebrew for", "search"],
        ["brew.info", "Formula or cask", "info"],
    ]) {
        it(`asks for the text when ${id} runs by id`, async () => {
            const made = launcher()
            const done = made.kernel.executeCommand(id)
            await tick()
            assert.equal(made.host.visible, true)
            assert.equal(made.host.view.placeholder, placeholder)
            assert.deepEqual(made.calls, [])
            await made.host.type("wget")
            await made.host.pick("wget")
            await done
            assert.deepEqual(made.calls.map((call) => call.cmd), [["brew", verb, "wget"]])
        })
    }
})
