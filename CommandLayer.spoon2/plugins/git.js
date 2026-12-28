// Git commands on a repository: pull and push in the terminal, the rest in a task, and clone.

"use strict"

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

// The last line a program printed that is not blank.
const lastLine = (text) => text.split("\n").filter((line) => line.trim() !== "").pop() ?? ""

function plugin(cl) {
    /** @type {{ rows: any[], at: number } | null} */
    let own = null

    async function ownRepositories() {
        if (own && cl.host.now() - own.at < OWN_REPOSITORIES_SECONDS * 1000) return own.rows
        const result = await cl.exec("gh", ["repo", "list", "--limit", String(cl.setting("searchLimit")), "--json", "nameWithOwner,description"])
        if (result.code !== 0) return []
        own = { rows: parseRepositories(result.stdout), at: cl.host.now() }
        return own.rows
    }

    // Your own repositories that hold every typed word, then what GitHub finds.
    async function searchRepositories(query, ctx, signal) {
        const words = query.toLowerCase().split(/\s+/).filter(Boolean)
        const mine = (await ownRepositories()).filter((row) => words.every((word) => row.label.toLowerCase().includes(word)))
        if (words.length === 0 || signal?.aborted) return mine
        const result = await cl.exec("gh", ["search", "repos", query.trim(), "--limit", String(cl.setting("searchLimit")), "--json", "fullName,description"], { signal })
        const known = new Set(mine.map((row) => row.value.toLowerCase()))
        const found = result.code === 0 ? parseRepositories(result.stdout).filter((row) => !known.has(row.value.toLowerCase())) : []
        return [...mine, ...found]
    }

    async function clone({ repository, into }) {
        const parent = cl.host.expand(String(into)).replace(/\/+$/, "")
        const github = parseRepository(repository)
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

    const folders = "(viewItem == 'folder' || viewItem == 'project')"
    const repository = { when: `${folders} && gitRepository`, pick: ["projects", "files"], placeholder: "Which repository" }
    const branchName = {
        text: true, placeholder: "Branch name",
        validate: (text) => /^[\w./-]+$/.test(text) ? null : "A branch name has letters, digits, . _ / and - only",
    }

    // Runs git in a task and says the last line it printed.
    const inTask = (id, title, args, more = {}) => ({
        id: `git.${id}`, title, category: "Git", args: { repository, ...(more.args ?? {}) },
        run: async (values) => {
            const given = typeof args === "function" ? args(values) : args
            const result = await cl.exec("git", ["-C", values.repository.path, ...given])
            const last = lastLine(result.code === 0 ? result.stdout : result.stderr) || (result.code === 0 ? "done" : "failed")
            cl.alert(`${title.replace(/…$/, "")} ${nameOf(values.repository.path)}: ${last}`)
        },
    })

    // Runs a command line in a terminal, where git can ask for a password.
    const inTerminal = (id, title, cmd, confirm) => ({
        id: `git.${id}`, title, category: "Git", args: { repository }, confirm,
        run: (values) => cl.executeCommand("terminal.run", { cmd, target: values.repository.path, title: `Git: ${title}` }),
    })

    return {
        name: "git",
        configuration: {
            cloneRoots: { type: "array", default: [], description: "Folders offered to clone into; ~ is your home folder." },
            searchLimit: { type: "number", default: 25, description: "The most repositories gh finds for a clone." },
            confirmPush: { type: "boolean", default: true, description: "Ask before pushing." },
        },
        commands: [
            {
                id: "git.clone", title: "Clone…", category: "Git",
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
                id: "git.init", title: "Init", category: "Git",
                args: { folder: { when: `${folders} && !gitRepository`, pick: ["projects", "files"], placeholder: "Initialise a repository in" } },
                run: init,
            },
            inTerminal("pull", "Pull", ["git", "pull"]),
            inTerminal("push", "Push", ["git", "push"],
                ({ repository: repo }) => cl.setting("confirmPush") ? `Push ${nameOf(repo.path)}?` : null),
            inTask("fetch", "Fetch", ["fetch"]),
            inTask("stash", "Stash", ["stash"]),
            inTask("stashPopLatest", "Pop Latest Stash", ["stash", "pop"]),
            inTerminal("pullRebase", "Pull (Rebase)", ["git", "pull", "--rebase"]),
            inTerminal("sync", "Sync", "git pull --rebase && git push"),
            inTerminal("publish", "Publish Branch", ["git", "push", "--set-upstream", "origin", "HEAD"]),
            inTask("fetchPrune", "Fetch (Prune)", ["fetch", "--prune"]),
            inTask("fetchAll", "Fetch From All Remotes", ["fetch", "--all"]),
            inTask("stashIncludeUntracked", "Stash (Include Untracked)", ["stash", "--include-untracked"]),
            inTask("branch", "Create Branch…", ({ name }) => ["checkout", "-b", name], { args: { name: branchName } }),
            inTask("renameBranch", "Rename Branch…", ({ name }) => ["branch", "--move", name], { args: { name: branchName } }),
            inTask("undoCommit", "Undo Last Commit", ["reset", "--soft", "HEAD~1"]),
        ],
        sources: {
            "git.repositories": { mode: "search", rows: searchRepositories },
        },
        context: {
            gitRepository: { item: true, get: (ctx, item) => typeof item?.path === "string" && cl.host.fs.exists(`${item.path}/.git`) },
        },
    }
}

module.exports = Object.assign(plugin, { parseRepository, parseRepositories })
