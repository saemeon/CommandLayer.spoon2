/**
 * `return` opens a project in your editor. To add your git repositories, name the folders that they are in:
 *
 * ```json
 * "projects.folders": ["~/Git"]
 * ```
 *
 * ```launcher
 * # The projects of VS Code, zoxide and your own folders are in one list
 * type projects
 * press return
 * type we
 * ```
 *
 * The list has all the recent folders and workspaces that VS Code remembers, the latest first. If it cannot read them, it has those of VS Code's menu Open Recent.
 *
 * ## Changelog
 *
 * - 0.2.0 (2027-01-02): All of VS Code's recent folders, and not only those of its menu.
 * - 0.1.1 (2027-01-02): A project also has the commands for a folder, such as New File….
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `project`, `remoteProject`.
 * - `projects.open`.
 */

// The folders you work in: VS Code's Open Recent list first, then zoxide's folders, then the git
// repositories in the folders you name.

"use strict"

const zoxide = require("../lib/zoxide.js")

const STORAGE = "~/Library/Application Support/Code/User/globalStorage/storage.json"
// All of VS Code's recent folders. The menu in STORAGE has only the latest.
const HISTORY = "~/.vscode-shared/sharedStorage/state.vscdb"
const HISTORY_QUERY = "select value from ItemTable where key = 'history.recentlyOpenedPathsList'"

/**
 * Reads a host as Remote - SSH writes it: plain, or JSON with `hostName` and `user` in hex.
 * @param {string} host
 * @returns {string} `host` or `user@host`
 */
function remoteHost(host) {
    if (!/^([0-9a-f]{2})+$/i.test(host)) return host
    try {
        const text = host.replace(/../g, (hex) => String.fromCharCode(parseInt(hex, 16)))
        const { hostName, user } = JSON.parse(text)
        return hostName ? (user ? `${user}@${hostName}` : hostName) : host
    } catch {
        return host
    }
}

/** @typedef {{ path: string, name: string, host?: string, authority?: string }} Project A folder on an SSH host has `host` and `authority` */

/**
 * Makes projects of the places that VS Code names, each once. What is neither here nor on an SSH host is left out.
 * @param {{ scheme: string, authority?: string, path: string }[]} places
 * @returns {Project[]}
 */
function projectsOf(places) {
    const found = new Map()
    for (const { scheme, authority, path: given } of places) {
        const host = typeof authority === "string" ? /^ssh-remote\+(.+)$/.exec(authority)?.[1] : undefined
        if (scheme !== "file" && !host) continue
        const path = given.length > 1 ? given.replace(/\/$/, "") : given
        // The same path on two hosts, or here and on a host, is two projects.
        const key = `${host ? authority : ""}\0${path}`
        if (found.has(key)) continue
        const name = path.slice(path.lastIndexOf("/") + 1).replace(/\.code-workspace$/, "") || path
        found.set(key, host ? { path, name, host: remoteHost(host), authority } : { path, name })
    }
    return [...found.values()]
}

/**
 * Reads the folders and workspaces of VS Code's Open Recent menu, in its order.
 * @param {string | null} text The text of VS Code's storage.json
 */
function parseRecent(text) {
    let data
    try {
        data = JSON.parse(text ?? "")
    } catch {
        return []
    }
    const places = []
    const walk = (node) => {
        if (!node || typeof node !== "object") return
        if (!Array.isArray(node) && (node.id === "openRecentFolder" || node.id === "openRecentWorkspace") && typeof node.uri?.path === "string") places.push(node.uri)
        Object.values(node).forEach(walk)
    }
    walk(data?.lastKnownMenubarData?.menus)
    return projectsOf(places)
}

/**
 * Reads all the folders and workspaces that VS Code remembers, the latest first.
 * @param {string} text The value of `history.recentlyOpenedPathsList`
 * @returns {Project[] | null} Null when it has another form
 */
function parseHistory(text) {
    let entries
    try {
        entries = JSON.parse(text)?.entries
    } catch {
        return null
    }
    if (!Array.isArray(entries)) return null
    return projectsOf(entries.flatMap((entry) => {
        const [, scheme, authority, path] = /^([\w+.-]+):\/\/([^/?#]*)(\/[^?#]*)/.exec(entry?.folderUri ?? entry?.workspace?.configPath ?? "") ?? []
        try {
            return path ? [{ scheme, authority: decodeURIComponent(authority), path: decodeURIComponent(path) }] : []
        } catch {
            return []
        }
    }))
}

function plugin(cl) {
    /** @type {Project[]} */
    let recent = []
    let recentRead = -1
    /** @type {Project[] | null} Null while it is not read, and when it cannot be */
    let history = null
    let historyRead = 0
    // zoxide's folders, most used first. Kept, and read again behind each open.
    const visited = zoxide.reader(cl, ({ folders }) => { if (folders.length) cl.invalidate("projects") })

    const short = (path) => path.startsWith(`${cl.host.home}/`) ? `~${path.slice(cl.host.home.length)}` : path

    // Behind the list, which shows what was read before, or at first the menu.
    async function readHistory(written) {
        historyRead = written
        const before = JSON.stringify(history)
        // While VS Code writes, the file is locked for a moment.
        const { code, stdout, stderr } = written ? await cl.exec("/usr/bin/sqlite3", ["-readonly", "-cmd", ".timeout 1000", cl.host.expand(HISTORY), HISTORY_QUERY]) : { code: 0, stdout: "", stderr: "" }
        // A later reading has begun.
        if (written !== historyRead) return
        history = code === 0 ? parseHistory(stdout) : null
        if (written && !history) cl.log("error", `VS Code's recent folders could not be read, so the list has those of its menu: ${code === 0 ? "they have another form" : stderr}`)
        if (JSON.stringify(history) !== before) cl.invalidate("projects")
    }

    // VS Code rewrites the file when a folder opens; it is read again only when it was written.
    function editorRecents() {
        const changed = cl.host.fs.modified(HISTORY)
        if (changed !== historyRead) readHistory(changed)
        if (history) return history
        const written = cl.host.fs.modified(STORAGE)
        if (written !== recentRead) {
            recentRead = written
            recent = parseRecent(cl.host.fs.read(STORAGE))
        }
        return recent
    }

    const isRepository = (path) => cl.host.fs.exists(`${path}/.git`)

    // A named folder that is a repository itself, or those in it, one level down.
    const repositoriesIn = (folder) => {
        const path = cl.host.expand(folder).replace(/(.)\/$/, "$1")
        return isRepository(path) ? [path] : cl.host.fs.list(path).map((name) => `${path}/${name}`).filter(isRepository).sort((a, b) => a.localeCompare(b))
    }

    function rows() {
        visited.read()
        const list = []
        const seen = new Set()
        // The Mac takes "Git" and "git" for one folder, and tools save either.
        const isNew = (path) => !seen.has(path.toLowerCase()) && Boolean(seen.add(path.toLowerCase()))
        if (cl.setting("useEditorRecents")) {
            for (const project of editorRecents()) {
                if (project.authority) {
                    if (!cl.setting("remoteProjects")) continue
                    list.push({
                        kind: "remoteProject", id: project.authority + project.path, label: project.name, path: project.path,
                        host: project.host, description: `Project on ${project.host} · ${project.path}`,
                        icon: { symbol: "network" }, command: "editor.open", args: { target: project.path, remote: project.authority },
                    })
                } else if (cl.host.fs.exists(project.path) && isNew(project.path)) {
                    list.push(project)
                }
            }
        }
        const onlyGit = cl.setting("onlyGitRepos")
        const often = (visited.last()?.folders ?? []).filter((path) => !onlyGit || isRepository(path))
        for (const path of [...often, ...cl.setting("folders").flatMap(repositoriesIn)]) {
            if (!isNew(path)) continue
            list.push({ path, name: path.slice(path.lastIndexOf("/") + 1) || path })
        }
        return list.map((project) => project.kind ? project : {
            kind: "project", id: project.path, label: project.name, path: project.path,
            description: `Project · ${short(project.path)}`, icon: { file: project.path }, command: "projects.open",
        })
    }

    return {
        name: "projects", displayName: "Projects", version: "0.2.0",
        description: "Lists the folders you work in, and opens one in the editor or with another command. They are the recent folders of VS Code, the folders that zoxide counts, and the git repositories in folders you name.",
        categories: ["Files and Folders"],
        links: { "VS Code": "https://code.visualstudio.com", zoxide: "https://github.com/ajeetdsouza/zoxide" },
        configuration: {
            useEditorRecents: { type: "boolean", default: true, description: "All of VS Code's recent folders, ahead of the rest." },
            remoteProjects: { type: "boolean", default: true, description: "VS Code's recent folders on SSH hosts, opened in a remote window." },
            onlyGitRepos: { type: "boolean", default: true, description: "Of zoxide's folders, only those that are git repositories." },
            folders: { type: "array", items: { type: "string" }, default: [], description: "Folders whose git repositories are always in the list, such as ~/Git, or a repository itself." },
            opensWith: { type: "string", format: "command", default: "editor.open", description: "The command that opens a project, given its path as target." },
        },
        kinds: { project: "folder" },
        commands: [{
            id: "projects.open", title: "Open Project", category: "Projects", icon: { symbol: "folder" }, args: { project: { kind: "project", pick: "projects" } },
            run: ({ project }) => cl.executeCommand(cl.setting("opensWith"), { target: project.path }),
        }],
        sources: {
            projects: { mode: "list", kinds: ["project", "remoteProject"], pickers: ["root", "projects", "recent"], rows },
        },
        pickers: [{ name: "projects", description: "The folders you work in, from VS Code's recent list and zoxide.", title: "Projects", placeholder: "Open a project", empty: "No projects" }],
    }
}

module.exports = Object.assign(plugin, { parseRecent, parseHistory, remoteHost })
