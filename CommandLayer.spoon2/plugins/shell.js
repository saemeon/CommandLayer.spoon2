/**
 * Name a command line in the settings, and it is a row that runs it. It can also fill a list:
 *
 * ```launcher
 * # Type papers, and each line that a command prints is a row
 * type papers bees
 * press down
 * ```
 *
 * ```json
 * "shell.commands": [
 *     { "title": "Flush DNS", "cmd": "dscacheutil -flushcache" },
 *     { "title": "Count Words", "cmd": "echo ${selectedText} | wc -w" },
 *     { "title": "Disk Usage", "cmd": "du -sh ~/${pick:Desktop,Documents,Downloads}/*", "output": "window" },
 *     { "title": "Look Up a Host", "cmd": "dig +short ${input:Which host}", "output": "window" }
 * ]
 * ```
 *
 * - A [placeholder](../configure/entries.md#placeholders) is written as one quoted word, so that no text can run as a command. Do not put quotes around it. Inside quotes, backticks, a comment, `$((…))` or a here-document the command does not run, and the launcher says so.
 * - `cmd` can also be a list: a program and its arguments, which no shell reads. Then a placeholder is put in as it is. So never put one into code, as in `["python3", "-c", "…"]`, `["osascript", "-e", "…"]` or the line for `ssh`: its text could run there. Give it as one more argument, which the code reads.
 * - `output`: `"alert"` shows the last line for a moment, `"window"` all of it. When the command fails, the last line of its error is shown.
 *
 * A command with more than one question asks them together, in a small window. `return` runs it, `escape` leaves it. `"form.enabled": false` asks one after the other in the launcher.
 *
 * ## Lists from a command line
 *
 * Each line that the command prints is a row.
 *
 * ```json
 * "shell.lists": [
 *     { "title": "Papers", "cmd": "ls -d ~/Papers/*.pdf", "prefix": "papers " },
 *     { "title": "Branches", "cmd": "git branch --format='%(refname:short)'", "cwd": "~/Code/site",
 *       "command": "shell.run", "args": { "cmd": "git -C ~/Code/site switch ${line}" } }
 * ]
 * ```
 *
 * - Pick Papers in the launcher and its rows appear, or type `papers ` and a part of a name.
 * - A row that is a file or a folder has the commands on one with `cmd+k`. `return` opens a file, a folder or a web address, and copies any other text.
 * - `command` and `args` run something else with the row. `${line}` is the row's line. In a `cmd` it is one quoted word. `args` can also ask, with `${input:Name}`; the `cmd` of the list cannot, as it also runs while you type.
 * - A key opens a list with `"command": "shell.pickFromList", "args": { "list": "Papers" }`.
 * - A list has 1000 rows at most.
 *
 * ## Changelog
 *
 * - 0.2.1 (2027-01-02): When a command line fails, the message has the last line of the error.
 * - 0.2.0 (2027-01-02): The `args` of a list can ask a question. One in its `cmd` is a problem that is shown.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `shellCommand`, `shellList`, `shellLine` (with `text`).
 * - `shell.pickFromList` with `{ list, line }`, a list of `shell.lists` by its title; `shell.run` with `{ cmd, title, cwd, output, values }`: a list runs as it is, a text through `zsh -lc`; `output: "window"` shows all of it.
 */

// Runs a command line given as data: in a setting, in a keybinding's args, or by another plugin.

"use strict"

const { fill, fillArgs, fillShell, asker, keysOf, questionsOf, Left } = require("../lib/fill.js")
const { page, escapeHtml } = require("../lib/html.js")
const { reasonOf } = require("../lib/failed.js")

// The element after `zsh -c` is a command line too, so a value in it is one quoted word.
const isLine = (cmd, index) => index > 1 && /(^|\/)(ba|da|k|z)?sh$/.test(String(cmd[0])) && /^-[a-z]*c$/.test(String(cmd[index - 1]))

const lastLine = (text) => text.split("\n").filter((line) => line.trim() !== "").pop() ?? ""

// A program that thinks it writes to a terminal colours its text.
const COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[\\d;?]*[A-Za-z]`, "g")
// More rows than anyone reads.
const MOST_LINES = 1000
// How long what a command line said is used again while a person types after a prefix.
const FRESH_MS = 5000
const pageOf = (text) => page(`<pre>${escapeHtml(text.replace(COLOUR, ""))}</pre>`)

function plugin(cl) {
    /**
     * @param {{ cmd: string | string[], title?: string, cwd?: string, output?: "alert" | "window", values?: Record<string, any> }} args
     *   A list runs as it is, with no shell; a text runs through `zsh -lc`. `${key}` is one of
     *   `values` or a context key, and `${input:…}` an answer: one element of a list as it is,
     *   one quoted word of a text and of the line after `zsh -c`.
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
        const ask = asker(cl, title)
        let program
        let argv
        if (Array.isArray(cmd)) {
            // What is in front changes with the first question, so everything is read before, and asked at once.
            const all = cmd.join("\n")
            for (const key of keysOf(all)) await read(key)
            const questions = questionsOf(all)
            const answers = questions.length ? await ask(questions) : {}
            const filled = []
            for (const [index, element] of cmd.entries()) filled.push(isLine(cmd, index) ? await fillShell(String(element), read, async () => answers) : await fill(String(element), read, String, async () => answers))
            program = filled[0]
            argv = filled.slice(1)
        } else if (typeof cmd === "string" && cmd.trim() !== "") {
            program = "/bin/zsh"
            argv = ["-lc", await fillShell(cmd, read, ask)]
        }
        const name = title ?? (Array.isArray(cmd) ? cmd[0] : String(cmd ?? "").trim().split(/\s+/)[0]) ?? ""
        if (!program) {
            cl.alert("Shell: there is no command to run")
            return undefined
        }
        const result = await cl.exec(program, argv, cwd ? { cwd: cl.host.expand ? cl.host.expand(cwd) : cwd } : {})
        if (result.code !== 0) {
            cl.alert(`Failed: ${name}\n${reasonOf(result)}`)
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

    // ----- lists: each line that a command line prints is a row -----

    /** @type {Map<string, { at: number, lines: Promise<string[]> }>} */
    const said = new Map()

    async function linesOf({ title, cmd, cwd }, ctx, signal) {
        const line = await fillShell(cmd, (key) => cl.contextValue(ctx, key), () => { throw new Error("the command line of a list cannot ask a question") })
        const { code, stdout, stderr } = await cl.exec("/bin/zsh", ["-lc", line], { signal, ...(cwd ? { cwd: cl.host.expand(cwd) } : {}) })
        if (signal?.aborted) return []
        const lines = [...new Set(stdout.replace(COLOUR, "").split("\n").map((each) => each.trim()).filter(Boolean))].slice(0, MOST_LINES)
        // `ls` with one missing file still lists the others.
        if (code !== 0 && !lines.length) {
            cl.alert(`Failed: ${title}`)
            cl.log("error", `${title}: ${stderr}`)
        }
        return lines
    }

    // A path is a file or folder with its actions, anything else a text.
    function lineRow(line) {
        const path = /^~?\//.test(line) ? cl.host.expand(line).replace(/(.)\/$/, "$1") : ""
        if (!path || !cl.host.fs.exists(path)) return { kind: "shellLine", id: line, text: line, label: line }
        return { kind: cl.host.fs.isDirectory(path) ? "folder" : "file", id: path, path, label: path.slice(path.lastIndexOf("/") + 1) || path, description: line, icon: { file: path } }
    }

    // A list is read again while a person types, so its command line cannot ask.
    const asks = ({ cmd }) => questionsOf(cmd).length > 0
    const lists = () => cl.setting("lists").filter((entry) => !asks(entry))
    const listNamed = (list) => lists().find(({ title }) => title === (list?.id ?? list))
    const listRows = () => lists().map(({ title }) => ({
        kind: "shellList", id: title, label: title, description: "List of a shell command", icon: { symbol: "list.bullet" }, command: "shell.pickFromList",
    }))

    async function rowsOfList(query, ctx, signal, { list }) {
        const entry = listNamed(list)
        if (!entry) { cl.alert(`There is no list "${list?.id ?? list ?? ""}" in shell.lists`); return [] }
        return (await linesOf(entry, ctx, signal)).map(lineRow)
    }

    // The prefix of a list with a text after it: its rows with all the words, in the first list.
    async function prefixRows(query, ctx) {
        const entry = lists().find(({ prefix }) => prefix && query.startsWith(prefix))
        if (!entry) return []
        let last = said.get(entry.title)
        if (!last || cl.host.now() - last.at > FRESH_MS) said.set(entry.title, last = { at: cl.host.now(), lines: linesOf(entry, ctx) })
        const typed = query.slice(entry.prefix.length).toLowerCase().split(/\s+/)
        return (await last.lines).filter((line) => typed.every((word) => line.toLowerCase().includes(word)))
            .map((line) => { const row = lineRow(line); return { ...row, first: true, command: "shell.pickFromList", args: { list: entry.title, line: row } } })
    }

    async function pickFromList({ list, line }, ctx) {
        const entry = listNamed(list)
        const text = typeof line === "string" ? line : line.path ?? line.text
        if (!entry?.command) return cl.executeCommand(...(line.path || /^https?:/i.test(text) ? ["system.open", { target: text }] : ["system.copy", { text }]))
        const values = { line: text }
        const read = (key) => Object.hasOwn(values, key) ? values[key] : cl.contextValue(ctx, key)
        try {
            return await cl.executeCommand(entry.command, await fillArgs(entry.command, entry.args ?? {}, values, read, asker(cl, entry.title)))
        } catch (error) {
            if (error instanceof Left) return undefined
            throw error
        }
    }

    cl.host.after?.(0, () => {
        if (cl.setting("enabled") !== true) return
        for (const entry of cl.setting("lists").filter(asks)) cl.problem(`shell.lists: "${entry.title}" asks a question in cmd, which also runs while you type, so it was left out. A question works in args`)
    })

    return {
        name: "shell", displayName: "Shell Commands", version: "0.2.1",
        description: "Puts your own command lines into the launcher. Each one that you name in the settings is a row that runs, or a list of the lines it prints. They run in the background, without a terminal window.",
        categories: ["Your Own Entries"],
        configuration: {
            commands: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "cmd"], properties: { title: { type: "string", description: "The name of the row." }, cmd: { description: "A text for zsh, or a list that is run as it is.", type: ["string", "array"], minItems: 1, items: { type: "string" }, editPresentation: "multilineText" }, cwd: { type: "string", description: "The folder it runs in." },
                output: { type: "string", enum: ["alert", "window"], default: "alert", enumDescriptions: ["Its last line, for a moment.", "All of it, in a window."], description: "How what it says is shown." },
            } }, default: [], description: "Your own commands. ${key} in cmd is a context key, such as ${selectedText} or ${clipboard}, and is one quoted word, so put no quotes around it; ${date} is today; ${input:Which branch} asks you for a text and ${pick:one,two} for a choice." },
            lists: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "cmd"], properties: {
                title: { type: "string", description: "The name of the list." }, cmd: { type: "string", description: "A text for zsh. Each line that it prints is a row.", editPresentation: "multilineText" }, cwd: { type: "string", description: "The folder it runs in." },
                prefix: { type: "string", description: "Typed first, it shows the rows of the list. A word ends with a space." },
                command: { type: "string", format: "command", description: "The command that a picked row runs. Without one, a file, folder or address opens and another text is copied." },
                args: { type: "object", description: "What command gets. ${line} is the picked line, and ${input:Name} asks you for a text." },
            } }, default: [], description: "Lists of your own, each from a command line such as ls -d ~/Papers/*.pdf." },
        },
        commands: [
            { id: "shell.run", run },
            { id: "shell.pickFromList", run: pickFromList, args: { list: { kind: "shellList", pick: "shell.lists" }, line: { kind: ["shellLine", "file", "folder"], pick: "shell.list", placeholder: "Pick a row", empty: "The command printed nothing" } } },
        ],
        sources: {
            "shell.commands": { mode: "list", pickers: ["root"], rows },
            "shell.lists": { mode: "list", pickers: ["root"], rows: listRows },
            "shell.list": { mode: "list", rows: rowsOfList },
            "shell.prefix": { mode: "search", pickers: ["root"], rows: prefixRows },
        },
    }
}

module.exports = plugin
