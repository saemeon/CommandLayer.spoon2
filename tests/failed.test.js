"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const { firstLine, lastLine, reasonOf } = require("../CommandLayer.spoon2/lib/failed.js")

const wait = async () => { for (let i = 0; i < 12; i++) await tick() }

/** A launcher whose programs all fail, but for what `answers` gives. */
function launcher(names, answers = () => undefined) {
    const made = setup([plugin("workbench"), ...names.map(plugin)], { services: {
        home: "/me", expand: (path) => path.replace(/^~/, "/me"), fs: { exists: () => true, isDirectory: () => true, list: () => [] }, applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) },
    } })
    made.host.answers = (command, args) => answers(command, args) ?? { code: 1, stderr: "first\nit broke\n\n" }
    const shown = () => made.host.view.rows.filter((row) => !row.typed).map(({ label, description, enabled }) => [label, description, enabled])
    const open = async (picker, query = "") => { made.kernel.enter({ picker }); await wait(); if (query) { await made.host.type(query); await wait() } return shown() }
    return Object.assign(made, { shown, open })
}

describe("a program that fails", () => {
    it("gives its last line, shortened, or its code", () => {
        assert.equal(reasonOf({ code: 1, stdout: "half\n", stderr: "a\n  b  \n\n" }), "b")
        assert.equal(reasonOf({ code: 1, stdout: "said here\n", stderr: "" }), "said here")
        assert.equal(reasonOf({ code: 3 }), "It ended with 3")
        assert.equal(reasonOf({ code: 1, stderr: "x".repeat(500) }), `${"x".repeat(120)}…`)
    })

    it("has a first and a last line, without the empty ones", () => {
        assert.deepEqual([firstLine("\n a \nb\n\n"), lastLine("\n a \nb\n\n")], ["a", "b"])
        assert.deepEqual([firstLine(" \n"), lastLine("")], ["", ""])
    })

    it("is said in the list of Claude's sessions, also when it prints something else", async () => {
        assert.deepEqual(await launcher(["claude"]).open("claude.sessions"), [["The sessions could not be read", "it broke", false]])
        const old = launcher(["claude"], (command) => command === "claude" ? { stdout: "Usage: claude\n" } : {})
        assert.deepEqual(await old.open("claude.sessions"), [["The sessions could not be read", "Usage: claude", false]])
        const none = launcher(["claude"], (command) => command === "claude" ? { stdout: "[]" } : {})
        assert.deepEqual((await none.open("claude.sessions"))[0][0], "No session is running")
    })

    it("is said in the lists of files, folders and screenshots", async () => {
        assert.deepEqual(await launcher(["files"]).open("files", "report"), [["The files could not be searched", "it broke", false]])
        assert.deepEqual(await launcher(["files"]).open("files.folders", "report"), [["The folders could not be searched", "it broke", false]])
        const made = launcher(["screenshots"])
        assert.deepEqual(await made.open("screenshots"), [["The screenshots could not be searched", "it broke", false]])
        await made.kernel.executeCommand("screenshots.pasteLatest")
        assert.deepEqual(made.host.alerts, ["The screenshots could not be searched\nit broke"])
    })

    it("is said where git asks for a branch, a stash or a repository", async () => {
        const repository = { kind: "project", path: "/r" }
        for (const [id, args, label] of [["git.checkout", { repository }, "The branches could not be read"], ["git.stashPop", { repository }, "The stashes could not be read"], ["git.clone", {}, "The repositories of GitHub could not be read"]]) {
            const made = launcher(["git"])
            made.kernel.executeCommand(id, args)
            await wait()
            assert.deepEqual(made.shown(), [[label, "it broke", false]])
        }
    })

    it("leaves your own repositories when only the search of GitHub fails", async () => {
        const made = launcher(["git"], (command, args) => args[1] === "list" ? { stdout: '[{"nameWithOwner":"me/wiki"}]' } : undefined)
        made.kernel.executeCommand("git.clone", {})
        await wait()
        await made.host.type("wiki")
        await wait()
        assert.deepEqual(made.shown().map(([label]) => label), ["wiki", "me/wiki", "The repositories of GitHub could not be read"])
    })
})
