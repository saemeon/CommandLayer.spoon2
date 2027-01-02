/**
 * **Ports** lists the ports that your programs listen on. Pick one to quit its program or to open it in the browser.
 *
 * ```launcher
 * # The programs that use a port are found by its number
 * type ports
 * press return
 * type 300
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `process` (with `pid`, and `port` in the list of ports).
 * - `processes.quit`, `processes.forceQuit` with `{ process }`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// The running processes, busiest first, read again every few seconds while the launcher shows them.

"use strict"

const { nameOf } = require("../lib/paths.js")
const { firstLine } = require("../lib/failed.js")

const COLUMNS = "pid=,pcpu=,time=,rss=,comm="

// Two reads closer together than this measure little.
const SAMPLE_MS = 500

const byCpu = (a, b) => b.cpu - a.cpu
// ps writes the decimal sign of the locale it runs in: 45.1 or 45,1.
const number = (text) => Number(text.replace(",", "."))

/**
 * Reads the lines ps prints for COLUMNS, busiest first.
 * @param {string} stdout
 * @returns {{ pid: number, cpu: number, seconds: number, mb: number, name: string, command: string }[]} `seconds` is
 *   the CPU time used since the start, `name` the last part of the program's path
 */
function parseProcesses(stdout) {
    const processes = []
    for (const line of stdout.split("\n")) {
        const found = line.match(/^\s*(\d+)\s+(\d+(?:[.,]\d+)?)\s+([\d:]+(?:[.,]\d+)?)\s+(\d+)\s+(.*\S)\s*$/)
        if (!found) continue
        const [, pid, cpu, time, rss, command] = found
        processes.push({
            pid: Number(pid),
            cpu: number(cpu),
            seconds: time.split(":").reduce((sum, part) => sum * 60 + number(part), 0),
            mb: Math.floor(Number(rss) / 1024),
            name: nameOf(command),
            command,
        })
    }
    return processes.sort(byCpu)
}

/**
 * Works out the CPU use between two reads. What ps gives is an average over up to a minute; it
 * stays for a process that was not there before, or whose id another program has taken.
 * @param {ReturnType<typeof parseProcesses>} processes
 * @param {ReturnType<typeof parseProcesses>} before
 * @param {number} ms The time between the two
 * @returns {ReturnType<typeof parseProcesses>} Busiest first
 */
function measured(processes, before, ms) {
    const earlier = new Map(before.map((process) => [process.pid, process]))
    return processes.map((process) => {
        const was = earlier.get(process.pid)
        if (!was || was.command !== process.command || was.seconds > process.seconds) return process
        return { ...process, cpu: (process.seconds - was.seconds) / (ms / 1000) * 100 }
    }).sort(byCpu)
}

/**
 * Reads what `lsof -Fpcn` prints about the ports that programs listen on.
 * @param {string} stdout
 * @returns {{ port: number, pid: number, name: string, isLocal: boolean }[]} One for each program and
 *   port, by port. `isLocal`: only this Mac can connect
 */
function parsePorts(stdout) {
    const ports = new Map()
    let pid = 0
    let name = ""
    for (const line of stdout.split("\n")) {
        const value = line.slice(1)
        if (line[0] === "p") pid = Number(value)
        else if (line[0] === "c") name = value
        else if (line[0] === "n") {
            const [, address, port] = /^(.*):(\d+)$/.exec(value) ?? []
            if (!port) continue
            const isLocal = /^(127\.|\[::1\]$|localhost$)/.test(address)
            // A program has one line for each kind of address.
            const known = ports.get(`${pid}:${port}`)
            if (known) known.isLocal &&= isLocal
            else ports.set(`${pid}:${port}`, { port: Number(port), pid, name, isLocal })
        }
    }
    return [...ports.values()].sort((a, b) => a.port - b.port)
}

function plugin(cl) {
    let waiting = false
    /** @type {{ processes: ReturnType<typeof parseProcesses>, at: number } | null} */
    let last = null

    const seconds = () => cl.setting("refreshSeconds")

    // One timer at a time. It asks for new rows, and only rows that are shown read ps again,
    // so nothing runs behind a closed launcher or another picker.
    function readAgainLater() {
        if (waiting || !cl.isOpen()) return
        waiting = true
        cl.host.after(seconds(), () => {
            waiting = false
            if (cl.isOpen()) cl.invalidate("processes")
        })
    }

    // The kernel keeps the rows on screen until these land.
    async function rows(query, ctx, signal) {
        const result = await cl.exec("/bin/ps", ["-Ao", COLUMNS], { signal })
        if (signal.aborted) return []
        readAgainLater()
        if (result.code !== 0) {
            cl.log("error", `ps: ${result.stderr}`)
            return []
        }
        const read = parseProcesses(result.stdout)
        const at = cl.host.now()
        const age = last ? at - last.at : 0
        // A read of long ago would give an average over all that time.
        const processes = last && age >= SAMPLE_MS && age <= seconds() * 3000 ? measured(read, last.processes, age) : read
        if (!last || age >= SAMPLE_MS) last = { processes: read, at }
        return processes.slice(0, cl.setting("limit")).map(({ pid, cpu, mb, name, command }) => ({
            kind: "process", id: String(pid), label: name, pid, program: command,
            description: `${cpu.toFixed(1)}% CPU · ${mb} MB · pid ${pid}`,
            icon: { symbol: "waveform.path.ecg" },
        }))
    }

    // A port is listed as its process, so what ends a process ends what holds the port.
    async function portRows(query, ctx, signal) {
        const [{ stdout }, running] = await Promise.all([
            cl.exec("/usr/sbin/lsof", ["-nP", "-iTCP", "-sTCP:LISTEN", "-Fpcn"], { signal }), cl.exec("/bin/ps", ["-Ao", COLUMNS], { signal }),
        ])
        if (signal.aborted) return []
        // lsof cuts a long name.
        const programs = new Map(parseProcesses(running.stdout).map((process) => [process.pid, process]))
        return parsePorts(stdout).map(({ port, pid, name, isLocal }) => {
            const program = programs.get(pid)
            return {
                kind: "process", id: `${pid}:${port}`, label: `${program?.name ?? name} on port ${port}`, pid, port, program: program?.command,
                description: `${isLocal ? "Only from this Mac" : "Also from the network"} · pid ${pid}`, icon: { symbol: "network" },
            }
        })
    }

    async function send(signal, process) {
        // To kill, 0 and negative numbers mean whole groups of processes.
        if (!Number.isInteger(process?.pid) || process.pid <= 0) { cl.alert("No process to quit"); return }
        // The id can belong to another program by now.
        if (process.program) {
            const now = await cl.exec("/bin/ps", ["-o", "comm=", "-p", String(process.pid)])
            if (now.stdout.trim() !== process.program) { cl.alert(`${process.label} is no longer running`); return }
        }
        const result = await cl.exec("/bin/kill", [signal, String(process.pid)])
        if (result.code !== 0) cl.alert(`Could not quit ${process.label ?? process.pid}: ${firstLine(result.stderr)}`)
    }

    const sendAll = async (signal, processes) => { for (const process of processes) await send(signal, process) }

    const args = { process: { kind: "process", canPickMany: true, placeholder: "Which process" } }

    return {
        name: "processes", displayName: "Processes", version: "0.1.1",
        description: "Lists the running processes, the busiest first, and keeps the list up to date. Quits a process or forces it to quit. A second list shows which program listens on which port.",
        categories: ["Developer Tools", "The Mac"],
        configuration: {
            refreshSeconds: { type: "number", minimum: 1, default: 2, description: "Seconds between two reads while the processes are shown." },
            limit: { type: "integer", minimum: 1, default: 50, description: "At most this many processes, the busiest." },
        },
        commands: [
            {
                id: "processes.quit", title: "Quit", category: "Process", icon: { symbol: "xmark" }, args,
                run: ({ process: processes }) => sendAll("-TERM", processes),
            },
            {
                id: "processes.forceQuit", title: "Force Quit", category: "Process", icon: { symbol: "xmark.octagon" }, args,
                confirm: ({ process: processes }) => `Force quit ${processes.map(({ label }) => label ?? "this process").join(", ")}? Anything unsaved in ${processes.length > 1 ? "them" : "it"} is lost.`,
                run: ({ process: processes }) => sendAll("-9", processes),
            },
            {
                id: "processes.openPort", title: "Open in Browser", category: "Process", icon: { symbol: "globe" }, palette: false,
                args: { process: { kind: "process", when: "port" } },
                run: ({ process }) => { const url = `http://localhost:${process.port}`; return cl.executeCommand("browser.open", { page: { kind: "url", id: url, url, label: url } }) },
            },
        ],
        sources: {
            processes: { mode: "list", kinds: ["process"], pickers: ["processes"], rows },
            "processes.ports": { mode: "list", kinds: ["process"], pickers: ["processes.ports"], rows: portRows },
        },
        pickers: [
            { name: "processes", description: "The running processes, busiest first, to look at or to end.", title: "Processes", placeholder: "Processes, busiest first", empty: "No processes", order: "given" },
            { name: "processes.ports", description: "The ports that your programs listen on, to see which program holds one and to end it. Those of other users are missing.", title: "Ports", placeholder: "Which program uses a port", empty: "No program listens on a port", order: "given" },
        ],
    }
}

module.exports = Object.assign(plugin, { parseProcesses, parsePorts, measured })
