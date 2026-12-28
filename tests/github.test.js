"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const ISSUES = JSON.stringify([
    { number: 12, title: "Rows jump", url: "https://github.com/me/wiki/issues/12", author: { login: "ann" }, updatedAt: "2026-12-01T10:00:00Z" },
    { number: 7, title: "No author", url: "https://github.com/me/wiki/issues/7", author: null, updatedAt: "2026-11-02T10:00:00Z" },
    { number: 3, title: "No address" },
])
const PULLS = JSON.stringify([{ number: 20, title: "Fix rows", url: "https://github.com/me/wiki/pull/20", author: { login: "bob" }, updatedAt: "2026-12-03T10:00:00Z" }])

function launcher(settings) {
    const opened = []
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: (args) => { opened.push(args.target) } }] })
    // The git plugin's source of repositories, as far as this plugin uses it.
    const git = () => ({
        name: "git",
        sources: { "git.repositories": { mode: "search", rows: () => [{ label: "me/wiki", value: "me/wiki" }, { label: "me/empty", value: "me/empty" }] } },
    })
    const made = setup([plugin("workbench"), plugin("github"), system, git], { settings })
    made.host.answers = (command, args) => {
        if (command !== "gh") return null
        if (args[3] === "me/broken") return { code: 1, stdout: ISSUES, stderr: "not found" }
        if (args[3] === "me/empty") return { stdout: "[]" }
        return { stdout: args[0] === "pr" ? PULLS : ISSUES }
    }
    return Object.assign(made, { opened, ran: () => made.host.execs.map((call) => [call.command, ...call.args]) })
}

describe("github", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("reads issues, and leaves out one with no address", () => {
        const { parseIssues } = plugin("github")
        assert.deepEqual(parseIssues(ISSUES).map((row) => [row.label, row.description, row.value]), [
            ["#12 Rows jump", "ann · 2026-12-01", "https://github.com/me/wiki/issues/12"],
            ["#7 No author", "2026-11-02", "https://github.com/me/wiki/issues/7"],
        ])
        assert.deepEqual(parseIssues("not json"), [])
        assert.deepEqual(parseIssues("{}"), [])
    })

    it("asks for a repository, then for one of its issues, and opens it", async () => {
        const { kernel, host, opened, ran } = launcher('{ "github.limit": 5 }')
        kernel.executeCommand("github.openIssue")
        await tick()
        await host.pick("me/wiki")
        assert.deepEqual(host.labels(), ["Searching…"])
        await tick()
        assert.deepEqual(host.labels(), ["#12 Rows jump", "#7 No author"])
        assert.deepEqual(ran(), [["gh", "issue", "list", "--repo", "me/wiki", "--state", "open", "--limit", "5", "--json", "number,title,url,author,updatedAt"]])
        await host.pick("#7 No author")
        await tick()
        assert.deepEqual(opened, ["https://github.com/me/wiki/issues/7"])
    })

    it("lists the pull requests of a typed repository", async () => {
        const { kernel, host, opened, ran } = launcher()
        kernel.executeCommand("github.openPullRequest")
        await tick()
        await host.type("me/other")
        await host.pick(0)
        await tick()
        assert.deepEqual(ran()[0].slice(0, 5), ["gh", "pr", "list", "--repo", "me/other"])
        await host.pick("#20 Fix rows")
        await tick()
        assert.deepEqual(opened, ["https://github.com/me/wiki/pull/20"])
    })

    it("goes back to the repository and lists the issues of the next one picked", async () => {
        const { kernel, host } = launcher()
        kernel.executeCommand("github.openIssue")
        await tick()
        await host.pick("me/wiki")
        await tick()
        await host.escape()
        await host.pick("me/empty")
        await tick()
        assert.deepEqual(host.labels(), ["No open issues"])
    })

    it("says so when gh fails, and logs why", async () => {
        const { kernel, host } = launcher()
        kernel.executeCommand("github.openIssue", { repository: "me/broken" })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["No open issues"])
        assert.match(host.logs.join("\n"), /gh issue list me\/broken: not found/)
    })
})
