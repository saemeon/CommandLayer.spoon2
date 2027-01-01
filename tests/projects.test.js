"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

// The shape VS Code 1.10x writes, cut down: File > Open Recent holds folders, then files.
const folder = (path, more = {}) => ({ id: "openRecentFolder", uri: { $mid: 1, path, scheme: "file", ...more }, enabled: true, label: path })
const HEX = "7b22686f73744e616d65223a22626f78222c2275736572223a226d65227d"
const STORAGE = JSON.stringify({
    lastKnownMenubarData: { menus: { File: { items: [
        { id: "workbench.action.files.newUntitledFile", label: "New" },
        { id: "submenuitem.MenubarRecentMenu", label: "Open Recent", submenu: { items: [
            folder("/Users/me/Git/wiki"),
            folder("/srv/app", { scheme: "vscode-remote", authority: `ssh-remote+${HEX}` }),
            folder("/Users/me/Git/gone"),
            { id: "openRecentWorkspace", uri: { path: "/Users/me/work/all.code-workspace", scheme: "file" } },
            folder("/Users/me/Git/wiki/"),
            folder("/srv/app", { scheme: "vscode-remote", authority: "ssh-remote+plain" }),
            folder("/workspaces/x", { scheme: "vscode-remote", authority: "dev-container+abc" }),
            { id: "openRecentFile", uri: { path: "/Users/me/notes.md", scheme: "file" } },
        ] } },
    ] } } },
})

function launcher({ settings, storage = STORAGE, zoxide = "/Users/me/Git/toolkit\n/Users/me/Downloads\n/Users/me/Git/wiki\n" } = {}) {
    const calls = []
    const state = { modified: 1, reads: 0 }
    const existing = ["/Users/me/Git/wiki", "/Users/me/work/all.code-workspace", "/Users/me/Git/toolkit", "/Users/me/Git/toolkit/.git",
        "/Users/me/Git/wiki/.git", "/Users/me/Downloads", "/Users/me/Git/zebra/.git", "/Users/me/Git/alpha/.git", "/Users/me/dotfiles/.git"]
    const editor = () => ({ name: "editor", commands: [{ id: "editor.open", run: (args) => { calls.push(["editor.open", args]) } }] })
    const other = () => ({ name: "other", commands: [{ id: "other.open", run: (args) => { calls.push(["other.open", args]) } }] })
    const made = setup([plugin("workbench"), plugin("projects"), editor, other], {
        settings,
        services: {
            home: "/Users/me",
            expand: (path) => path.replace("~", "/Users/me"),
            fs: {
                read: () => { state.reads++; return storage },
                modified: () => state.modified,
                exists: (path) => existing.includes(path),
                list: (path) => path === "/Users/me/Git" ? ["zebra", "wiki", "notes", "toolkit", "alpha"] : [],
            },
        },
    })
    made.host.answers = (command) => command === "zoxide" ? { stdout: zoxide } : null
    return Object.assign(made, { calls, state })
}

describe("projects", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("reads a host written as hex JSON", () => {
        const { remoteHost } = plugin("projects")
        assert.equal(remoteHost(HEX), "me@box")
        assert.equal(remoteHost("box"), "box")
        assert.equal(remoteHost("cafe"), "cafe")
    })

    it("reads folders and workspaces of Open Recent in order, each once", () => {
        assert.deepEqual(plugin("projects").parseRecent(STORAGE), [
            { path: "/Users/me/Git/wiki", name: "wiki" },
            { path: "/srv/app", name: "app", host: "me@box", authority: `ssh-remote+${HEX}` },
            { path: "/Users/me/Git/gone", name: "gone" },
            { path: "/Users/me/work/all.code-workspace", name: "all" },
            { path: "/srv/app", name: "app", host: "plain", authority: "ssh-remote+plain" },
        ])
        assert.deepEqual(plugin("projects").parseRecent("not json"), [])
        assert.deepEqual(plugin("projects").parseRecent(null), [])
    })

    it("lists a folder once when tools save its path with other capitals", async () => {
        const { kernel, host } = launcher({ settings: JSON.stringify({ "projects.onlyGitRepos": false, "projects.remoteProjects": false }), zoxide: "/Users/me/git/Wiki\n/Users/me/Downloads\n" })
        kernel.enter({ query: "projects " })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["wiki", "all", "Downloads"])
    })

    it("adds the repositories in the named folders at the end, each once, and a named repository", async () => {
        const { kernel, host, problems } = launcher({ settings: JSON.stringify({ "projects.folders": ["~/Git/", "~/dotfiles", "~/missing"], "projects.remoteProjects": false }) })
        kernel.enter({ query: "projects " })
        await tick()
        await tick()
        assert.deepEqual([host.labels(), problems], [["wiki", "all", "toolkit", "alpha", "zebra", "dotfiles"], []])
    })

    it("lists the editor's folders, then zoxide's git folders, without the missing", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "projects " })
        await tick()
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [
            ["wiki", "Project · ~/Git/wiki"],
            ["app", "Project on me@box · /srv/app"],
            ["all", "Project · ~/work/all.code-workspace"],
            ["app", "Project on plain · /srv/app"],
            ["toolkit", "Project · ~/Git/toolkit"],
        ])
        assert.deepEqual(host.execs.map((call) => [call.command, call.args])[0], ["zoxide", ["query", "--list"]])
    })

    it("lists projects in the root picker", async () => {
        const { kernel, host } = launcher()
        kernel.enter()
        await tick()
        await host.type("toolk")
        assert.deepEqual(host.labels(), ["toolkit"])
    })

    it("follows the settings for remote folders, git folders and the editor's list", async () => {
        const { kernel, host } = launcher({ settings: '{ "projects.remoteProjects": false, "projects.onlyGitRepos": false }' })
        kernel.enter({ query: "projects " })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["wiki", "all", "toolkit", "Downloads"])
        const second = launcher({ settings: '{ "projects.useEditorRecents": false }' })
        second.kernel.enter({ query: "projects " })
        await tick()
        await tick()
        assert.deepEqual(second.host.labels(), ["toolkit", "wiki"])
    })

    it("opens a local project with the command of projects.opensWith", async () => {
        const first = launcher()
        first.kernel.enter({ query: "projects " })
        await tick()
        await first.host.pick("wiki")
        assert.deepEqual(first.calls, [["editor.open", { target: "/Users/me/Git/wiki" }]])
        const second = launcher({ settings: '{ "projects.opensWith": "other.open" }' })
        second.kernel.enter({ query: "projects " })
        await tick()
        await second.host.pick("wiki")
        assert.deepEqual(second.calls, [["other.open", { target: "/Users/me/Git/wiki" }]])
    })

    it("opens a remote project in a remote window whatever opensWith says", async () => {
        const { kernel, host, calls } = launcher({ settings: '{ "projects.opensWith": "other.open" }' })
        kernel.enter({ query: "projects " })
        await tick()
        await host.pick(1)
        assert.deepEqual(calls, [["editor.open", { target: "/srv/app", remote: `ssh-remote+${HEX}` }]])
    })

    it("reads the editor's file again only when it was written", async () => {
        const { kernel, host, state } = launcher()
        const openAndClose = async () => {
            kernel.enter({ query: "projects " })
            await tick()
            await tick()
            await host.escape()
        }
        await openAndClose()
        await openAndClose()
        assert.equal(state.reads, 1)
        state.modified = 2
        await openAndClose()
        assert.equal(state.reads, 2)
    })
})
