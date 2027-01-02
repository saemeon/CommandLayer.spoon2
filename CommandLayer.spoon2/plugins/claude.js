/**
 * ```launcher
 * # The running sessions of Claude Code, those that wait for you first
 * type claude sessions
 * press return
 * press down
 * ```
 *
 * ## Changelog
 *
 * - 0.1.3 (2027-01-02): A session in your home folder shows `~`, as in other lists.
 * - 0.1.2 (2027-01-02): Also takes rows of other plugins that count as a folder.
 * - 0.1.1 (2027-01-02): When Claude Code cannot list its sessions, a row says why.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `claudeSession` (with `path`, `app`).
 * - Context keys: `claudeDesktop`.
 * - `claude.goToSession` with `{ session }`, `claude.newSession` with `{ place }`, `claude.ask` with `{ query }`.
 */

// Claude: the running sessions of Claude Code, a new one in a project, and questions, which open in
// Claude's app or in its command line tool. The conversation is theirs; nothing is shown here.

"use strict"

const { askCommand } = require("../lib/ask.js")
const { failedRow } = require("../lib/failed.js")
const { shortPath } = require("../lib/paths.js")

// Of a link's text the app keeps this many characters.
const LINK_MAX = 14000

// What a session does, as the person sees it, in the order that needs them first.
const STATES = { waiting: "Waiting for you", idle: "Ready", busy: "Working" }
const DESKTOP = "/Claude.app"

/**
 * The app that each process runs in, by its path, from `ps -axo pid=,ppid=,comm=`.
 * @param {string} text
 * @param {number[]} pids
 * @returns {Map<number, string>} Without those that run in no app, such as one started by a service
 */
function appsOf(text, pids) {
    const processes = new Map(text.split("\n").flatMap((line) => {
        const found = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line)
        return found ? [[Number(found[1]), { parent: Number(found[2]), path: found[3] }]] : []
    }))
    const apps = new Map()
    for (const pid of pids) {
        // The outermost app: a helper inside an app has a bundle of its own.
        for (let at = processes.get(pid); at; at = processes.get(at.parent)) {
            const app = /^(\/.*?\.app)\/Contents\//.exec(at.path)
            if (app) apps.set(pid, app[1])
        }
    }
    return apps
}

function plugin(cl) {
    const hasApp = () => cl.host.fs.exists(`/Applications${DESKTOP}`)

    // The app shows the text for the person to send. A terminal sends it at once, so there Claude gets
    // no tools: a selected text can come from anywhere.
    function ask(prompt) {
        if (cl.setting("openIn") === "app" && hasApp()) {
            if (prompt.length > LINK_MAX) { cl.alert(`The text is too long for Claude's app, which takes ${LINK_MAX} characters`); return undefined }
            return cl.executeCommand("system.open", { target: `claude://claude.ai/new?q=${encodeURIComponent(prompt)}`, title: "Ask Claude" })
        }
        return cl.executeCommand("terminal.run", { cmd: ["claude", "--tools", "", "--", prompt], target: cl.host.expand("~"), title: "Ask Claude" })
    }

    async function sessionRows() {
        const [listed, processes] = await Promise.all([cl.exec("claude", ["agents", "--json"]), cl.exec("/bin/ps", ["-axo", "pid=,ppid=,comm="])])
        if (listed.code !== 0) return [failedRow("The sessions could not be read", listed)]
        const order = Object.keys(STATES)
        let all
        // An older version prints no JSON, and runs something else.
        try { all = JSON.parse(listed.stdout) } catch { return [failedRow("The sessions could not be read", listed)] }
        const sessions = all.filter((session) => typeof session?.sessionId === "string")
        const apps = appsOf(processes.stdout, sessions.map((session) => session.pid))
        const rank = ({ status }) => order.indexOf(status) === -1 ? 0 : order.indexOf(status)
        return sessions.sort((a, b) => rank(a) - rank(b) || (b.startedAt ?? 0) - (a.startedAt ?? 0)).map(({ sessionId, name, cwd = "", status, pid, kind }) => {
            const app = apps.get(pid)
            const folder = shortPath(cwd, cl.host.home)
            return {
                kind: "claudeSession", id: sessionId, label: name || folder || sessionId, path: cwd, app, background: kind !== "interactive",
                description: [STATES[status] ?? status, folder, app?.slice(app.lastIndexOf("/") + 1, -4)].filter(Boolean).join(" · "),
                icon: { symbol: status === "busy" ? "ellipsis.circle" : "bubble.left" }, command: "claude.goToSession",
            }
        })
    }

    function goToSession({ session }) {
        // The app's own link to a session; it is not documented, but other tools use it as well.
        if (session.app?.endsWith(DESKTOP)) return cl.executeCommand("system.open", { target: `claude://resume?session=${encodeURIComponent(session.id)}&cwd=${encodeURIComponent(session.path)}`, title: session.label })
        // A terminal says nothing about its tabs, so it only comes to the front.
        if (session.app) return cl.executeCommand("system.open", { target: session.app, title: session.label })
        return cl.executeCommand("terminal.run", { cmd: ["claude", "agents"], target: session.path, title: "Claude Agents" })
    }

    return {
        name: "claude", displayName: "Claude", version: "0.1.3",
        description: "Asks Claude what you type, or what AI asks about a selected text: the question opens in Claude's app, or in a terminal with Claude Code. Lists the running sessions of Claude Code and goes to one, or starts a new one in a folder.",
        categories: ["AI"],
        privacy: "Your question goes to Anthropic, through Claude's app or Claude Code.",
        links: { "Claude Code": "https://code.claude.com/docs" },
        requires: ["claudeInstalled"],
        configuration: {
            openIn: {
                type: "string", enum: ["app", "terminal"], enumItemLabels: ["Claude's app", "Terminal"], default: "app",
                enumDescriptions: ["The question is filled in, and you send it.", "Claude Code starts with the question. It gets no tools there, so it only answers."],
                description: "Where a question opens. Without the app it is the terminal.",
            },
        },
        commands: [
            {
                id: "claude.goToSession", title: "Go to Session…", category: "Claude", icon: { symbol: "bubble.left" },
                args: { session: { kind: "claudeSession", placeholder: "Which session" } }, run: goToSession,
            },
            {
                id: "claude.newSession", title: "New Session…", category: "Claude", icon: { symbol: "plus" }, when: "claudeDesktop",
                args: { place: { kind: "folder", pick: "projects", placeholder: "In which project" } },
                run: ({ place }) => cl.executeCommand("system.open", { target: `claude://code/new?folder=${encodeURIComponent(cl.host.expand(place.path ?? place))}`, title: "New Claude Session" }),
            },
            askCommand({ name: "claude", displayName: "Claude", ask }),
        ],
        sources: { "claude.sessions": { mode: "list", kinds: ["claudeSession"], pickers: ["claude.sessions"], rows: sessionRows } },
        pickers: [{ name: "claude.sessions", title: "Claude Sessions", placeholder: "Go to a session", empty: "No session is running", order: "given", description: "The running sessions of Claude Code: those that wait for you first, then those that are ready, then those that work." }],
        context: {
            claudeInstalled: { title: "Claude Code or Claude's app", instant: true, get: () => hasApp() || cl.host.hasProgram("claude"), hint: "see claude.com/claude-code" },
            claudeDesktop: hasApp,
        },
    }
}

module.exports = Object.assign(plugin, { appsOf })
