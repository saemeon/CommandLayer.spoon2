// The running processes, busiest first, read again every few seconds while the launcher shows them.

"use strict"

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
            name: command.slice(command.lastIndexOf("/") + 1) || command,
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

function plugin(cl) {
    let waiting = false
    /** @type {{ processes: ReturnType<typeof parseProcesses>, at: number } | null} */
    let last = null

    const seconds = () => Math.max(1, cl.setting("refreshSeconds"))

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

    async function send(signal, process) {
        // To kill, 0 and negative numbers mean whole groups of processes.
        if (!Number.isInteger(process?.pid) || process.pid <= 0) { cl.alert("No process to quit"); return }
        // The id can belong to another program by now.
        if (process.program) {
            const now = await cl.exec("/bin/ps", ["-o", "comm=", "-p", String(process.pid)])
            if (now.stdout.trim() !== process.program) { cl.alert(`${process.label} is no longer running`); return }
        }
        const result = await cl.exec("/bin/kill", [signal, String(process.pid)])
        if (result.code !== 0) cl.alert(`Could not quit ${process.label ?? process.pid}: ${result.stderr.split("\n")[0]}`)
    }

    const args = { process: { kind: "process", placeholder: "Which process" } }

    return {
        name: "processes", displayName: "Processes",
        description: "Lists the running processes, the busiest first, and keeps the list up to date. Quits a process or forces it to quit. The list comes from ps, and kill ends a process.",
        configuration: {
            refreshSeconds: { type: "number", default: 2, description: "Seconds between two reads while the processes are shown, at least 1." },
            limit: { type: "number", default: 50, description: "At most this many processes, the busiest." },
        },
        commands: [
            {
                id: "processes.quit", title: "Quit", category: "Process", icon: { symbol: "xmark" }, args,
                run: ({ process }) => send("-TERM", process),
            },
            {
                id: "processes.forceQuit", title: "Force Quit", category: "Process", icon: { symbol: "xmark.octagon" }, args,
                confirm: ({ process }) => `Force quit ${process?.label ?? "this process"}? Anything unsaved in it is lost.`,
                run: ({ process }) => send("-9", process),
            },
        ],
        sources: {
            processes: { mode: "list", kinds: ["process"], pickers: ["processes"], rows },
        },
        pickers: [{ name: "processes", description: "The running processes, busiest first, to look at or to end.", title: "Processes", prefix: "processes ", placeholder: "Processes, busiest first", empty: "No processes", order: "given" }],
    }
}

module.exports = Object.assign(plugin, { parseProcesses, measured })
