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
 * ## Changelog
 *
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

/**
 * Reads the folders and workspaces of VS Code's Open Recent menu, in its order.
 * @param {string | null} text The text of VS Code's storage.json
 * @returns {{ path: string, name: string, host?: string, authority?: string }[]} A folder on
 *   an SSH host has `host` and `authority`
 */
function parseRecent(text) {
    let data
    try {
        data = JSON.parse(text ?? "")
    } catch {
        return []
    }
    const found = []
    const seen = new Set()
    const walk = (node) => {
        if (!node || typeof node !== "object") return
        if (Array.isArray(node)) { node.forEach(walk); return }
        const uri = node.uri
        if ((node.id === "openRecentFolder" || node.id === "openRecentWorkspace") && typeof uri?.path === "string") {
            const host = typeof uri.authority === "string" ? /^ssh-remote\+(.+)$/.exec(uri.authority)?.[1] : undefined
            const local = uri.scheme === "file"
            const path = uri.path.length > 1 ? uri.path.replace(/\/$/, "") : uri.path
            // The same path on two hosts, or here and on a host, is two projects.
            const key = `${host ? uri.authority : ""}\0${path}`
            if ((local || host) && !seen.has(key)) {
                seen.add(key)
                const name = path.slice(path.lastIndexOf("/") + 1).replace(/\.code-workspace$/, "") || path
                found.push(host ? { path, name, host: remoteHost(host), authority: uri.authority } : { path, name })
            }
        }
        for (const value of Object.values(node)) walk(value)
    }
    walk(data?.lastKnownMenubarData?.menus)
    return found
}

function plugin(cl) {
    /** @type {{ path: string, name: string, host?: string, authority?: string }[]} */
    let recent = []
    let recentRead = -1
    // zoxide's folders, most used first. Kept, and read again behind each open.
    const visited = zoxide.reader(cl, ({ folders }) => { if (folders.length) cl.invalidate("projects") })

    const short = (path) => path.startsWith(`${cl.host.home}/`) ? `~${path.slice(cl.host.home.length)}` : path

    // VS Code rewrites the file when a folder opens; it is read again only when it was written.
    function editorRecents() {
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
        name: "projects", displayName: "Projects", version: "0.1.1",
        description: "Lists the folders you work in, and opens one in the editor or with another command. They are the recent folders of VS Code, the folders that zoxide counts, and the git repositories in folders you name.",
        categories: ["Files and Folders"],
        links: { "VS Code": "https://code.visualstudio.com", zoxide: "https://github.com/ajeetdsouza/zoxide" },
        configuration: {
            useEditorRecents: { type: "boolean", default: true, description: "VS Code's own recent folders ahead of the rest." },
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

module.exports = Object.assign(plugin, { parseRecent, remoteHost })
