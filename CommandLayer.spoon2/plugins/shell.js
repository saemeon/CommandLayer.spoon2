// Runs a command line given as data: in a setting, in a keybinding's args, or by another plugin.

"use strict"

const { fill, asker, Left, shellQuote } = require("../lib/fill.js")

const lastLine = (text) => text.split("\n").filter((line) => line.trim() !== "").pop() ?? ""

const escapeHtml = (text) => text.replace(/[&<>]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[sign])
// A program that thinks it writes to a terminal colours its text.
const COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[\\d;?]*[A-Za-z]`, "g")
const plainText = (text) => text.replace(COLOUR, "")
const pageOf = (text) => `<!DOCTYPE html><meta charset="utf-8"><style>:root{color-scheme:light dark}body{margin:18px;font:13px/1.5 ui-monospace,monospace}pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}</style><pre>${escapeHtml(plainText(text))}</pre>`

function plugin(cl) {
    /**
     * @param {{ cmd: string | string[], title?: string, cwd?: string, output?: "alert" | "window", values?: Record<string, any> }} args
     *   A list runs as it is, with no shell; a text runs through `zsh -lc`. `${key}` is one of
     *   `values` or a context key, and `${input:…}` an answer: one element of a list as it is,
     *   one quoted word of a text.
     */
    async function run(args, ctx) {
        try {
            return await start(args, ctx)
        } catch (error) {
            // A question that was left runs nothing, and the commands after it neither.
            if (error instanceof Left) return { code: -1, stdout: "", stderr: "" }
            throw error
        }
    }

    /** @param {any} args */
    async function start({ cmd, title, cwd, output, values = {} }, ctx) {
        const read = (key) => Object.hasOwn(values, key) ? values[key] : cl.contextValue(ctx, key)
        const ask = asker(cl)
        let program
        let argv
        if (Array.isArray(cmd)) {
            const filled = []
            for (const element of cmd) filled.push(await fill(String(element), read, String, ask))
            program = filled[0]
            argv = filled.slice(1)
        } else if (typeof cmd === "string" && cmd.trim() !== "") {
            program = "/bin/zsh"
            argv = ["-lc", await fill(cmd, read, shellQuote, ask)]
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
        if (output === "window") {
            await cl.executeCommand("webview.open", { html: pageOf(result.stdout.trim() || "It said nothing."), title: name })
            return result
        }
        const said = lastLine(result.stdout)
        if (said) cl.alert(title ? `${title}: ${said}` : said)
        return result
    }

    // The person's own commands, each a row that runs `shell.run` with what the setting gives.
    function rows() {
        return cl.setting("commands").map((entry) => ({
            kind: "shellCommand", id: entry.title, label: entry.title, description: "Shell command",
            command: "shell.run", args: { cmd: entry.cmd, title: entry.title, cwd: entry.cwd, output: entry.output },
        }))
    }

    return {
        name: "shell", displayName: "Shell Commands",
        description: "Runs command lines. Each one that you name in the settings is a row in the launcher. Keys and other plugins can run one too. They run in the background, without a terminal window.",
        configuration: {
            commands: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "cmd"], properties: { title: { type: "string", description: "The name of the row." }, cmd: { description: "A text for zsh, or a list that is run as it is.", type: ["string", "array"], minItems: 1, items: { type: "string" }, editPresentation: "multilineText" }, cwd: { type: "string", description: "The folder it runs in." },
                output: { type: "string", enum: ["alert", "window"], default: "alert", enumDescriptions: ["Its last line, for a moment.", "All of it, in a window."], description: "How what it says is shown." },
            } }, default: [], description: "Your own commands. ${key} in cmd is a context key, such as ${selectedText}; ${input:Which branch} asks you for a text and ${pick:one,two} for a choice." },
        },
        commands: [{ id: "shell.run", run }],
        sources: { "shell.commands": { mode: "list", pickers: ["root"], rows } },
    }
}

module.exports = plugin
