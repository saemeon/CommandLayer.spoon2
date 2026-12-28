"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const OWN = JSON.stringify([
    { nameWithOwner: "me/wiki", description: "Notes" },
    { nameWithOwner: "me/toolkit", description: null },
])
const FOUND = JSON.stringify([
    { fullName: "Me/Wiki", description: "Notes" },
    { fullName: "other/wiki-tools", description: "Tools" },
])

function launcher({ settings, existing = [] } = {}) {
    const calls = []
    const paths = ["/r/repo/.git", "/Users/me/Git", ...existing]
    const others = () => ({
        name: "terminal",
        commands: [{ id: "terminal.run", run: (args) => { calls.push(["terminal.run", args]) } }],
    })
    const editor = () => ({ name: "editor", commands: [{ id: "editor.open", run: (args) => { calls.push(["editor.open", args]) } }] })
    // Two folders to pick from: one is a repository.
    const folders = () => ({
        name: "projects",
        sources: { projects: { mode: "list", kinds: ["project"], pickers: ["root"], rows: () => [
            { kind: "project", id: "/r/repo", label: "repo", path: "/r/repo" },
            { kind: "project", id: "/r/plain", label: "plain", path: "/r/plain" },
        ] } },
    })
    const made = setup([plugin("workbench"), plugin("git"), others, editor, folders], {
        settings,
        services: {
            expand: (path) => path.replace(/^~/, "/Users/me"),
            fs: { exists: (path) => paths.includes(path), isDirectory: (path) => paths.includes(path) },
        },
    })
    made.host.answers = (command, args) => {
        if (command === "gh" && args[1] === "list") return { stdout: OWN }
        if (command === "gh" && args[0] === "search") return { stdout: FOUND }
        if (command === "git" && args.includes("fetch")) return { stdout: "", stderr: "" }
        if (command === "git" && args.includes("stash")) return { stdout: "Saved working directory\n\nand index state WIP on main\n" }
        if (command === "git" && args.includes("-b")) return { code: 128, stderr: "fatal: a branch named 'x' already exists\n" }
        return null
    }
    const repo = { kind: "project", path: "/r/repo" }
    return Object.assign(made, { calls, repo, ran: () => made.host.execs.map((call) => [call.command, ...call.args]) })
}

describe("git", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("reads owner/name from a GitHub URL", () => {
        const { parseRepository } = plugin("git")
        assert.equal(parseRepository("https://github.com/saemeon/wiki.git"), "saemeon/wiki")
        assert.equal(parseRepository("git@github.com:saemeon/my.repo"), "saemeon/my.repo")
        assert.equal(parseRepository("https://gitlab.com/a/b"), null)
    })

    it("offers repository commands on a folder with .git only", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "" })
        await tick()
        await host.type("repo")
        host.highlight("repo")
        kernel.press("cmd+k")
        await tick()
        assert.equal(host.labels().includes("Pull"), true)
        assert.equal(host.labels().includes("Init"), false)
        await host.escape()
        await host.type("plain")
        host.highlight("plain")
        kernel.press("cmd+k")
        await tick()
        assert.equal(host.labels().includes("Pull"), false)
        assert.equal(host.labels().includes("Init"), true)
    })

    it("asks for the repository among repositories only", async () => {
        const { kernel, host, calls } = launcher()
        kernel.executeCommand("git.pull")
        await tick()
        assert.deepEqual(host.labels(), ["repo"])
        await host.pick("repo")
        assert.deepEqual(calls, [["terminal.run", { cmd: ["git", "pull"], target: "/r/repo", title: "Git: Pull" }]])
    })

    it("asks before a push unless git.confirmPush is off", async () => {
        const first = launcher()
        first.kernel.executeCommand("git.push", { repository: first.repo })
        await tick()
        assert.equal(first.host.view.placeholder, "Push repo?")
        await first.host.pick("No")
        assert.deepEqual(first.calls, [])
        const second = launcher({ settings: '{ "git.confirmPush": false }' })
        await second.kernel.executeCommand("git.push", { repository: second.repo })
        assert.deepEqual(second.calls, [["terminal.run", { cmd: ["git", "push"], target: "/r/repo", title: "Git: Push" }]])
    })

    it("syncs with one command line", async () => {
        const { kernel, calls, repo } = launcher()
        await kernel.executeCommand("git.sync", { repository: repo })
        assert.equal(calls[0][1].cmd, "git pull --rebase && git push")
    })

    it("runs a task in the repository and says git's last line", async () => {
        const { kernel, host, repo, ran } = launcher()
        await kernel.executeCommand("git.stashIncludeUntracked", { repository: repo })
        await kernel.executeCommand("git.fetchPrune", { repository: repo })
        assert.deepEqual(ran(), [["git", "-C", "/r/repo", "stash", "--include-untracked"], ["git", "-C", "/r/repo", "fetch", "--prune"]])
        assert.deepEqual(host.alerts, ["Stash (Include Untracked) repo: and index state WIP on main", "Fetch (Prune) repo: done"])
    })

    it("creates a branch from a typed name and says why git refused", async () => {
        const { kernel, host, repo, ran } = launcher()
        kernel.executeCommand("git.branch", { repository: repo })
        await tick()
        await host.type("bad name")
        await host.pick(0)
        assert.match(host.alerts[0], /branch name/)
        assert.deepEqual(ran(), [])
        await host.type("x")
        await host.pick(0)
        await tick()
        assert.deepEqual(ran(), [["git", "-C", "/r/repo", "checkout", "-b", "x"]])
        assert.equal(host.alerts.at(-1), "Create Branch repo: fatal: a branch named 'x' already exists")
    })

    it("initialises a folder that is not a repository", async () => {
        const { kernel, host, ran } = launcher()
        kernel.executeCommand("git.init")
        await tick()
        assert.deepEqual(host.labels(), ["plain"])
        await host.pick("plain")
        await tick()
        assert.deepEqual(ran(), [["git", "-C", "/r/plain", "init"]])
        assert.deepEqual(host.alerts, ["Initialised a repository in plain"])
    })

    it("offers your repositories, then GitHub's, each once", async () => {
        const { kernel, host } = launcher()
        kernel.executeCommand("git.clone")
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["me/wiki", "me/toolkit"])
        await host.type("wiki")
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["wiki", "me/wiki", "other/wiki-tools"])
        assert.equal(host.execs.filter((call) => call.args[1] === "list").length, 1)
    })

    it("clones with gh into a clone root and opens the folder", async () => {
        const { kernel, host, calls, ran } = launcher({ settings: '{ "git.cloneRoots": ["~/Git"] }' })
        kernel.executeCommand("git.clone")
        await tick()
        await tick()
        await host.pick("me/toolkit")
        assert.deepEqual(host.labels(), ["~/Git"])
        await host.pick("~/Git")
        await tick()
        await tick()
        assert.deepEqual(ran().at(-1), ["gh", "repo", "clone", "me/toolkit", "/Users/me/Git/toolkit"])
        assert.deepEqual(host.alerts, ["Cloning toolkit…", "Cloned toolkit"])
        assert.deepEqual(calls, [["editor.open", { target: "/Users/me/Git/toolkit" }]])
    })

    it("clones a URL that is not GitHub's with git, and GitHub's with gh", async () => {
        const { kernel, ran } = launcher()
        await kernel.executeCommand("git.clone", { repository: "https://gitlab.com/a/b.git", into: "~/Git" })
        await kernel.executeCommand("git.clone", { repository: "https://github.com/me/x.git", into: "~/Git" })
        assert.deepEqual(ran(), [["git", "clone", "https://gitlab.com/a/b.git", "/Users/me/Git/b"],
            ["gh", "repo", "clone", "me/x", "/Users/me/Git/x"]])
    })

    it("opens a repository that is already there and clones nothing", async () => {
        const { kernel, host, calls, ran } = launcher({ existing: ["/Users/me/Git/wiki"] })
        await kernel.executeCommand("git.clone", { repository: "git@github.com:me/wiki.git", into: "~/Git/" })
        assert.deepEqual(ran(), [])
        assert.deepEqual(host.alerts, ["wiki is already here"])
        assert.deepEqual(calls, [["editor.open", { target: "/Users/me/Git/wiki" }]])
    })

    it("refuses a typed folder that does not exist", async () => {
        const { kernel, host, ran } = launcher()
        kernel.executeCommand("git.clone", { repository: "me/wiki" })
        await tick()
        await host.type("/nowhere")
        await host.pick(0)
        assert.deepEqual(host.alerts, ["Not a folder"])
        assert.deepEqual(ran(), [])
    })
})
