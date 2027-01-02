"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

// Loads the plugin with a terminal that records its calls and one row of each of four kinds.
function launcher() {
    const calls = []
    const terminal = () => ({ name: "terminal", commands: [{ id: "terminal.run", run: (args) => { calls.push(args) } }] })
    const places = () => ({
        name: "places", kinds: { project: "folder" },
        sources: { places: { mode: "list", kinds: ["folder", "project", "file", "remoteProject"], pickers: ["root"], rows: () => [
            { kind: "folder", id: "/r/docs", label: "docs", path: "/r/docs" },
            { kind: "project", id: "/r/repo", label: "repo", path: "/r/repo" },
            { kind: "file", id: "/r/notes.md", label: "notes", path: "/r/notes.md" },
            { kind: "remoteProject", id: "host/srv/app", label: "server", path: "/srv/app" },
        ] } },
    })
    return Object.assign(setup([plugin("workbench"), plugin("lazygit"), terminal, places]), { calls })
}

async function showActions({ kernel, host }, label) {
    kernel.enter({ query: "" })
    await tick()
    await host.type(label)
    host.highlight(label)
    kernel.press("cmd+k")
    await tick()
}

const runIn = (path) => ({ cmd: ["lazygit"], target: path, title: "Open in lazygit", keepOpen: false })

describe("lazygit", () => {
    it("loads without problems", () => {
        const { kernel, problems } = launcher()
        assert.deepEqual(problems, [])
        assert.equal(kernel.getCommands().some((command) => command.id === "lazygit.open"), true)
    })

    for (const [kind, label, path] of [["folder", "docs", "/r/docs"], ["project", "repo", "/r/repo"]]) {
        it(`is offered on a ${kind} and runs lazygit there, in a window that closes with it`, async () => {
            const made = launcher()
            await showActions(made, label)
            assert.deepEqual(made.host.labels(), ["Open in lazygit"])
            await made.host.pick("Open in lazygit")
            assert.deepEqual(made.calls, [runIn(path)])
        })
    }

    for (const [kind, label] of [["file", "notes"], ["project on another host", "server"]]) {
        it(`is not offered on a ${kind}`, async () => {
            const made = launcher()
            await showActions(made, label)
            assert.equal(made.host.labels().includes("Open in lazygit"), false)
        })
    }

    it("asks for a folder or project when it runs by id with no item", async () => {
        const { kernel, host, calls } = launcher()
        kernel.executeCommand("lazygit.open")
        await tick()
        assert.equal(host.view.placeholder, "Which folder")
        assert.deepEqual(host.labels(), ["docs", "repo"])
        assert.deepEqual(calls, [])
        await host.pick("docs")
        assert.deepEqual(calls, [runIn("/r/docs")])
    })

    it("says so when the given item has no folder, and opens nothing", async () => {
        const { kernel, host, calls } = launcher()
        await kernel.executeCommand("lazygit.open", { folder: { kind: "folder" } })
        assert.deepEqual(host.alerts, ["No folder for lazygit"])
        assert.deepEqual(calls, [])
    })
})
