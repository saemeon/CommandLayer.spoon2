/**
 * ```launcher
 * # Your open pull requests, narrowed to one repository
 * type pull requests
 * press return
 * type launcher
 * ```
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): No change for you: shared code.
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a link.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `url`.
 * - Context keys: item key `githubRepository`.
 * - `github.openIssue`, `github.openPullRequest` with `{ repository }`, `github.cloneRepository` with a `url` or `tab` item; sources `github.myRepositories`, `github.myPullRequests`, `github.myIssues`.
 */

// GitHub through gh: your repositories, pull requests and issues, and the issues and pull
// requests of a repository you choose, opened in the browser.

"use strict"

const { firstLine } = require("../lib/failed.js")

// A list read less than this many seconds ago is not read again.
const FRESH_SECONDS = 10

// The first part of a github.com address that is a page of GitHub's own, not an owner.
const NOT_OWNERS = ["apps", "collections", "features", "marketplace", "orgs", "search", "settings", "sponsors", "topics", "users"]

// In every repository you can see: the launcher is in none.
const SEARCH = ["--state", "open", "--sort", "updated", "--json", "number,title,url,repository,updatedAt"]

const SYMBOLS = { repository: "book.closed", pullRequest: "arrow.triangle.pull", issue: "exclamationmark.circle" }

/**
 * Reads the list gh prints with `--json`.
 * @param {string} stdout
 * @returns {any[]} The entries that have an address
 */
function parseEntries(stdout) {
    let entries
    try {
        entries = JSON.parse(stdout)
    } catch {
        return []
    }
    return Array.isArray(entries) ? entries.filter((entry) => typeof entry?.url === "string") : []
}

/**
 * Reads issues or pull requests: of `gh issue list` and `gh pr list`, which give an `author`, or
 * of `gh search issues` and `gh search prs`, which give a `repository`.
 * @param {string} stdout
 * @returns {{ kind: string, id: string, label: string, description: string, url: string, value: string }[]}
 */
function parseIssues(stdout) {
    const rows = parseEntries(stdout).filter((entry) => typeof entry.title === "string").map((entry) => ({
        kind: "url", id: entry.url, label: `#${entry.number} ${entry.title}`,
        description: [entry.repository?.nameWithOwner ?? entry.author?.login, String(entry.updatedAt ?? "").slice(0, 10)].filter(Boolean).join(" · "),
        keywords: entry.repository?.nameWithOwner ? [entry.repository.nameWithOwner] : [],
        url: entry.url, value: entry.url,
    }))
    return rows
}

/**
 * Reads `gh repo list --json nameWithOwner,description,url`.
 * @param {string} stdout
 * @returns {{ kind: string, id: string, label: string, description: string, url: string }[]}
 */
function parseRepositories(stdout) {
    const rows = parseEntries(stdout).filter((entry) => typeof entry.nameWithOwner === "string").map((entry) => ({
        kind: "url", id: entry.url, label: entry.nameWithOwner, description: entry.description ?? "", url: entry.url,
    }))
    return rows
}

/**
 * Reads `owner/name` from the address of a repository's own page.
 * @param {any} url
 * @returns {string | null} Null for another address, also of a page inside a repository
 */
function repositoryOf(url) {
    const found = /^https?:\/\/(?:www\.)?github\.com\/([\w-]+)\/([\w.-]+?)(?:\.git)?\/?(?:[?#].*)?$/i.exec(String(url ?? ""))
    return found && !NOT_OWNERS.includes(found[1].toLowerCase()) ? `${found[1]}/${found[2]}` : null
}

function plugin(cl) {
    // A row that says what is missing, or null for a failure of another kind.
    function missing({ code, stderr }) {
        const notice = (label, description) => ({ label, description, enabled: false, alwaysShow: true })
        // env, which finds gh on the PATH, ends with 127 when there is none.
        if (code === 127) return notice("gh is not installed", "GitHub's rows come from its command line tool: brew install gh")
        // 4 is gh without an account; a token that GitHub refuses ends with 1.
        if (code === 4 || /gh auth login|HTTP 401|401 Unauthorized/.test(stderr)) return notice("gh is not signed in", "Run in a terminal: gh auth login")
        return null
    }

    /**
     * Makes the rows of a list of yours. The list is kept, shown at once on the next open, and
     * read again behind it.
     * @param {string} source The source's name
     * @param {string} symbol
     * @param {string[]} args The arguments of gh, without the limit
     * @param {(stdout: string) => any[]} parse
     */
    function kept(source, symbol, args, parse) {
        /** @type {any[] | null} */
        let rows = null
        /** @type {any} What the last read failed with, as a row */
        let notice = null
        let readAt = -Infinity
        /** @type {Promise<any[]> | null} */
        let reading = null
        const shown = () => [...(rows ?? []), ...(notice ? [notice] : [])]

        async function read() {
            const before = rows && JSON.stringify(shown())
            const result = await cl.exec("gh", [...args, "--limit", String(cl.setting("limit"))])
            reading = null
            if (result.code === 0) {
                rows = parse(result.stdout).map((row) => ({ ...row, icon: { symbol }, command: "system.open", args: { target: row.url } }))
                notice = null
                readAt = cl.host.now()
            } else {
                const why = firstLine(result.stderr) || `gh ended with ${result.code}`
                cl.log("error", `gh ${args[0]} ${args[1]}: ${why}`)
                notice = missing(result) ?? { label: "GitHub could not be read", description: why, enabled: false, alwaysShow: true }
            }
            if (before !== null && JSON.stringify(shown()) !== before) cl.invalidate(source)
            return shown()
        }

        return () => {
            if (rows && cl.host.now() - readAt < FRESH_SECONDS * 1000) return shown()
            reading ??= read()
            return rows ? shown() : reading
        }
    }

    // The rows of the question after the repository's: `given.repository` is `owner/name`.
    const listed = (what) => async (query, ctx, signal, given) => {
        if (typeof given.repository !== "string" || given.repository === "") return []
        const result = await cl.exec("gh", [what, "list", "--repo", given.repository, "--state", "open",
            "--limit", String(cl.setting("limit")), "--json", "number,title,url,author,updatedAt"], { signal })
        if (result.code === 0) return parseIssues(result.stdout)
        if (signal?.aborted) return []
        cl.log("error", `gh ${what} list ${given.repository}: ${result.stderr}`)
        const notice = missing(result)
        return notice ? [notice] : []
    }
    const repository = { pick: "git.repositories", text: true, placeholder: "Repository: owner/name" }
    const open = (id, title, name, spec) => ({
        id: `github.${id}`, title, category: "GitHub", icon: { symbol: SYMBOLS[name] }, args: { repository, [name]: spec },
        run: (values) => cl.executeCommand("system.open", { target: values[name] }),
    })

    // git.clone asks for the folder and does the rest.
    function clone({ repository: item }) {
        const name = repositoryOf(item?.url)
        if (!name) { cl.alert("Not a repository on GitHub"); return }
        return cl.executeCommand("git.clone", { repository: name })
    }

    return {
        name: "github", displayName: "GitHub", version: "0.1.2",
        description: "Lists your GitHub repositories, pull requests and issues, and those of a repository you choose. Opens them in the browser and clones repositories. Sign in once with gh auth login.",
        categories: ["Developer Tools"],
        privacy: "`gh` asks GitHub with your account.",
        links: { gh: "https://cli.github.com" },
        requires: ["ghInstalled"],
        configuration: {
            limit: { type: "number", default: 50, description: "The most repositories, issues or pull requests in one list." },
        },
        commands: [
            open("openIssue", "Open Issue…", "issue", { pick: "github.issues", placeholder: "Which issue", empty: "No open issues" }),
            open("openPullRequest", "Open Pull Request…", "pullRequest", { pick: "github.pullRequests", placeholder: "Which pull request", empty: "No open pull requests" }),
            {
                // Only on a row: the palette has git.clone, which asks for any repository.
                id: "github.cloneRepository", title: "Clone Repository…", category: "GitHub", icon: { symbol: "square.and.arrow.down" }, palette: false,
                args: { repository: { kind: "url", when: "githubRepository", pick: "github.myRepositories", placeholder: "Which repository" } },
                run: clone,
            },
        ],
        sources: {
            "github.issues": { mode: "list", kinds: ["url"], rows: listed("issue") },
            "github.pullRequests": { mode: "list", kinds: ["url"], rows: listed("pr") },
            "github.myRepositories": {
                mode: "list", kinds: ["url"], pickers: ["repositories"],
                rows: kept("github.myRepositories", SYMBOLS.repository, ["repo", "list", "--json", "nameWithOwner,description,url"], parseRepositories),
            },
            "github.myPullRequests": {
                mode: "list", kinds: ["url"], pickers: ["pullRequests"],
                rows: kept("github.myPullRequests", SYMBOLS.pullRequest, ["search", "prs", "--author", "@me", ...SEARCH], parseIssues),
            },
            "github.myIssues": {
                mode: "list", kinds: ["url"], pickers: ["issues"],
                rows: kept("github.myIssues", SYMBOLS.issue, ["search", "issues", "--assignee", "@me", ...SEARCH], parseIssues),
            },
        },
        pickers: [
            { name: "repositories", description: "Your repositories on GitHub.", title: "Your Repositories", placeholder: "Open one of your repositories on GitHub", empty: "No repositories" },
            { name: "pullRequests", keywords: ["prs"], description: "The open pull requests you made.", title: "Your Pull Requests", placeholder: "Open one of your open pull requests", empty: "No open pull requests of yours" },
            { name: "issues", description: "The open issues assigned to you.", title: "Your Issues", placeholder: "Open an issue assigned to you", empty: "No open issues assigned to you" },
        ],
        context: {
            ghInstalled: { title: "gh", instant: true, get: () => cl.host.hasProgram("gh"), hint: "brew install gh" },
            // For a row with an address, wherever it comes from: a bookmark, a tab, a typed URL.
            githubRepository: { item: true, get: (ctx, item) => repositoryOf(item?.url) !== null },
        },
    }
}

module.exports = Object.assign(plugin, { parseIssues, parseRepositories, repositoryOf })
