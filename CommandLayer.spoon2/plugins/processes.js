// The running processes, busiest first, read again every few seconds while the launcher shows them.

"use strict"

/**
 * Reads the lines `ps -Ao pid=,pcpu=,rss=,comm=` prints, busiest first.
 * @param {string} stdout
 * @returns {{ pid: number, cpu: number, mb: number, name: string }[]} `name` is the last part of the program's path
 */
function parseProcesses(stdout) {
    const processes = []
    for (const line of stdout.split("\n")) {
        // ps writes the decimal sign of the locale it runs in: 45.1 or 45,1.
        const found = line.match(/^\s*(\d+)\s+(\d+(?:[.,]\d+)?)\s+(\d+)\s+(.*\S)\s*$/)
        if (!found) continue
        const [, pid, cpu, rss, command] = found
        processes.push({
            pid: Number(pid),
            cpu: Number(cpu.replace(",", ".")),
            mb: Math.floor(Number(rss) / 1024),
            name: command.slice(command.lastIndexOf("/") + 1) || command,
        })
    }
    return processes.sort((a, b) => b.cpu - a.cpu)
}

function plugin(cl) {
    let waiting = false

    // One timer at a time. It asks for new rows, and only rows that are shown read ps again,
    // so nothing runs behind a closed launcher or another picker.
    function readAgainLater() {
        if (waiting || !cl.isOpen()) return
        waiting = true
        cl.host.after(Math.max(1, cl.setting("refreshSeconds")), () => {
            waiting = false
            if (cl.isOpen()) cl.invalidate("processes")
        })
    }

    // The kernel keeps the rows on screen until these land.
    async function rows(query, ctx, signal) {
        const result = await cl.exec("/bin/ps", ["-Ao", "pid=,pcpu=,rss=,comm="], { signal })
        if (signal.aborted) return []
        readAgainLater()
        if (result.code !== 0) {
            cl.log("error", `ps: ${result.stderr}`)
            return []
        }
        return parseProcesses(result.stdout).slice(0, cl.setting("limit")).map(({ pid, cpu, mb, name }) => ({
            kind: "process", id: String(pid), label: name, pid,
            description: `${cpu.toFixed(1)}% CPU · ${mb} MB · pid ${pid}`,
            icon: { symbol: "waveform.path.ecg" },
        }))
    }

    async function send(signal, process) {
        // To kill, 0 and negative numbers mean whole groups of processes.
        if (!Number.isInteger(process?.pid) || process.pid <= 0) { cl.alert("No process to quit"); return }
        const result = await cl.exec("/bin/kill", [signal, String(process.pid)])
        if (result.code !== 0) cl.alert(`Could not quit ${process.label ?? process.pid}: ${result.stderr.split("\n")[0]}`)
    }

    const args = { process: { kind: "process", placeholder: "Which process" } }

    return {
        name: "processes",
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
        pickers: [{ name: "processes", title: "Processes", prefix: "processes ", placeholder: "Processes, busiest first", empty: "No processes", order: "given" }],
    }
}

module.exports = Object.assign(plugin, { parseProcesses })
