/**
 * `Connect in Editor` needs the extension Remote - SSH of VS Code.
 *
 * ```launcher
 * # Connect asks for a host of your ssh config
 * type ssh connect
 * press return
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `sshHost` (with `host`).
 * - `ssh.connect` (also takes a `remoteProject`), `ssh.connectInEditor`.
 */

// The hosts of ~/.ssh/config: connected to by ssh in the terminal, or opened as a remote
// window in the editor.

"use strict"

const FOLDER = "~/.ssh"

/**
 * Whether a name is one host to connect to. A pattern is not, and a name that starts with a
 * dash would reach ssh as an option.
 * @param {unknown} name
 * @returns {name is string}
 */
const isHost = (name) => typeof name === "string" && /^[^-\s*?!$][^\s*?!$]*$/.test(name)

// ssh_config's words: quotes around one that holds spaces, and a comment from a "#" that
// starts a word.
function words(text) {
    const found = []
    for (const [word, double, single] of text.matchAll(/"([^"]*)"|'([^']*)'|\S+/g)) {
        if (word.startsWith("#")) break
        found.push(double ?? single ?? word)
    }
    return found
}

// glob(7): a "*" or "?" does not match the dot a name starts with.
function wildcard(pattern) {
    const source = pattern.replace(/\[!/g, "[^").replace(/[.+(){}|\\$]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")
    try {
        return new RegExp(`^${/^[*?[]/.test(pattern) ? "(?!\\.)" : ""}${source}$`)
    } catch {
        return /^(?!)/
    }
}

/**
 * Reads the hosts of a config, in its order. As ssh reads it, the first value given for a
 * keyword counts, and a Match block ends the Host block before it.
 * @param {string} path
 * @param {{ read: (path: string) => string | null, list: (path: string) => string[] }} files
 * @returns {{ name: string, hostName?: string, user?: string }[]}
 */
function readHosts(path, files) {
    const hosts = new Map()

    function expand(pattern) {
        const full = /^[/~]/.test(pattern) ? pattern : `${FOLDER}/${pattern}`
        let paths = [""]
        for (const [index, part] of full.split("/").entries()) {
            const at = (folder, name) => index === 0 ? name : `${folder}/${name}`
            if (!/[*?[]/.test(part)) { paths = paths.map((folder) => at(folder, part)); continue }
            const matches = wildcard(part)
            paths = paths.flatMap((folder) => files.list(folder || "/").filter((name) => matches.test(name)).sort().map((name) => at(folder, name)))
        }
        return paths
    }

    // `open` holds the files being read, so one that includes itself ends.
    function readFile(file, block, open) {
        if (open.includes(file)) return
        for (const line of (files.read(file) ?? "").split(/\r?\n/)) {
            const [, name, rest] = /^\s*([a-z]+)(?:\s*=\s*|\s+)(.*)$/i.exec(line) ?? []
            const keyword = name?.toLowerCase()
            if (keyword === "host") {
                block = words(rest).filter(isHost).map((host) => {
                    if (!hosts.has(host)) hosts.set(host, { name: host })
                    return hosts.get(host)
                })
            } else if (keyword === "match") {
                block = []
            } else if (keyword === "include") {
                // The block goes on after the file, whatever blocks the file has.
                for (const included of words(rest).flatMap(expand)) readFile(included, block, [...open, file])
            } else if (keyword === "hostname") {
                for (const host of block) host.hostName ??= words(rest)[0]?.replace(/%h/g, () => host.name)
            } else if (keyword === "user") {
                for (const host of block) host.user ??= words(rest)[0]
            }
        }
    }

    readFile(path, [], [])
    return [...hosts.values()]
}

function plugin(cl) {
    const config = `${FOLDER}/config`
    let hosts = []
    /** @type {Map<string, number> | null} When each file and folder that was read was written */
    let written = null

    // Read again only when one of the files was written, or a folder of an Include with a
    // wildcard got or lost a file.
    function current() {
        const { fs } = cl.host
        if (written && [...written].every(([path, time]) => fs.modified(path) === time)) return hosts
        const seen = new Map()
        const note = (path) => { seen.set(path, fs.modified(path)) }
        hosts = readHosts(config, {
            read: (path) => {
                note(path)
                const text = fs.read(path)
                if (text === null && fs.exists(path)) cl.log("error", `${path} cannot be read as a file`)
                return text
            },
            list: (path) => { note(path); return fs.list(path) },
        })
        written = seen
        return hosts
    }

    const rows = () => current().map(({ name, hostName, user }) => {
        const address = hostName && (user ? `${user}@${hostName}` : hostName)
        const item = { kind: "sshHost", id: name, label: `SSH: ${name}`, host: name }
        return {
            ...item, args: { host: item },
            description: address ? `SSH host · ${address}` : "SSH host",
            keywords: address ? [address] : [], icon: { symbol: "network" }, command: "ssh.connect",
        }
    })

    // An argument given by id is not checked: it is a row, or a host's name.
    const withHost = (run) => ({ host }) => {
        const name = typeof host === "object" && host ? host.host : host
        if (!isHost(name)) { cl.alert("No SSH host to connect to"); return }
        return run(name)
    }

    const question = { placeholder: "Which host", empty: "No hosts in ~/.ssh/config" }

    return {
        name: "ssh", displayName: "SSH Hosts", version: "0.1.0",
        description: "Lists the hosts in ~/.ssh/config. Connects to one with ssh in the terminal, or opens it as a remote window in the editor.",
        categories: ["Developer Tools"],
        privacy: "ssh connects to the host that you pick.",
        links: { ssh: "https://www.openssh.com" },
        commands: [
            {
                id: "ssh.connect", title: "Connect", category: "SSH", icon: { symbol: "terminal" },
                args: { host: { kind: ["sshHost", "remoteProject"], ...question } },
                run: withHost((host) => cl.executeCommand("terminal.run", { cmd: ["ssh", host], title: `SSH: Connect to ${host}` })),
            },
            {
                // VS Code's Remote - SSH extension answers the authority.
                id: "ssh.connectInEditor", title: "Connect in Editor", category: "SSH", icon: { symbol: "network" },
                args: { host: { kind: "sshHost", ...question } },
                run: withHost((host) => cl.executeCommand("editor.open", { remote: `ssh-remote+${host}` })),
            },
        ],
        sources: { ssh: { mode: "list", kinds: ["sshHost"], pickers: ["root"], rows } },
    }
}

module.exports = Object.assign(plugin, { readHosts })
