// Runs a command line given as data: in a setting, in a keybinding's args, or by another plugin.

"use strict"

const { fill, shellQuote } = require("../lib/fill.js")

const lastLine = (text) => text.split("\n").filter((line) => line.trim() !== "").pop() ?? ""

function plugin(cl) {
    const reported = new Set()

    /**
     * @param {{ cmd: string | string[], title?: string, cwd?: string }} args A list runs as it is,
     *   with no shell; a text runs through `zsh -lc`. `${key}` is a context key: one element of
     *   a list as it is, one quoted word of a text.
     */
    async function run({ cmd, title, cwd }, ctx) {
        const read = (key) => cl.contextValue(ctx, key)
        let program
        let argv
        if (Array.isArray(cmd)) {
            const filled = []
            for (const element of cmd) filled.push(await fill(String(element), read))
            program = filled[0]
            argv = filled.slice(1)
        } else if (typeof cmd === "string" && cmd.trim() !== "") {
            program = "/bin/zsh"
            argv = ["-lc", await fill(cmd, read, shellQuote)]
        }
        const name = title ?? (Array.isArray(cmd) ? cmd[0] : String(cmd ?? "").trim().split(/\s+/)[0]) ?? ""
        if (!program) {
            cl.alert("Shell: there is no command to run")
            return undefined
        }
        const result = await cl.exec(program, argv, cwd ? { cwd: cl.host.expand ? cl.host.expand(cwd) : cwd } : {})
        if (result.code !== 0) {
            cl.alert(`Failed: ${name}`)
            cl.log("error", `${[program, ...argv].join(" ")}: ${result.stderr}`)
            return result
        }
        const said = lastLine(result.stdout)
        if (said) cl.alert(title ? `${title}: ${said}` : said)
        return result
    }

    // The person's own commands, each a row that runs `shell.run` with what the setting gives.
    function rows() {
        const made = []
        for (const [index, entry] of cl.setting("commands").entries()) {
            const fine = typeof entry?.title === "string" && entry.title !== ""
                && (Array.isArray(entry.cmd) ? entry.cmd.length > 0 : typeof entry.cmd === "string" && entry.cmd.trim() !== "")
            if (!fine) {
                const message = `shell.commands, entry ${index + 1}: needs a title and a cmd (a text or a list)`
                if (!reported.has(message)) cl.problem(message)
                reported.add(message)
                continue
            }
            made.push({
                kind: "shellCommand", id: entry.title, label: entry.title, description: "Shell command",
                command: "shell.run", args: { cmd: entry.cmd, title: entry.title, cwd: entry.cwd },
            })
        }
        return made
    }

    return {
        name: "shell", displayName: "Shell Commands",
        description: "Runs command lines. Each one that you name in the settings is a row in the launcher. Keys and other plugins can run one too. They run in the background, without a terminal window.",
        configuration: {
            commands: { type: "array", items: { type: "object", required: ["title", "cmd"], properties: { title: { type: "string" }, cmd: { type: ["string", "array"], editPresentation: "multilineText" }, cwd: { type: "string" } } }, default: [], description: "Your own commands, each { title, cmd, cwd }. cmd is a text for zsh or a list run as it is; ${key} is a context key." },
        },
        commands: [{ id: "shell.run", run }],
        sources: { "shell.commands": { mode: "list", pickers: ["root"], rows } },
    }
}

module.exports = plugin
