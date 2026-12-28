// The folders you work in: VS Code's Open Recent list first, then zoxide's folders.

"use strict"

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
    /** @type {string[] | null} */
    let visited = null
    let reading = null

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

    // zoxide's folders, most used first. Kept, and read again behind each open.
    function readVisited() {
        reading ??= (async () => {
            const result = await cl.exec("zoxide", ["query", "--list"])
            reading = null
            const paths = result.code === 0 ? result.stdout.split("\n").filter((line) => line.startsWith("/")) : []
            const changed = visited === null || paths.join("\n") !== visited.join("\n")
            visited = paths
            if (changed && paths.length) cl.invalidate("projects")
            return paths
        })()
        return reading
    }

    function rows() {
        readVisited()
        const list = []
        const seen = new Set()
        if (cl.setting("useEditorRecents")) {
            for (const project of editorRecents()) {
                if (project.authority) {
                    if (!cl.setting("remoteProjects")) continue
                    list.push({
                        kind: "remoteProject", id: project.authority + project.path, label: project.name, path: project.path,
                        host: project.host, description: `Project on ${project.host} · ${project.path}`,
                        icon: { symbol: "network" }, command: "editor.open", args: { target: project.path, remote: project.authority },
                    })
                } else if (!seen.has(project.path) && cl.host.fs.exists(project.path)) {
                    seen.add(project.path)
                    list.push(project)
                }
            }
        }
        const onlyGit = cl.setting("onlyGitRepos")
        for (const path of visited ?? []) {
            if (seen.has(path) || (onlyGit && !cl.host.fs.exists(`${path}/.git`))) continue
            seen.add(path)
            list.push({ path, name: path.slice(path.lastIndexOf("/") + 1) || path })
        }
        return list.map((project) => project.kind ? project : {
            kind: "project", id: project.path, label: project.name, path: project.path,
            description: `Project · ${short(project.path)}`, icon: { file: project.path }, command: "projects.open",
        })
    }

    return {
        name: "projects",
        configuration: {
            useEditorRecents: { type: "boolean", default: true, description: "VS Code's own recent folders ahead of the rest." },
            remoteProjects: { type: "boolean", default: true, description: "VS Code's recent folders on SSH hosts, opened in a remote window." },
            onlyGitRepos: { type: "boolean", default: true, description: "Of zoxide's folders, only those that are git repositories." },
            opensWith: { type: "string", default: "editor.open", description: "The command that opens a project, given its path as target." },
        },
        commands: [{
            id: "projects.open", title: "Open Project", category: "Projects", icon: { symbol: "folder" }, args: { project: { kind: "project", pick: "projects" } },
            run: ({ project }) => cl.executeCommand(cl.setting("opensWith"), { target: project.path }),
        }],
        sources: {
            projects: { mode: "list", kinds: ["project", "remoteProject"], pickers: ["root", "projects", "recent"], rows },
        },
        pickers: [{ name: "projects", prefix: "projects ", placeholder: "Open a project", empty: "No projects" }],
    }
}

module.exports = Object.assign(plugin, { parseRecent, remoteHost })
