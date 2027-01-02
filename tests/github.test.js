"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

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

const REPOSITORIES = JSON.stringify([
    { nameWithOwner: "me/wiki", description: "Notes", url: "https://github.com/me/wiki" },
    { nameWithOwner: "me/plain", description: null, url: "https://github.com/me/plain" },
    { nameWithOwner: "me/no-address" },
])
const MY_PULLS = JSON.stringify([
    { number: 20, title: "Fix rows", url: "https://github.com/me/wiki/pull/20", repository: { name: "wiki", nameWithOwner: "me/wiki" }, updatedAt: "2026-12-03T10:00:00Z" },
    { number: 4, title: "Add docs", url: "https://github.com/team/site/pull/4", repository: { name: "site", nameWithOwner: "team/site" }, updatedAt: "2026-12-01T10:00:00Z" },
])
const MY_ISSUES = JSON.stringify([{ number: 9, title: "Slow start", url: "https://github.com/team/site/issues/9", repository: { name: "site", nameWithOwner: "team/site" }, updatedAt: "2026-12-02T10:00:00Z" }])

const MISSING = { code: 127, stderr: "env: gh: No such file or directory" }
// The code alone tells: gh's text can change.
const SIGNED_OUT = { code: 4, stderr: "" }

// `answer.now`, when set, is what gh answers; `cloned` holds what git.clone was given.
function mine(settings) {
    const opened = []
    const cloned = []
    const answer = { now: null }
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: (args) => { opened.push(args.target) } }] })
    const git = () => ({ name: "git", commands: [{ id: "git.clone", title: "Clone…", run: (args) => { cloned.push(args) } }] })
    // Rows of other plugins: a tab and bookmarks.
    const pages = () => ({
        name: "pages", kinds: { tab: "url" },
        commands: [{ id: "pages.copy", title: "Copy", args: { page: { kind: ["url", "tab", "note"] } }, run: () => {} }],
        sources: {
            pages: {
                mode: "list", pickers: ["root"], rows: () => [
                    { kind: "url", id: "1", label: "Bookmark", url: "https://github.com/team/site" },
                    { kind: "tab", id: "2", label: "Tab", url: "https://github.com/team/site.git" },
                    { kind: "url", id: "3", label: "Elsewhere", url: "https://example.com/team/site" },
                    { kind: "note", id: "4", label: "Note" },
                ],
            },
        },
    })
    const made = setup([plugin("workbench"), plugin("github"), system, git, pages], { settings })
    made.host.answers = (command, args) => answer.now ?? { stdout: args[0] === "repo" ? REPOSITORIES : args[1] === "prs" ? MY_PULLS : MY_ISSUES }
    const show = async (query) => { made.kernel.enter({ query }); await tick(); await tick() }
    const reopen = async (query) => { made.kernel.hide(); await tick(); made.kernel.enter({ query }) }
    const actions = async (label) => { made.host.highlight(label); made.kernel.press("cmd+k"); await tick() }
    return Object.assign(made, { opened, cloned, answer, show, reopen, actions, ran: () => made.host.execs.map((call) => [call.command, ...call.args]) })
}

describe("your lists on GitHub", () => {
    it("lists your repositories behind repos, and opens one", async () => {
        const { host, problems, show, opened, ran } = mine('{ "github.limit": 5 }')
        assert.deepEqual(problems, [])
        await show("repos ")
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [["me/wiki", "Notes"], ["me/plain", ""]])
        assert.deepEqual(ran(), [["gh", "repo", "list", "--json", "nameWithOwner,description,url", "--limit", "5"]])
        await host.pick("me/plain")
        assert.deepEqual(opened, ["https://github.com/me/plain"])
    })

    it("lists your open pull requests behind prs, found by their repository too, and opens one", async () => {
        const { host, show, opened, ran } = mine()
        await show("prs ")
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [
            ["#20 Fix rows", "me/wiki · 2026-12-03"], ["#4 Add docs", "team/site · 2026-12-01"],
        ])
        assert.deepEqual(ran(), [["gh", "search", "prs", "--author", "@me", "--state", "open", "--sort", "updated",
            "--json", "number,title,url,repository,updatedAt", "--limit", "50"]])
        await host.type("prs team/site")
        assert.deepEqual(host.labels(), ["#4 Add docs"])
        await host.pick(0)
        assert.deepEqual(opened, ["https://github.com/team/site/pull/4"])
    })

    it("lists the open issues assigned to you behind issues, and opens one", async () => {
        const { host, show, opened, ran } = mine()
        await show("issues ")
        assert.deepEqual(host.view.rows.map((row) => [row.label, row.description]), [["#9 Slow start", "team/site · 2026-12-02"]])
        assert.deepEqual(ran()[0].slice(0, 7), ["gh", "search", "issues", "--assignee", "@me", "--state", "open"])
        await host.pick("#9 Slow start")
        assert.deepEqual(opened, ["https://github.com/team/site/issues/9"])
    })

    it("asks gh for nothing until a prefix is typed", async () => {
        const { host, show, ran } = mine()
        await show("")
        assert.ok(host.labels().includes("Bookmark"))
        assert.deepEqual(ran(), [])
    })

    it("shows the kept list at once, reads it again behind the open, and draws what changed", async () => {
        const { host, show, reopen, answer, ran } = mine()
        await show("repos ")
        host.time += 60_000
        answer.now = { stdout: JSON.stringify([{ nameWithOwner: "me/new", description: "", url: "https://github.com/me/new" }]) }
        await reopen("repos ")
        assert.deepEqual(host.labels(), ["me/wiki", "me/plain"])
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["me/new"])
        // The redraw did not ask again.
        await tick()
        assert.equal(ran().length, 2)
    })

    it("does not read a list again that was read a moment ago", async () => {
        const { host, show, reopen, ran } = mine()
        await show("repos ")
        host.time += 5_000
        await reopen("repos ")
        await tick()
        assert.deepEqual(host.labels(), ["me/wiki", "me/plain"])
        assert.equal(ran().length, 1)
    })

    it("says in a row that gh is not installed or not signed in, and lists once it is", async () => {
        const { host, show, reopen, answer } = mine()
        answer.now = MISSING
        await show("repos ")
        assert.deepEqual(host.labels(), ["gh is not installed"])
        assert.equal(host.view.rows[0].enabled, false)
        assert.match(host.view.rows[0].description, /brew install gh/)
        for (const signedOut of [SIGNED_OUT, { code: 1, stderr: "HTTP 401: Bad credentials" }, { code: 1, stderr: "non-200 OK status code: 401 Unauthorized body: {}" }]) {
            answer.now = signedOut
            await reopen("repos ")
            await tick()
            await tick()
            assert.deepEqual(host.labels(), ["gh is not signed in"])
            assert.match(host.view.rows[0].description, /gh auth login/)
        }
        answer.now = null
        await reopen("repos ")
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["me/wiki", "me/plain"])
    })

    it("keeps the list when a later read fails, says why under it, and stops asking", async () => {
        const { host, show, reopen, answer, ran } = mine()
        await show("prs ")
        host.time += 60_000
        answer.now = { code: 1, stderr: "error connecting to api.github.com\ncheck your internet connection" }
        await reopen("prs ")
        for (let i = 0; i < 8; i++) await tick()
        assert.deepEqual(host.labels(), ["#20 Fix rows", "#4 Add docs", "GitHub could not be read"])
        assert.equal(host.view.rows[2].description, "error connecting to api.github.com")
        assert.match(host.logs.join("\n"), /gh search prs: error connecting/)
        // One read for the open, one for the redraw, and no more.
        assert.equal(ran().length, 3)
    })

    it("says so in the question of Open Issue too", async () => {
        const { kernel, host, answer } = mine()
        answer.now = SIGNED_OUT
        kernel.executeCommand("github.openIssue", { repository: "me/wiki" })
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["gh is not signed in"])
    })
})

describe("Clone Repository", () => {
    it("knows the address of a repository from another one", () => {
        const { repositoryOf } = plugin("github")
        for (const url of ["https://github.com/team/my.site", "http://www.github.com/team/my.site/", "https://GitHub.com/team/my.site.git", "https://github.com/team/my.site?tab=readme#top"]) {
            assert.equal(repositoryOf(url), "team/my.site", url)
        }
        for (const url of ["https://github.com/team", "https://github.com/team/site/issues/9", "https://github.com/settings/profile", "https://gist.github.com/team/1a2b",
            "https://example.com/team/site", "https://example.com/github.com/team/site", "https://github.com.example.com/team/site", undefined]) {
            assert.equal(repositoryOf(url), null, String(url))
        }
    })

    it("is offered on a row whose address is a repository, and on no other", async () => {
        const offered = async (query, label) => {
            const { host, show, actions } = mine()
            await show(query)
            await actions(label)
            assert.ok(host.labels().includes("Copy"), `no actions for ${label}`)
            return host.labels().includes("Clone Repository…")
        }
        assert.equal(await offered("repos ", "me/wiki"), true)
        assert.equal(await offered("", "Bookmark"), true)
        assert.equal(await offered("", "Tab"), true)
        assert.equal(await offered("", "Elsewhere"), false)
        assert.equal(await offered("", "Note"), false)
        assert.equal(await offered("prs ", "#20 Fix rows"), false)
    })

    it("hands the row's repository to git.clone", async () => {
        const { host, show, actions, cloned } = mine()
        await show("")
        await actions("Tab")
        await host.pick("Clone Repository…")
        await tick()
        assert.deepEqual(cloned, [{ repository: "team/site" }])
    })

    it("asks which of your repositories when run by id, and refuses another address", async () => {
        const { kernel, host, cloned } = mine()
        kernel.executeCommand("github.cloneRepository")
        await tick()
        await tick()
        assert.deepEqual(host.labels(), ["me/wiki", "me/plain"])
        await host.pick("me/wiki")
        await tick()
        assert.deepEqual(cloned, [{ repository: "me/wiki" }])
        await kernel.executeCommand("github.cloneRepository", { repository: { kind: "url", url: "https://example.com/a/b" } })
        assert.deepEqual(host.alerts, ["Not a repository on GitHub"])
        assert.equal(cloned.length, 1)
    })

    it("is not in the palette, which has git.clone", async () => {
        const { host, show } = mine()
        await show(">clone")
        assert.deepEqual(host.labels().filter((label) => /clone/i.test(label)), ["Clone…"])
    })

    it("asks the real git.clone for the folder and clones with gh", async () => {
        const editor = () => ({ name: "editor", commands: [{ id: "editor.open", run: () => {} }] })
        const services = { expand: (path) => path, fs: { exists: () => false, isDirectory: () => true } }
        const { kernel, host } = setup([plugin("workbench"), plugin("github"), plugin("git"), editor], { services, settings: '{ "git.cloneRoots": ["/code"] }' })
        kernel.executeCommand("github.cloneRepository", { repository: { kind: "url", url: "https://github.com/team/site" } })
        await tick()
        assert.deepEqual(host.labels(), ["/code"])
        await host.pick("/code")
        await tick()
        assert.deepEqual(host.execs.map((call) => [call.command, ...call.args]), [["gh", "repo", "clone", "team/site", "/code/site"]])
    })
})
