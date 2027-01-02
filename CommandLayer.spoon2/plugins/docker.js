/**
 * **Docker Containers** lists your containers, the running ones first. Pick one to start, stop or restart it, to read its logs or to open a shell in it. The logs and the shell open in your [terminal](terminal.md). One with a published port can also be opened in the browser. Remove asks first, and is there only for a stopped container.
 *
 * ```launcher
 * # A container is found in the list, and its commands follow
 * type docker
 * press return
 * press cmd+k
 * ```
 *
 * It works with OrbStack, Docker Desktop and any other app that brings the `docker` command. That app has to run.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `container` (with `state`, `addresses`).
 * - `docker.start`, `docker.stop`, `docker.restart`, `docker.remove`, `docker.showLogs`, `docker.openShell`, `docker.openInBrowser`, `docker.copyId` with `{ container }`; on a row only, not in the palette.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// Docker's containers through its command line tool, whichever app runs Docker: OrbStack, Docker
// Desktop, Colima or another.

"use strict"

const { lastLine } = require("../lib/failed.js")

const TITLE = "Docker"
const LOG_LINES = "1000"
// An image has bash or only sh.
const SHELL = ["sh", "-c", "exec $(command -v bash || command -v sh)"]

const EVERYWHERE = ["0.0.0.0", "[::]", "::", "127.0.0.1", "[::1]"]

/**
 * Reads where the published ports of a container answer from what docker prints, such as
 * `0.0.0.0:8080->80/tcp, [::]:8080->80/tcp, 9000/tcp`.
 * @param {string} text
 * @returns {string[]} Such as `localhost:8080`, each once
 */
function parseAddresses(text) {
    const addresses = text.split(", ").flatMap((entry) => {
        const [, address, first, last] = /^(.+):(\d+)(?:-(\d+))?->.*\/tcp$/.exec(entry) ?? []
        if (!address) return []
        const name = EVERYWHERE.includes(address) ? "localhost" : address
        // Ports in a row are printed as 8080-8082.
        return Array.from({ length: Number(last ?? first) - Number(first) + 1 }, (_, at) => `${name}:${Number(first) + at}`)
    })
    return [...new Set(addresses)]
}

/**
 * Reads `docker ps --format json`, one object a line.
 * @param {string} stdout
 * @returns {{ id: string, name: string, image: string, state: string, status: string, addresses: string[] }[]} The running ones first
 */
function parseContainers(stdout) {
    const containers = stdout.split("\n").filter((line) => line.startsWith("{")).map((line) => {
        const { ID, Names, Image, State, Status, Ports } = JSON.parse(line)
        return { id: ID, name: Names, image: Image, state: State, status: Status, addresses: parseAddresses(Ports ?? "") }
    })
    return containers.sort((a, b) => Number(b.state === "running") - Number(a.state === "running"))
}

function plugin(cl) {
    const whyOf = ({ code, stderr }) => lastLine(stderr) || `docker ended with ${code}`
    const notice = (label, description) => [{ label, description, enabled: false, alwaysShow: true }]

    async function rows(query, ctx, signal) {
        const result = await cl.exec("docker", ["ps", "--all", "--format", "json"], { signal })
        if (signal?.aborted) return []
        if (result.code === 127) return notice("docker is not installed", "Install OrbStack or Docker Desktop")
        if (/cannot connect to the docker daemon|failed to connect to the docker api/i.test(result.stderr)) return notice("Docker is not running", "Start the app that runs it, such as OrbStack or Docker Desktop")
        if (result.code !== 0) return notice("Docker could not be read", whyOf(result))
        return parseContainers(result.stdout).map(({ id, name, image, state, status, addresses }) => ({
            kind: "container", id, label: name, state, addresses, isPublished: state === "running" && addresses.length > 0, keywords: [image],
            description: [status || state, image, addresses.join(", ")].filter(Boolean).join(" · "),
            icon: { symbol: state === "running" ? "shippingbox.fill" : "shippingbox" },
        }))
    }

    async function change({ container }, args, done) {
        const result = await cl.exec("docker", [...args, container.id])
        cl.alert(result.code === 0 ? `${container.label} ${done}` : `${TITLE}: ${whyOf(result)}`)
        cl.invalidate("docker")
        return result
    }

    async function openInBrowser({ container }) {
        const { addresses } = container
        const address = addresses.length > 1 ? await cl.executeCommand("quickOpen.input", { placeholder: "Which port", options: addresses }) : addresses[0]
        if (!address) return undefined
        const url = `http://${address}`
        return cl.executeCommand("browser.open", { page: { kind: "url", id: url, url, label: url } })
    }

    const inTerminal = (title, cmd) => cl.executeCommand("terminal.run", { cmd: ["docker", ...cmd], title })

    // Only on a row: as rows of the first list, Stop and Restart would be taken for the Mac's.
    const command = (id, title, symbol, condition, run, more = {}) => ({
        id: `docker.${id}`, title, category: TITLE, icon: { symbol }, palette: false,
        args: { container: { when: ["viewItem == 'container'", condition].filter(Boolean).join(" && "), placeholder: "Which container" } }, run, ...more,
    })
    const UP = "state =~ /^(running|paused|restarting)$/"
    const DOWN = "state =~ /^(created|exited|dead)$/"

    return {
        name: "docker", displayName: TITLE, version: "0.1.1",
        description: "Lists your Docker containers, the running ones first. Starts, stops and removes one, shows its logs, opens a shell in it or its page in the browser.",
        categories: ["Developer Tools"],
        links: { Docker: "https://docs.docker.com" },
        requires: ["dockerInstalled"],
        commands: [
            command("openInBrowser", "Open in Browser", "globe", "isPublished", openInBrowser),
            command("start", "Start", "play", DOWN, (values) => change(values, ["start"], "is started")),
            command("showLogs", "Show Logs", "doc.text", "", ({ container }) => inTerminal(`Logs of ${container.label}`, ["logs", "--follow", "--tail", LOG_LINES, container.id])),
            command("openShell", "Open a Shell", "terminal", "state == 'running'", ({ container }) => inTerminal(`Shell in ${container.label}`, ["exec", "-it", container.id, ...SHELL])),
            command("restart", "Restart", "arrow.clockwise", UP, (values) => change(values, ["restart"], "is restarted")),
            command("stop", "Stop", "stop", UP, (values) => change(values, ["stop"], "is stopped")),
            command("copyId", "Copy ID", "doc.on.doc", "", ({ container }) => cl.executeCommand("system.copy", { text: container.id })),
            // Without --force, docker refuses one that was started meanwhile.
            command("remove", "Remove…", "trash", DOWN, (values) => change(values, ["rm"], "is removed"), {
                confirm: ({ container }) => `Remove ${container.label}? What was written only inside it is lost.`,
            }),
        ],
        sources: { docker: { mode: "list", kinds: ["container"], pickers: ["docker"], rows } },
        pickers: [{ name: "docker", title: "Docker Containers", description: "Docker's containers, the running ones first, to start, stop or look into.", placeholder: "Search your containers", empty: "No containers", order: "given" }],
        context: {
            dockerInstalled: { title: "docker", instant: true, get: () => cl.host.hasProgram("docker"), hint: "brew install --cask orbstack, or Docker Desktop" },
        },
    }
}

module.exports = Object.assign(plugin, { parseAddresses, parseContainers })
