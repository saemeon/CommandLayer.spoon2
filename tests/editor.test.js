"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, plugin } = require("./fakehost.js")

const CODE = "/opt/homebrew/bin/code"
const ZED = "/opt/homebrew/bin/zed"

function launcher(installed, settings) {
    const opened = []
    const made = setup([plugin("workbench"), plugin("editor")], {
        settings,
        services: {
            expand: (path) => path.replace(/^~/, "/Users/me"),
            fs: { exists: (path) => installed.includes(path) },
            open: async (target) => { opened.push(target); return { code: 0 } },
        },
    })
    return { ...made, opened }
}

describe("editor", () => {
    it("gives Code a line after --goto and a remote after --remote", () => {
        const { editorArgs } = plugin("editor")
        assert.deepEqual(editorArgs({ goto: true }, { target: "/a/b.txt" }), ["/a/b.txt"])
        assert.deepEqual(editorArgs({ goto: true }, { target: "/a/b.txt", line: 12 }), ["--goto", "/a/b.txt:12"])
        assert.deepEqual(editorArgs({ goto: true }, { target: "/srv/app", remote: "ssh-remote+box" }), ["--remote", "ssh-remote+box", "/srv/app"])
    })

    it("gives Zed path:line and no remote", () => {
        const { editorArgs } = plugin("editor")
        assert.deepEqual(editorArgs({}, { target: "/a/b.txt", line: 12 }), ["/a/b.txt:12"])
        assert.equal(editorArgs({}, { target: "/srv/app", remote: "ssh-remote+box" }), null)
    })

    it("opens in the first editor that is installed", async () => {
        const { kernel, host } = launcher([ZED, CODE])
        await kernel.executeCommand("editor.open", { target: "~/notes.md", line: 3 })
        assert.deepEqual(host.execs.map((call) => [call.command, call.args]), [[CODE, ["--goto", "/Users/me/notes.md:3"]]])
    })

    it("opens in the editor the setting names", async () => {
        const { kernel, host } = launcher([ZED, CODE], '{ "editor.application": "zed" }')
        await kernel.executeCommand("editor.open", { target: "/a/b.txt" })
        assert.deepEqual(host.execs.map((call) => [call.command, call.args]), [[ZED, ["/a/b.txt"]]])
    })

    it("opens with the system when no editor is installed", async () => {
        const { kernel, host, opened } = launcher([])
        await kernel.executeCommand("editor.open", { target: "/a/b.txt" })
        assert.deepEqual(host.execs, [])
        assert.deepEqual(opened, ["/a/b.txt"])
    })

    it("says so when no installed editor opens a remote", async () => {
        const { kernel, host, opened } = launcher([ZED])
        await kernel.executeCommand("editor.open", { target: "/srv/app", remote: "ssh-remote+box" })
        assert.deepEqual(opened, [])
        assert.deepEqual(host.execs, [])
        assert.match(host.alerts[0], /remote/)
    })
})
