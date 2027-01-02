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

const BRANCHES = [
    "refs/heads/main\t*\t2 days ago\tFix the parser",
    "refs/heads/feature\t \t3 weeks ago\tStart",
    "refs/remotes/origin/HEAD\t \t2 days ago\tFix the parser",
    "refs/remotes/origin/main\t \t2 days ago\tFix the parser",
    "refs/remotes/origin/review\t \t5 days ago\tAsk",
    "",
].join("\n")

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
        name: "projects", kinds: { project: "folder" },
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
        if (command === "git" && args.includes("--all") && args.includes("branch")) return { stdout: args[1] === "/r/repo" ? BRANCHES : "" }
        if (command === "git" && args.includes("list")) return { stdout: "stash@{0}\tWIP on main: 1a2b3c4 Fix\nstash@{1}\tOn feature: half done\n" }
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
        const { kernel, calls, repo } = launcher({ settings: '{ "git.confirmPush": false }' })
        await kernel.executeCommand("git.sync", { repository: repo })
        assert.equal(calls[0][1].cmd, "git pull --rebase && git push")
    })

    it("asks before each command that pushes", async () => {
        for (const id of ["git.push", "git.sync", "git.publish"]) {
            const { kernel, host, calls, repo } = launcher()
            kernel.executeCommand(id, { repository: repo })
            await tick()
            assert.deepEqual([host.visible, calls], [true, []], id)
            await host.pick("Yes")
            await tick()
            assert.equal(calls.length, 1, id)
        }
    })

    it("merges a branch that is only on the remote by its name there", async () => {
        const { kernel, host, repo, ran } = launcher()
        kernel.executeCommand("git.merge", { repository: repo })
        await tick()
        await host.pick("review")
        await tick()
        assert.deepEqual(ran().at(-1), ["git", "-C", "/r/repo", "merge", "origin/review"])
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

    it("takes no option for a repository", async () => {
        const { kernel, host, ran } = launcher()
        await kernel.executeCommand("git.clone", { repository: "--upload-pack=touch x://", into: "~/Git" })
        assert.deepEqual([ran(), host.alerts], [[], ["A repository does not begin with -"]])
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

    it("reads branches, a remote one only when no local branch has its name", () => {
        const { parseBranches, parseStashes } = plugin("git")
        assert.deepEqual(parseBranches(BRANCHES), [
            { name: "main", full: "main", remote: false, current: true, description: "current · 2 days ago · Fix the parser" },
            { name: "feature", full: "feature", remote: false, current: false, description: "3 weeks ago · Start" },
            { name: "review", full: "origin/review", remote: true, current: false, description: "origin · 5 days ago · Ask" },
        ])
        assert.deepEqual(parseStashes("stash@{0}\tWIP on main\nnoise\n"), [{ ref: "stash@{0}", description: "WIP on main" }])
    })

    it("asks for a branch of the repository picked before, and switches to it", async () => {
        const { kernel, host, ran } = launcher()
        kernel.executeCommand("git.checkout")
        await tick()
        await host.pick("repo")
        await tick()
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [
            ["main", "current · 2 days ago · Fix the parser"], ["feature", "3 weeks ago · Start"], ["review", "origin · 5 days ago · Ask"],
        ])
        assert.deepEqual(ran()[0].slice(0, 5), ["git", "-C", "/r/repo", "branch", "--all"])
        await host.pick("review")
        await tick()
        assert.deepEqual(ran().at(-1), ["git", "-C", "/r/repo", "switch", "review"])
    })

    it("merges and rebases a picked branch", async () => {
        const { kernel, host, repo, ran } = launcher()
        for (const [id, word] of [["git.merge", "merge"], ["git.rebase", "rebase"]]) {
            kernel.executeCommand(id, { repository: repo })
            await tick()
            await tick()
            await host.pick("feature")
            await tick()
            assert.deepEqual(ran().at(-1), ["git", "-C", "/r/repo", word, "feature"])
        }
    })

    it("deletes a local branch that is not the current one, after a yes", async () => {
        const { kernel, host, repo, ran } = launcher()
        kernel.executeCommand("git.deleteBranch", { repository: repo })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["feature"])
        await host.pick("feature")
        assert.equal(host.view.placeholder, "Delete the branch feature?")
        await host.pick("No")
        assert.equal(ran().some((call) => call.includes("--delete")), false)
        await tick()
        await host.pick("feature")
        await host.pick("Yes")
        await tick()
        assert.deepEqual(ran().at(-1), ["git", "-C", "/r/repo", "branch", "--delete", "feature"])
    })

    it("pops, applies and drops a picked stash, and asks before a drop unless told not to", async () => {
        const { kernel, host, repo, ran } = launcher({ settings: '{ "git.confirmDestructive": false }' })
        for (const [id, word] of [["git.stashPop", "pop"], ["git.stashApply", "apply"], ["git.stashDrop", "drop"]]) {
            kernel.executeCommand(id, { repository: repo })
            await tick()
            await tick()
            assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [["WIP on main: 1a2b3c4 Fix", "stash@{0}"], ["On feature: half done", "stash@{1}"]])
            await host.pick("On feature: half done")
            await tick()
            assert.deepEqual(ran().at(-1), ["git", "-C", "/r/repo", "stash", word, "stash@{1}"])
        }
        const asking = launcher()
        asking.kernel.executeCommand("git.stashDrop", { repository: asking.repo })
        await tick()
        await tick()
        await asking.host.pick(0)
        assert.equal(asking.host.view.placeholder, "Drop stash@{0}?")
    })

    it("says so when a repository has no branches to offer", async () => {
        const { kernel, host } = launcher()
        kernel.executeCommand("git.merge", { repository: { kind: "project", path: "/r/other" } })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["No branches"])
    })
})
