// Zellij's sessions: a pick goes to the window that shows one, or attaches in the terminal.

"use strict"

const TITLE = "Zellij"
const WEZTERM = "com.github.wez.wezterm"
// A session that hangs must not hold up the list.
const CLIENTS_SECONDS = 2
const SECONDS = { s: 1, m: 60, h: 3600, day: 86400, month: 2630016, year: 31557600 }

const secondsOf = (age) => [...age.matchAll(/(\d+)\s*(year|month|day|h|m|s)/g)].reduce((sum, [, count, unit]) => sum + Number(count) * SECONDS[unit], 0)

/**
 * Reads what `zellij list-sessions --no-formatting` prints. A name can have spaces and brackets.
 * @param {string} stdout
 * @returns {{ name: string, age: string, exited: boolean }[]} The running ones first, the latest of each first
 */
function parseSessions(stdout) {
    const sessions = stdout.split("\n").flatMap((line) => {
        const [, name, age, exited] = /^(.+) \[Created (.+?) ago\] ?(\(EXITED[^()]*\))?(?:\(current\))?\s*$/.exec(line) ?? []
        return name ? [{ name, age, exited: Boolean(exited) }] : []
    })
    return sessions.sort((a, b) => Number(a.exited) - Number(b.exited) || secondsOf(a.age) - secondsOf(b.age) || a.name.localeCompare(b.name))
}

/**
 * Reads which process is connected to which socket with a path, from `lsof -F pdn` of Unix sockets.
 * The server has the path, and a client has the address of the server's socket.
 * @param {string} stdout
 * @returns {{ pid: string, path: string }[]} Without a process that is connected to several
 */
function parseClients(stdout) {
    const paths = new Map()
    const peers = []
    let pid = ""
    let device = ""
    for (const line of stdout.split("\n")) {
        const value = line.slice(1)
        if (line[0] === "p") pid = value
        else if (line[0] === "d") device = value
        else if (line[0] === "n" && value.startsWith("->")) peers.push({ pid, peer: value.slice(2) })
        else if (line[0] === "n" && value.startsWith("/")) paths.set(device, value)
    }
    /** @type {Map<string, Set<string>>} */
    const found = new Map()
    for (const { pid: client, peer } of peers) {
        if (paths.has(peer)) found.set(client, (found.get(client) ?? new Set()).add(paths.get(peer)))
    }
    return [...found].filter(([, each]) => each.size === 1).map(([client, each]) => ({ pid: client, path: [...each][0] }))
}

function plugin(cl) {
    /** @type {ReturnType<typeof parseSessions>} */
    let sessions = []

    const nameOf = (session) => session?.id ?? session
    const lastLine = ({ code, stdout, stderr }) => (stderr.trim() || stdout.trim()).split("\n").pop() || `zellij ended with ${code}`

    /** @returns {Promise<string | null>} What went wrong, or null */
    async function read() {
        const result = await cl.exec("zellij", ["list-sessions", "--no-formatting"])
        sessions = result.code === 0 ? parseSessions(result.stdout) : []
        return result.code === 0 || /no active zellij sessions/i.test(result.stdout + result.stderr) ? null : lastLine(result)
    }

    // The first line is a heading, each other one is a terminal that shows the session.
    async function stateOf({ name, exited }) {
        if (exited) return "Exited, a pick brings it back"
        const late = new Promise((resolve) => { cl.host.after(CLIENTS_SECONDS, () => resolve(null)) })
        const result = await Promise.race([cl.exec("zellij", [`--session=${name}`, "action", "list-clients"]), late])
        if (result?.code !== 0) return "Running"
        return result.stdout.trim().split("\n").length > 1 ? "Attached" : "Detached"
    }

    async function rows() {
        const problem = await read()
        if (problem) return [{ label: "Zellij could not be read", description: problem, enabled: false, alwaysShow: true }]
        const states = await Promise.all(sessions.map(stateOf))
        return sessions.map(({ name, age, exited }, at) => ({
            kind: "zellijSession", id: name, label: name, exited, command: "zellij.openSession",
            args: { session: { kind: "zellijSession", id: name, label: name } },
            description: `${states[at]} · created ${age} ago`, icon: { symbol: exited ? "moon.zzz" : "rectangle.grid.2x2" },
        }))
    }

    // The name of a socket is a hash. Zellij keeps the session's name in its cache, in a folder
    // with the same hash.
    function sessionAt(path) {
        const [, version, hash] = /\/(contract_version_\d+)\/([^/]+)$/.exec(path) ?? []
        if (!hash) return null
        const text = cl.host.fs.read(`${cl.host.home}/Library/Caches/org.Zellij-Contributors.Zellij/${version}/session_info/${hash}/session-metadata.kdl`)
        const [, quoted] = /^name ("(?:[^"\\]|\\.)*")$/m.exec(text ?? "") ?? []
        try {
            return quoted ? JSON.parse(quoted) : null
        } catch {
            return null
        }
    }

    // Goes to the pane of WezTerm that shows the session. When any step finds nothing, the caller
    // attaches in a new window, which is right too.
    async function focus(name) {
        if (!cl.host.applications.isRunning(WEZTERM) || !cl.getCommands().some(({ id }) => id === "wezterm.focusTerminal")) return false
        const sockets = await cl.exec("/usr/sbin/lsof", ["-nP", "-w", "-a", "-U", "-c", "zellij", "-F", "pdn"])
        const pids = parseClients(sockets.stdout).filter(({ path }) => sessionAt(path) === name).map(({ pid }) => pid)
        if (!pids.length) return false
        const terminals = (await cl.exec("/bin/ps", ["-o", "tty=", "-p", pids.join(",")])).stdout.split("\n").map((each) => each.trim()).filter((each) => each.startsWith("tty"))
        return terminals.length > 0 && await cl.executeCommand("wezterm.focusTerminal", { terminals: terminals.map((each) => `/dev/${each}`) }) === true
    }

    // You leave a session by detaching or quitting, so its window has nothing to stay open for.
    const inTerminal = (title, args) => cl.executeCommand("terminal.run", { cmd: ["zellij", ...args], title, keepOpen: false })

    async function openSession({ session }) {
        const name = nameOf(session)
        const problem = await read()
        if (problem) { cl.alert(`${TITLE}: ${problem}`); return undefined }
        // `zellij attach` would take the start of another name too.
        const found = sessions.find((each) => each.name === name)
        if (!found) { cl.alert(`${TITLE}: there is no session ${name}`); return undefined }
        if (!found.exited && await focus(name)) return undefined
        if (!name.startsWith("-")) return inTerminal(`Session ${name}`, ["attach", name])
        // `zellij attach` takes no name with a leading dash, and this way would put an empty
        // session in the place of an exited one.
        if (found.exited) { cl.alert(`${TITLE} cannot bring back a session whose name starts with a dash`); return undefined }
        return inTerminal(`Session ${name}`, ["options", `--session-name=${name}`, "--attach-to-session=true"])
    }

    function refusal(name) {
        if (!name.trim()) return "A session needs a name"
        if (name.includes("/")) return "A name cannot have a slash"
        if (name.trim().startsWith("-")) return "A name cannot start with a dash, as Zellij could not bring the session back"
        return sessions.some((each) => each.name === name.trim()) ? "There is a session with this name" : null
    }

    async function newSession({ query }) {
        const name = query.trim()
        await read()
        const reason = refusal(name)
        if (reason) { cl.alert(`${TITLE}: ${reason}`); return undefined }
        return inTerminal(`New session ${name}`, [`--session=${name}`])
    }

    async function end(session, verb, done) {
        const name = nameOf(session)
        const result = await cl.exec("zellij", [verb, "--", name])
        cl.alert(result.code === 0 ? `${name} is ${done}` : `${TITLE}: ${lastLine(result)}`)
        cl.invalidate("zellij.sessions")
        return result
    }

    const SESSION = { kind: "zellijSession", placeholder: "Which session", empty: "No sessions" }

    return {
        name: "zellij", displayName: TITLE,
        description: "Lists the sessions of Zellij, which splits a terminal into panes and keeps them when you leave. Goes to a session, makes a new one, and kills or deletes one. Uses Zellij's command line tool, in the terminal that you chose.",
        links: { Zellij: "https://zellij.dev" },
        requires: ["zellijInstalled"],
        context: { zellijInstalled: { title: "Zellij", instant: true, get: () => cl.host.hasProgram("zellij"), hint: "brew install zellij" } },
        commands: [
            { id: "zellij.openSession", title: "Go to Session…", category: TITLE, icon: { symbol: "rectangle.grid.2x2" }, args: { session: SESSION }, run: openSession },
            {
                id: "zellij.newSession", title: "New Session ${query}", category: TITLE, icon: { symbol: "plus.rectangle" },
                args: { query: { text: true, placeholder: "Name of the session", validate: refusal } }, run: newSession,
            },
            {
                id: "zellij.killSession", title: "Kill Session…", category: TITLE, icon: { symbol: "xmark.circle" }, palette: false,
                args: { session: { ...SESSION, when: "!exited" } }, run: ({ session }) => end(session, "kill-session", "killed"),
                confirm: ({ session }) => `Kill the session ${nameOf(session)}? What runs in it ends.`,
            },
            {
                // Without --force, zellij refuses one that was started meanwhile.
                id: "zellij.deleteSession", title: "Delete Session…", category: TITLE, icon: { symbol: "trash" }, palette: false,
                args: { session: { ...SESSION, when: "exited" } }, run: ({ session }) => end(session, "delete-session", "deleted"),
                confirm: ({ session }) => `Delete the session ${nameOf(session)}? It cannot be brought back.`,
            },
        ],
        sources: { "zellij.sessions": { mode: "list", kinds: ["zellijSession"], pickers: ["zellij"], rows } },
        pickers: [{ name: "zellij", title: "Zellij Sessions", description: "The sessions of Zellij, the running ones first.", prefix: "zellij ", placeholder: "Go to a session", empty: "No sessions", order: "given" }],
    }
}

module.exports = Object.assign(plugin, { parseSessions, parseClients })
