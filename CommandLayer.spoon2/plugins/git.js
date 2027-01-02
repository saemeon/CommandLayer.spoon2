/**
 * ```launcher
 * # A command asks for the repository, then for the branch
 * type checkout
 * press return
 * press return
 * press down
 * ```
 *
 * ## Changelog
 *
 * - 0.1.3 (2027-01-02): Also takes rows of other plugins that count as a folder.
 * - 0.1.2 (2027-01-02): When git or gh cannot list the branches, the stashes or the repositories, a row says why.
 * - 0.1.1 (2027-01-02): `Clone…` takes no text that begins with `-`, which git would read as an option.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `branch`, `stash`.
 * - Context keys: item key `gitRepository`.
 * - Sources `git.repositories` (`owner/name`), `git.branches`, `git.stashes` for a question after `repository`.
 */

// Git commands on a repository: pull and push in the terminal, the rest in a task, and clone.

"use strict"

const { failedRow } = require("../lib/failed.js")

// How long the list of your own repositories is kept, in seconds.
const OWN_REPOSITORIES_SECONDS = 300

/**
 * Reads `owner/name` from a GitHub URL.
 * @param {string} url
 * @returns {string | null}
 */
function parseRepository(url) {
    const found = /github\.com[:/]([\w.-]+)\/([\w.-]+)/.exec(String(url))
    const name = found?.[2].replace(/\.git$/, "")
    return found && name ? `${found[1]}/${name}` : null
}

const isUrl = (repository) => repository.includes("://") || repository.startsWith("git@")
const repositoryName = (repository) => /([^/:]+)$/.exec(repository.replace(/\.git$/, ""))?.[1] ?? repository
const nameOf = (path) => path.replace(/\/+$/, "").slice(path.replace(/\/+$/, "").lastIndexOf("/") + 1) || path

/**
 * Reads the repositories `gh --json` prints as rows of a question.
 * @param {string} stdout
 * @returns {{ label: string, description: string, value: string }[]}
 */
function parseRepositories(stdout) {
    let list
    try {
        list = JSON.parse(stdout)
    } catch {
        return []
    }
    return (Array.isArray(list) ? list : [])
        .map((each) => ({ full: each?.nameWithOwner ?? each?.fullName, description: each?.description ?? "" }))
        .filter((each) => typeof each.full === "string")
        .map((each) => ({ label: each.full, description: each.description, value: each.full, key: `repository:${each.full}` }))
}

const BRANCH_FORMAT = "%(refname)%09%(HEAD)%09%(committerdate:relative)%09%(subject)"

/**
 * Reads `git branch --all` in BRANCH_FORMAT.
 * @param {string} stdout
 * @returns {{ name: string, full: string, remote: boolean, current: boolean, description: string }[]} A remote
 *   branch is left out when a local branch has its name; `name` is what `git switch` takes, and `full` has the remote before it
 */
function parseBranches(stdout) {
    const branches = []
    for (const line of stdout.split("\n")) {
        const [ref, head, date, subject] = line.split("\t")
        const local = /^refs\/heads\/(.+)$/.exec(ref ?? "")
        const remote = /^refs\/remotes\/([^/]+)\/(.+)$/.exec(ref ?? "")
        if (!local && (!remote || remote[2] === "HEAD")) continue
        const current = head === "*"
        const about = [current ? "current" : remote ? remote[1] : "", date, subject].filter(Boolean).join(" · ")
        branches.push({ name: local ? local[1] : remote[2], full: local ? local[1] : `${remote[1]}/${remote[2]}`, remote: !local, current, description: about })
    }
    const locals = new Set(branches.filter((branch) => !branch.remote).map((branch) => branch.name))
    const kept = branches.filter((branch) => !branch.remote || !locals.has(branch.name))
    return kept
}

/**
 * Reads `git stash list --format=%gd%x09%gs`.
 * @param {string} stdout
 * @returns {{ ref: string, description: string }[]}
 */
function parseStashes(stdout) {
    const stashes = stdout.split("\n").map((line) => line.split("\t")).filter((parts) => /^stash@\{\d+\}$/.test(parts[0]))
        .map(([ref, description]) => ({ ref, description: description ?? "" }))
    return stashes
}

// The last line a program printed that is not blank.
const lastLine = (text) => text.split("\n").filter((line) => line.trim() !== "").pop() ?? ""

function plugin(cl) {
    /** @type {{ rows: any[], at: number } | null} */
    let own = null

    const noRepositories = (result) => failedRow("The repositories of GitHub could not be read", result)

    async function ownRepositories() {
        if (own && cl.host.now() - own.at < OWN_REPOSITORIES_SECONDS * 1000) return { rows: own.rows }
        const result = await cl.exec("gh", ["repo", "list", "--limit", String(cl.setting("searchLimit")), "--json", "nameWithOwner,description"])
        if (result.code !== 0) return { rows: [], failed: result }
        own = { rows: parseRepositories(result.stdout), at: cl.host.now() }
        return { rows: own.rows }
    }

    // Your own repositories that hold every typed word, then what GitHub finds.
    async function searchRepositories(query, ctx, signal) {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean)
        const { rows, failed } = await ownRepositories()
        if (signal?.aborted) return []
        // The search needs the same program and account.
        if (failed) return [noRepositories(failed)]
        const mine = rows.filter((row) => words.every((word) => row.label.toLowerCase().includes(word)))
        if (words.length === 0) return mine
        const result = await cl.exec("gh", ["search", "repos", query.trim(), "--limit", String(cl.setting("searchLimit")), "--json", "fullName,description"], { signal })
        if (signal?.aborted) return []
        if (result.code !== 0) return [...mine, noRepositories(result)]
        const known = new Set(mine.map((row) => row.value.toLowerCase()))
        return [...mine, ...parseRepositories(result.stdout).filter((row) => !known.has(row.value.toLowerCase()))]
    }

    // The rows of a question after the repository's: `given` holds the repository picked before.
    const branchRows = (localOnly, full = false) => async (query, ctx, signal, given) => {
        const path = given.repository?.path
        if (!path) return []
        const result = await cl.exec("git", ["-C", path, "branch", "--all", "--sort=-committerdate", `--format=${BRANCH_FORMAT}`], { signal })
        if (signal?.aborted) return []
        if (result.code !== 0) return [failedRow("The branches could not be read", result)]
        return parseBranches(result.stdout).filter((branch) => !localOnly || !branch.remote).filter((branch) => !localOnly || !branch.current)
            .map((branch) => ({ kind: "branch", id: `${path}:${branch.name}`, label: branch.name, description: branch.description, value: full ? branch.full : branch.name }))
    }
    async function stashRows(query, ctx, signal, given) {
        const path = given.repository?.path
        if (!path) return []
        const result = await cl.exec("git", ["-C", path, "stash", "list", "--format=%gd%x09%gs"], { signal })
        if (signal?.aborted) return []
        if (result.code !== 0) return [failedRow("The stashes could not be read", result)]
        return parseStashes(result.stdout).map((stash) => ({ kind: "stash", id: `${path}:${stash.ref}`, label: stash.description || stash.ref, description: stash.ref, value: stash.ref }))
    }

    async function clone({ repository, into }) {
        const parent = cl.host.expand(String(into)).replace(/\/+$/, "")
        const github = parseRepository(repository)
        // Git and gh would read it as an option, and one of those runs a program.
        if (repository.startsWith("-")) { cl.alert("A repository does not begin with -"); return undefined }
        const name = repositoryName(github ?? repository)
        const target = `${parent}/${name}`
        if (cl.host.fs.exists(target)) {
            cl.alert(`${name} is already here`)
            return cl.executeCommand("editor.open", { target })
        }
        const direct = !github && isUrl(repository)
        cl.alert(`Cloning ${name}…`)
        const result = direct
            ? await cl.exec("git", ["clone", repository, target])
            : await cl.exec("gh", ["repo", "clone", github ?? repository, target])
        if (result.code !== 0) {
            cl.alert(`Clone failed: ${name}`)
            cl.log("error", `clone ${repository}: ${result.stderr}`)
            return
        }
        cl.alert(`Cloned ${name}`)
        return cl.executeCommand("editor.open", { target })
    }

    async function init({ folder }) {
        const result = await cl.exec("git", ["-C", folder.path, "init"])
        cl.alert(result.code === 0 ? `Initialised a repository in ${nameOf(folder.path)}` : `git init failed: ${nameOf(folder.path)}`)
    }

    const repository = { kind: "folder", when: "gitRepository", pick: ["projects", "files"], placeholder: "Which repository" }
    const branchName = {
        text: true, placeholder: "Branch name",
        validate: (text) => /^[\w./-]+$/.test(text) ? null : "A branch name has letters, digits, . _ / and - only",
    }

    const branch = { pick: "git.branches", placeholder: "Which branch", empty: "No branches" }
    // Merge and Rebase need the name of the remote before a branch that is only there. Switch finds it itself.
    const anyBranch = { ...branch, pick: "git.allBranches" }
    const stash = { pick: "git.stashes", placeholder: "Which stash", empty: "No stashes" }
    const destructive = (question) => (values) => cl.setting("confirmDestructive") ? question(values) : null

    const pushing = (what) => ({ repository: repo }) => cl.setting("confirmPush") ? `${what} ${nameOf(repo.path)}?` : null

    const SYMBOLS = {
        pull: "arrow.down", pullRebase: "arrow.down", push: "arrow.up", publish: "arrow.up", sync: "arrow.triangle.2.circlepath",
        fetch: "arrow.down.circle", fetchPrune: "arrow.down.circle", fetchAll: "arrow.down.circle",
        stash: "tray.and.arrow.down", stashIncludeUntracked: "tray.and.arrow.down", stashPopLatest: "tray.and.arrow.up",
        stashPop: "tray.and.arrow.up", stashApply: "tray.and.arrow.up", stashDrop: "trash", deleteBranch: "trash",
        branch: "plus", renameBranch: "pencil", undoCommit: "arrow.uturn.backward", merge: "arrow.triangle.merge",
    }
    const icon = (id) => ({ symbol: SYMBOLS[id] ?? "arrow.triangle.branch" })

    // Runs git in a task and says the last line it printed.
    const inTask = (id, title, args, more = {}) => ({
        id: `git.${id}`, title, category: "Git", icon: icon(id), args: { repository, ...(more.args ?? {}) }, confirm: more.confirm,
        run: async (values) => {
            const given = typeof args === "function" ? args(values) : args
            const result = await cl.exec("git", ["-C", values.repository.path, ...given])
            const last = lastLine(result.code === 0 ? result.stdout : result.stderr) || (result.code === 0 ? "done" : "failed")
            cl.alert(`${title.replace(/…$/, "")} ${nameOf(values.repository.path)}: ${last}`)
        },
    })

    // Runs a command line in a terminal, where git can ask for a password.
    const inTerminal = (id, title, cmd, confirm) => ({
        id: `git.${id}`, title, category: "Git", icon: icon(id), args: { repository }, confirm,
        run: (values) => cl.executeCommand("terminal.run", { cmd, target: values.repository.path, title: `Git: ${title}` }),
    })

    return {
        name: "git", displayName: "Git", version: "0.1.3",
        description: "Runs git on a repository you pick: clone, pull, push and sync, and the work with branches and stashes. Asks before it pushes or deletes.",
        categories: ["Developer Tools"],
        privacy: "Clone, pull, push and sync talk to the server of the repository.",
        links: { git: "https://git-scm.com", gh: "https://cli.github.com" },
        configuration: {
            cloneRoots: { type: "array", items: { type: "string" }, default: [], description: "Folders offered to clone into; ~ is your home folder." },
            searchLimit: { type: "number", default: 25, description: "The most repositories gh finds for a clone." },
            confirmPush: { type: "boolean", default: true, description: "Ask before Push, Sync and Publish Branch." },
            confirmDestructive: { type: "boolean", default: true, description: "Ask before deleting a branch or dropping a stash." },
        },
        commands: [
            {
                id: "git.clone", title: "Clone…", category: "Git", icon: { symbol: "square.and.arrow.down" },
                args: {
                    repository: { pick: "git.repositories", text: true, placeholder: "Repository: owner/name or a URL" },
                    into: {
                        text: true, placeholder: "Clone into",
                        options: () => cl.setting("cloneRoots").map((root) => ({ label: root, description: "Clone root", value: root })),
                        validate: (text) => cl.host.fs.isDirectory(cl.host.expand(text)) ? null : "Not a folder",
                    },
                },
                run: clone,
            },
            {
                id: "git.init", title: "Init", category: "Git", icon: { symbol: "sparkles" },
                args: { folder: { kind: "folder", when: "!gitRepository", pick: ["projects", "files"], placeholder: "Initialise a repository in" } },
                run: init,
            },
            inTerminal("pull", "Pull", ["git", "pull"]),
            inTerminal("push", "Push", ["git", "push"], pushing("Push")),
            inTask("fetch", "Fetch", ["fetch"]),
            inTask("stash", "Stash", ["stash"]),
            inTask("stashPopLatest", "Pop Latest Stash", ["stash", "pop"]),
            inTerminal("pullRebase", "Pull (Rebase)", ["git", "pull", "--rebase"]),
            inTerminal("sync", "Sync", "git pull --rebase && git push", pushing("Pull and push")),
            inTerminal("publish", "Publish Branch", ["git", "push", "--set-upstream", "origin", "HEAD"], pushing("Publish the branch of")),
            inTask("fetchPrune", "Fetch (Prune)", ["fetch", "--prune"]),
            inTask("fetchAll", "Fetch From All Remotes", ["fetch", "--all"]),
            inTask("stashIncludeUntracked", "Stash (Include Untracked)", ["stash", "--include-untracked"]),
            inTask("branch", "Create Branch…", ({ name }) => ["checkout", "-b", name], { args: { name: branchName } }),
            inTask("renameBranch", "Rename Branch…", ({ name }) => ["branch", "--move", name], { args: { name: branchName } }),
            inTask("undoCommit", "Undo Last Commit", ["reset", "--soft", "HEAD~1"]),
            inTask("checkout", "Checkout to…", (values) => ["switch", values.branch], { args: { branch } }),
            inTask("merge", "Merge Branch…", (values) => ["merge", values.branch], { args: { branch: anyBranch } }),
            inTask("rebase", "Rebase Branch…", (values) => ["rebase", values.branch], { args: { branch: anyBranch } }),
            inTask("deleteBranch", "Delete Branch…", (values) => ["branch", "--delete", values.branch], {
                args: { branch: { ...branch, pick: "git.localBranches" } },
                confirm: destructive((values) => `Delete the branch ${values.branch}?`),
            }),
            inTask("stashPop", "Pop Stash…", (values) => ["stash", "pop", values.stash], { args: { stash } }),
            inTask("stashApply", "Apply Stash…", (values) => ["stash", "apply", values.stash], { args: { stash } }),
            inTask("stashDrop", "Drop Stash…", (values) => ["stash", "drop", values.stash], {
                args: { stash }, confirm: destructive((values) => `Drop ${values.stash}?`),
            }),
        ],
        sources: {
            "git.repositories": { mode: "search", rows: searchRepositories },
            "git.branches": { mode: "list", rows: branchRows(false) },
            "git.allBranches": { mode: "list", rows: branchRows(false, true) },
            "git.localBranches": { mode: "list", rows: branchRows(true) },
            "git.stashes": { mode: "list", rows: stashRows },
        },
        context: {
            gitFindsRepositories: { title: "gh", instant: true, get: () => cl.host.hasProgram("gh"), hint: "brew install gh, to find repositories to clone by name" },
            gitRepository: { item: true, get: (ctx, item) => typeof item?.path === "string" && cl.host.fs.exists(`${item.path}/.git`) },
        },
    }
}

module.exports = Object.assign(plugin, { parseRepository, parseRepositories, parseBranches, parseStashes })
