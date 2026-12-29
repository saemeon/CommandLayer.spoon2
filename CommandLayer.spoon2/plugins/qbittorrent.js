// The active downloads of qBittorrent, read again while the list is shown; a pick pauses or resumes
// one. It talks to qBittorrent's web interface through curl.

"use strict"

const panel = require("../lib/panel.js")

const SECONDS = 2
// The key is kept for the address, so that another address never gets it.
const KEYCHAIN = "CommandLayer qBittorrent"
// What qBittorrent gives as the time left when it does not know.
const UNKNOWN_ETA = 8640000

const STATES = {
    stoppedDL: "Paused", queuedDL: "Queued", stalledDL: "Waiting for peers", metaDL: "Getting the details",
    forcedMetaDL: "Getting the details", checkingDL: "Checking",
}

function sizeOf(bytes) {
    const units = ["B", "kB", "MB", "GB"]
    const at = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log10(Math.max(bytes, 1)) / 3)))
    const value = bytes / 1000 ** at
    return `${at && value < 10 ? value.toFixed(1) : Math.round(value)} ${units[at]}`
}

function timeOf(seconds) {
    if (seconds < 60) return "less than a minute left"
    const minutes = Math.round(seconds / 60)
    if (minutes < 60) return `${minutes} min left`
    const hours = Math.floor(minutes / 60)
    return hours < 48 ? `${hours} h ${minutes % 60} min left` : `${Math.round(hours / 24)} days left`
}

/** A download as a line: how far it is, how fast, and how long it still takes. */
function describe({ progress = 0, state, dlspeed = 0, eta = UNKNOWN_ETA }) {
    // Not 100 % while something is missing.
    const done = `${Math.floor(progress * 100)} %`
    if (STATES[state]) return `${done} · ${STATES[state]}`
    return [done, `${sizeOf(dlspeed)}/s`, eta < UNKNOWN_ETA && timeOf(eta)].filter(Boolean).join(" · ")
}

/** Options for curl's --config, which it reads from its input: a key in its arguments could be seen by other programs. */
const curlConfig = (options) => options.map(([name, value]) => `${name} = "${String(value).replace(/[\r\n]/g, "").replace(/["\\]/g, "\\$&")}"`).join("\n")

function plugin(cl) {
    /** @type {{ hash: string, name: string, state: string, progress?: number, dlspeed?: number, eta?: number }[]} */
    let downloads = []
    let problem = ""
    /** @type {{ address: string, key: string } | null} The key, once it was read */
    let known = null

    const address = () => cl.setting("address").trim().replace(/\/+$/, "")
    const isPaused = (download) => download.state === "stoppedDL"

    async function keyFor(where) {
        if (known?.address !== where) {
            const { code, stdout } = await cl.exec("/usr/bin/security", ["find-generic-password", "-s", KEYCHAIN, "-a", where, "-w"])
            known = { address: where, key: code === 0 ? stdout.trim() : "" }
        }
        return known.key
    }

    // Gives the text of the answer; what went wrong is thrown, in words for the person.
    async function call(path, data) {
        const where = address()
        const key = await keyFor(where)
        const input = curlConfig([
            ["url", `${where}/api/v2/${path}`], ["proto", "=http,https"], ["max-time", 5], ["write-out", "\\n%{http_code}"],
            ...(key ? [["header", `Authorization: Bearer ${key}`]] : []), ...(data ? [["data", data]] : []),
        ])
        const { code, stdout } = await cl.exec("/usr/bin/curl", ["--silent", "--globoff", "--config", "-"], { input })
        if (code !== 0) throw new Error(`No answer from ${where}`)
        const end = stdout.lastIndexOf("\n")
        const status = Number(stdout.slice(end + 1))
        if (status === 401 || status === 403) {
            // It may have been set meanwhile.
            known = null
            throw new Error(key ? "qBittorrent refused the API key" : "qBittorrent asks for an API key")
        }
        if (status < 200 || status > 299) throw new Error(`qBittorrent answered with the error ${status}`)
        return stdout.slice(0, end)
    }

    async function read() {
        if (!address()) { downloads = []; problem = "Set the address of qBittorrent in the settings first"; return }
        try {
            const answer = await call("torrents/info?filter=downloading&sort=added_on&reverse=true")
            let list
            try { list = JSON.parse(answer) } catch { /* another page */ }
            if (!Array.isArray(list)) throw new Error(`${address()} is not qBittorrent`)
            downloads = list.filter((each) => typeof each?.hash === "string")
            problem = ""
        } catch (error) {
            downloads = []
            problem = error.message
        }
    }

    async function pauseOrResume(download) {
        const paused = isPaused(download)
        try { await call(`torrents/${paused ? "start" : "stop"}`, `hashes=${encodeURIComponent(download.hash)}`) } catch (error) { cl.alert(error.message); return }
        // Shown at once; the next read says what it became.
        downloads = downloads.map((each) => each.hash === download.hash ? { ...each, state: paused ? "queuedDL" : "stoppedDL" } : each)
    }

    const open = () => cl.executeCommand("browser.open", { page: { url: address() } })
    // The person types the key into the Keychain's own question, so it is never in the launcher.
    const setApiKey = () => cl.executeCommand("terminal.run", { cmd: ["security", "add-generic-password", "-U", "-s", KEYCHAIN, "-a", address(), "-w"], title: "qBittorrent API Key" })

    const downloading = () => downloads.filter((each) => !isPaused(each))
    const parts = panel(cl, {
        name: "qbittorrent", title: "qBittorrent", prefix: "qbittorrent ", placeholder: "Pick a download to pause or resume it", every: SECONDS,
        description: "The active downloads with their progress and speed, read again every two seconds.",
        refresh: read,
        items: [
            panel.status({ id: "problem", label: "Not connected", icon: { symbol: "exclamationmark.triangle" }, when: () => problem !== "", get: () => problem }),
            panel.status({
                id: "speed", label: "Downloading", icon: { symbol: "arrow.down.circle" }, when: () => problem === "",
                get: () => downloading().length ? `${downloading().length} · ${sizeOf(downloading().reduce((sum, each) => sum + (each.dlspeed ?? 0), 0))}/s` : "Nothing",
            }),
            panel.each({
                id: "pauseOrResume", entries: () => downloads, key: (each) => each.hash, label: (each) => each.name ?? each.hash,
                value: describe, icon: (each) => ({ symbol: isPaused(each) ? "pause.fill" : "arrow.down" }), run: pauseOrResume,
            }),
        ],
    })

    return {
        name: "qbittorrent", displayName: "qBittorrent",
        description: "Lists the active downloads of qBittorrent with progress and speed. Pick one to pause or resume it. Needs its web interface, and an API key if that asks for a sign-in.",
        links: { qBittorrent: "https://www.qbittorrent.org" },
        configuration: {
            address: { type: "string", format: "uri", default: "", description: "Where the web interface of your qBittorrent is, such as http://localhost:8080. The key is not kept here but in macOS's Keychain, by the command Set API Key…." },
        },
        configurationDefaults: { "qbittorrent.enabled": false },
        commands: [
            ...parts.commands,
            { id: "qbittorrent.open", title: "Open the Web Interface", category: "qBittorrent", icon: { symbol: "globe" }, when: "qbittorrentAddress", run: open },
            { id: "qbittorrent.setApiKey", title: "Set API Key…", category: "qBittorrent", icon: { symbol: "key" }, when: "qbittorrentAddress", run: setApiKey },
        ],
        sources: parts.sources,
        pickers: parts.pickers,
        context: { qbittorrentAddress: () => address() !== "" },
    }
}

module.exports = Object.assign(plugin, { describe, curlConfig })
