/**
 * **VPN Connections** lists the VPN connections of this Mac, with the connected ones first. Pick one to connect it, or to disconnect it when it is connected. The launcher then waits and tells you what came of it.
 *
 * ```launcher
 * # A VPN is connected from a list
 * type vpn
 * press return
 * press down
 * ```
 *
 * | Connection | In the list |
 * | --- | --- |
 * | L2TP and Cisco IPSec, made in System Settings | yes |
 * | Of an app, such as Proton VPN | yes, but the app decides whether another program can connect it |
 * | IKEv2, made in System Settings | no: macOS's tool `scutil` does not know it. Use System Settings > VPN |
 * | Tailscale | no: it has [a plugin of its own](tailscale.md). This list has it only when that plugin is off or the command `tailscale` is missing |
 *
 * If a connection of an app does not connect, connect it in the app: `cmd+k` has `Open Its App`. Proton VPN describes no way for other programs to connect it. An app can also connect again by itself after you disconnect. Turn that off in the app.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `vpnConnection` (with `connected`, `application`).
 * - `vpn.toggle`, `vpn.connect`, `vpn.disconnect` with `{ connection }` (an item or its id in `scutil --nc list`), `vpn.openApp` with an item.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// The VPN connections that macOS lists for programs, with `scutil --nc`: a pick connects one, or
// disconnects it.

"use strict"

const { waiting } = require("../lib/wait.js")
const { lastLine } = require("../lib/failed.js")

const TITLE = "VPN"
const SCUTIL = "/usr/sbin/scutil"
const SETTINGS = "System Settings > VPN"
const POLL_SECONDS = 0.5
// A server can take long, and macOS may be asking for a password meanwhile.
const LONGEST_SECONDS = 30
// So long a connection may stay as it was before it counts as refused.
const REFUSED_SECONDS = 5

const isUp = (state) => state === "Connected" || state === "Connecting"

/**
 * Reads what `scutil --nc list` prints, such as
 * `* (Disconnected)   <UUID> PPP --> L2TP       "Office"                         [PPP:L2TP]`.
 * @param {string} stdout
 * @returns {{ id: string, name: string, state: string, type: string, application?: string, enabled: boolean }[]}
 *   `application` is the bundle id of the app that the connection belongs to
 */
function parseConnections(stdout) {
    return stdout.split("\n").flatMap((line) => {
        const [, star, state, id, name, kind] = /^(\*?)\s*\(([^)]+)\)\s+([0-9A-F]{8}(?:-[0-9A-F]{4}){3}-[0-9A-F]{12})\s.*?"(.*)"\s+\[([^\]]*)\]\s*$/i.exec(line) ?? []
        if (!id) return []
        const [family, detail] = kind.split(":")
        // macOS's own types have such a name as well.
        const application = family === "VPN" && detail?.includes(".") && !detail.startsWith("com.apple.") ? detail : undefined
        return [{ id, name, state, type: application ? "VPN of an app" : detail || family, application, enabled: star === "*" }]
    })
}

function plugin(cl) {
    const idOf = (connection) => connection?.id ?? connection
    const wait = waiting(cl)

    async function read() {
        const { code, stdout, stderr } = await cl.exec(SCUTIL, ["--nc", "list"])
        if (code !== 0) throw new Error(stderr.trim() || `scutil ended with ${code}`)
        return parseConnections(stdout)
    }

    /**
     * Whether the plugin for Tailscale has this connection, and can work.
     * @param {{ application?: string }} connection
     */
    const isElsewhere = ({ application }) => application?.startsWith("io.tailscale.")
        && cl.host.hasProgram("tailscale") && cl.getCommands().some(({ id }) => id === "tailscale.up")

    async function rows() {
        const connections = (await read()).filter((each) => !isElsewhere(each))
        return connections
            .sort((a, b) => Number(isUp(b.state)) - Number(isUp(a.state)) || a.name.localeCompare(b.name))
            .map(({ id, name, state, type, application, enabled }) => ({
                kind: "vpnConnection", id, label: name, connected: isUp(state), application, command: "vpn.toggle",
                args: { connection: { kind: "vpnConnection", id, label: name } },
                description: [state === "Disconnected" ? "Not connected" : state, type, enabled ? null : `off in ${SETTINGS}`].filter(Boolean).join(" · "),
                icon: application ? { app: application } : { symbol: "network" },
            }))
    }

    /** @param {{ application?: string }} connection */
    const advice = ({ application }) => application ? `Do it in its app, which may have to allow it, or in ${SETTINGS}.` : `See ${SETTINGS}.`

    /**
     * Starts or stops a connection and waits for what comes of it, as scutil ends before that,
     * and not always by itself.
     * @param {any} connection An item or its id
     * @param {boolean} [connect] Without it, the other way round than it is
     */
    async function change(connection, connect) {
        const id = idOf(connection)
        const find = async () => (await read()).find((each) => each.id === id)
        const before = await find()
        // Without a service that it knows, scutil waits for ever.
        if (!before) { cl.alert(`${TITLE}: macOS has no such connection any more`); return }
        const { name } = before
        const up = connect ?? !isUp(before.state)
        const goal = up ? "Connected" : "Disconnected"
        const done = `${name} is ${goal.toLowerCase()}`
        if (before.state === goal) { cl.alert(done); return }

        cl.alert(`${up ? "Connecting" : "Disconnecting"} ${name}…`)
        let refusal = ""
        cl.exec(SCUTIL, ["--nc", up ? "start" : "stop", id]).then(({ code, stdout, stderr }) => {
            if (code !== 0) refusal = lastLine(stderr) || lastLine(stdout) || `scutil ended with ${code}`
        })
        let hasMoved = false
        for (let waited = POLL_SECONDS; waited <= LONGEST_SECONDS; waited += POLL_SECONDS) {
            await wait(POLL_SECONDS)
            const now = await find()
            if (now?.state === goal) { cl.alert(done); cl.invalidate("vpn.connections"); return }
            // It tried and fell back, or never began.
            const isBack = !now || isUp(now.state) !== up
            hasMoved ||= !isBack
            if (refusal || isBack && (hasMoved || waited >= REFUSED_SECONDS)) {
                cl.alert(`${name} did not ${up ? "connect" : "disconnect"}${refusal ? ` (${refusal})` : ""}. ${advice(before)}`)
                cl.invalidate("vpn.connections")
                return
            }
        }
        cl.alert(`${name} is still ${up ? "connecting" : "disconnecting"}. ${advice(before)}`)
        cl.invalidate("vpn.connections")
    }

    const command = (id, title, symbol, run, more = {}) => ({
        id: `vpn.${id}`, title, category: TITLE, icon: { symbol },
        args: { connection: { kind: "vpnConnection", placeholder: "Which connection", empty: "No VPN connections", ...more } }, run: ({ connection }) => run(connection),
    })

    return {
        name: "vpn", displayName: TITLE, version: "0.1.1",
        description: "Connects and disconnects the VPNs of this Mac, those of apps too. IKEv2 connections made in System Settings are missing, as macOS does not let other programs control them.",
        categories: ["The Mac"],
        commands: [
            command("toggle", "Connect or Disconnect…", "network", (connection) => change(connection)),
            command("connect", "Connect…", "network", (connection) => change(connection, true), { when: "!connected" }),
            command("disconnect", "Disconnect…", "xmark.circle", (connection) => change(connection, false), { when: "connected" }),
            {
                ...command("openApp", "Open Its App", "app", ({ application, label }) => cl.executeCommand("apps.open", { app: { kind: "app", id: application, label } }), { when: "application" }),
                palette: false,
            },
        ],
        sources: { "vpn.connections": { mode: "list", kinds: ["vpnConnection"], pickers: ["vpn"], rows } },
        pickers: [{ name: "vpn", title: "VPN Connections", description: "The VPN connections that macOS lets other programs control, connected ones first.", placeholder: "Connect or disconnect", empty: "No VPN connections", order: "given" }],
    }
}

module.exports = Object.assign(plugin, { parseConnections })
