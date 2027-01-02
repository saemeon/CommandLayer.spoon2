/**
 * A list can have the lines that a command prints as its rows:
 *
 * ```launcher
 * # Type papers, and each line that a command prints is a row
 * type papers bees
 * press down
 * ```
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
 * - In `cmd`, a [placeholder](../configure/entries.md#placeholders) is written as one quoted word, so that no text can run as a command. Do not put quotes around it. Inside quotes, backticks, a comment, `$((…))` or a here-document the command does not run, and the launcher says so.
 *
 * ### Rows with a title and an icon
 *
 * A program can also print JSON, with the names of Alfred's [script filters](https://www.alfredapp.com/help/workflows/inputs/script-filter/json/): an object with `items`, or one object on each line.
 *
 * ```text
 * {"title": "Fix the login", "subtitle": "#12, open", "arg": "https://example.com/issues/12"}
 * ```
 *
 * | Name | What it is |
 * |---|---|
 * | `title` | The name of the row. It is needed |
 * | `subtitle` | What stands beside the name |
 * | `arg` | What `${line}` stands for. Without one it is the title |
 * | `icon` | `{ "path": "…" }`, an image, from the folder `cwd`. With `"type": "fileicon"` it is the icon of that file |
 * | `match` | More words that find the row |
 * | `valid` | `false` for a row that cannot be picked |
 * | `uid` | What the launcher remembers the row by, if its title changes |
 * | `type` | `"file"` if `arg` is the path of a file. The row then has the commands on a file |
 *
 * `${line.subtitle}` and any other name of the row work in `args` too. What a picked row runs is only in your settings: a command in the JSON has no effect, as the program can pass on what comes from the web.
 *
 * ### Search while you type
 *
 * With `${query}` in `cmd`, the program gets the text that you type and finds the rows itself. It runs at each pause in your typing. These two lists find issues of GitHub, and then show the comments of the one you pick:
 *
 * ```json
 * "shell.lists": [
 *     { "title": "Issues", "prefix": "issues ", "cwd": "~/Code/site",
 *       "cmd": "gh issue list --search ${query} --json number,title --jq '.[] | {title, arg: .number}'",
 *       "command": "shell.pickFromList", "args": { "list": "Comments" } },
 *     { "title": "Comments", "cwd": "~/Code/site",
 *       "cmd": "gh issue view ${from} --json comments --jq '.comments[] | {title: .author.login, subtitle: .body, arg: .url}'" }
 * ]
 * ```
 *
 * ### A list that leads to another
 *
 * With `shell.pickFromList` as its `command`, a picked row opens the list that `args` names. There `${from}` is that row, in `cmd` and in `args`, and `${from.subtitle}` is a part of it. A list with `${from}` is not in the first list, as it needs that row.
 *
 * ## A command line that is a row of its own
 *
 * That is a [task](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html), in the file `tasks.json`, which `Open User Tasks` opens. The setting `shell.commands`, which had such command lines before, has ended. This is how you move an entry:
 *
 * ```jsonc
 * { "title": "Site Size", "cmd": "du -sh .", "cwd": "~/Code/site" }
 * ```
 *
 * is now in the list `tasks`:
 *
 * ```jsonc
 * { "label": "Site Size", "type": "shell", "command": "du -sh .", "options": { "cwd": "~/Code/site" }, "presentation": { "reveal": "never" } }
 * ```
 *
 * | In `shell.commands` | In the task |
 * |---|---|
 * | `title` | `label` |
 * | `cmd`, a text | `"type": "shell"` and `command` |
 * | `cmd`, a list | `"type": "process"`, the first text as `command` and the others as `args` |
 * | `cwd` | `"options": { "cwd": "…" }` |
 * | `"output": "alert"`, or none | `"presentation": { "reveal": "never" }` |
 * | `"output": "window"` | No `presentation`: a terminal shows all of it. For the window from before, see below |
 * | `${selectedText}`, `${clipboard}`, `${date}` and other placeholders | The same |
 * | `${input:Which host}` | `${input:host}`, with `{ "id": "host", "type": "promptString", "description": "Which host" }` in the list `inputs` of the file |
 * | `${pick:one,two}` | `${input:which}`, with `{ "id": "which", "type": "pickString", "description": "Which one", "options": ["one", "two"] }` in `inputs` |
 *
 * - The answer to a question goes into the command line as you typed it, as in VS Code. If it can have spaces, put quotes around `${input:host}`.
 * - With `${selectedText}`, `${file}` or `${url}`, a task is about such an item. If there is none, it asks for it or does not run.
 *
 * A window in place of the terminal is `shell.run`, as a task of the launcher:
 *
 * ```jsonc
 * { "label": "Disk Usage", "type": "commandLayer", "command": "shell.run", "args": { "cmd": "du -sh ~/Documents/*", "title": "Disk Usage", "output": "window" } }
 * ```
 *
 * With `"output": "copy"` all that the command prints is copied, and with `"paste"` it goes into the app in front:
 *
 * ```jsonc
 * { "label": "Paste a New ID", "type": "commandLayer", "command": "shell.run", "args": { "cmd": "uuidgen", "output": "paste" } }
 * ```
 *
 * `shell.run` also works with a key. Its `cmd` can be a text or a list: a program and its arguments, which no shell reads. In a list a placeholder is put in as it is. So never put one into code, as in `["python3", "-c", "…"]`, `["osascript", "-e", "…"]` or the line for `ssh`: its text could run there. Give it as one more argument, which the code reads. When the command asks more than one question, they are together in a small window. `"form.enabled": false` asks one after the other in the launcher.
 *
 * ## Changelog
 *
 * - 0.5.0 (2027-01-02): `shell.run` copies or pastes what the command prints, with `"output": "copy"` or `"paste"`.
 * - 0.4.1 (2027-01-02): No change for you: shared code.
 * - 0.4.0 (2027-01-02): The setting `shell.commands` has ended. Its entries are tasks now, and this page says how to move one.
 * - 0.3.1 (2027-01-02): A line of a list also has the commands for a text, such as Copy.
 * - 0.3.0 (2027-01-02): A list can have rows from JSON, search while you type with `${query}`, and lead to another list. One that fails says so in its place. `${line}` in the `cmd` of a list is a problem that is shown.
 * - 0.2.1 (2027-01-02): When a command line fails, the message has the last line of the error.
 * - 0.2.0 (2027-01-02): The `args` of a list can ask a question. One in its `cmd` is a problem that is shown.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `shellList`, `shellLine` (with `text`, and the JSON of the row as `fields`).
 * - `shell.pickFromList` with `{ list, line, from }`, a list of `shell.lists` by its title, and the row of the list before; `shell.run` with `{ cmd, title, cwd, output, values }`: a list runs as it is, a text through `zsh -lc`; `output: "window"` shows all of it, `"copy"` copies it and `"paste"` pastes it.
 */

// Runs a command line given as data: in a setting, in a keybinding's args, or by another plugin.

"use strict"

const { fill, fillArgs, fillShell, asker, keysOf, questionsOf, Left } = require("../lib/fill.js")
const { page, escapeHtml } = require("../lib/html.js")
const { failedRow, lastLine, reasonOf } = require("../lib/failed.js")
const { jsonRows } = require("../lib/jsonrows.js")
const { nameOf, withoutSlash } = require("../lib/paths.js")

// The element after `zsh -c` is a command line too, so a value in it is one quoted word.
const isLine = (cmd, index) => index > 1 && /(^|\/)(ba|da|k|z)?sh$/.test(String(cmd[0])) && /^-[a-z]*c$/.test(String(cmd[index - 1]))


// A program that thinks it writes to a terminal colours its text.
const COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[\\d;?]*[A-Za-z]`, "g")
// More rows than anyone reads.
const MOST_LINES = 1000
// How long what a command line said is used again while a person types after a prefix.
const FRESH_MS = 5000
// How long the typing has to pause before a list with `${query}` runs again.
const SEARCH_SECONDS = 0.2
const pageOf = (text) => page(`<pre>${escapeHtml(text.replace(COLOUR, ""))}</pre>`)

function plugin(cl) {
    /**
     * @param {{ cmd: string | string[], title?: string, cwd?: string, output?: "alert" | "window" | "copy" | "paste", values?: Record<string, any> }} args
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
        if (output === "copy" || output === "paste") {
            const text = result.stdout.replace(COLOUR, "").trimEnd()
            if (text) await cl.executeCommand(`system.${output}`, { text })
            else cl.alert(`${name} printed nothing`)
            return result
        }
        const said = lastLine(result.stdout)
        if (said) cl.alert(title ? `${title}: ${said}` : said)
        return result
    }

    // ----- lists: each line that a command line prints is a row -----

    /** @type {Map<string, { at: number, rows: Promise<any[]> }>} */
    const said = new Map()

    /** @param {any} entry @param {Record<string, any>} values The typed text as `query`, and the row of the list before as `from` */
    async function printedRows({ title, cmd, cwd }, values, ctx, signal = undefined) {
        const line = await fillShell(cmd, (key) => Object.hasOwn(values, key) ? values[key] : cl.contextValue(ctx, key), () => { throw new Error("the command line of a list cannot ask a question") })
        const { code, stdout, stderr } = await cl.exec("/bin/zsh", ["-lc", line], { signal, ...(cwd ? { cwd: cl.host.expand(cwd) } : {}) })
        if (signal?.aborted) return []
        const printed = stdout.replace(COLOUR, "")
        const found = jsonRows(printed)?.map((fields) => jsonRow(fields, cwd)) ?? [...new Set(printed.split("\n").map((each) => each.trim()).filter(Boolean))].map(lineRow)
        const rows = [...new Map(found.map((row) => /** @type {[string, any]} */ ([row.id, row]))).values()].slice(0, MOST_LINES)
        // `ls` with one missing file still lists the others.
        if (code !== 0 && !rows.length) {
            cl.log("error", `${title}: ${stderr}`)
            return [failedRow(`${title} could not be read`, { code, stdout, stderr })]
        }
        return rows
    }

    // A path is a file or folder with its actions, anything else a text.
    function lineRow(line) {
        const path = /^~?\//.test(line) ? withoutSlash(cl.host.expand(line)) : ""
        if (!path || !cl.host.fs.exists(path)) return { kind: "shellLine", id: line, text: line, label: line }
        return { kind: cl.host.fs.isDirectory(path) ? "folder" : "file", id: path, path, label: nameOf(path), description: line, icon: { file: path } }
    }

    /** A row that the program describes itself. Each part is taken by its name, so that it cannot say what the row runs. */
    function jsonRow(fields, cwd) {
        const { title, subtitle, text, icon, match, valid, uid, type } = fields
        /** @type {any} */
        const row = type === "file" ? lineRow(text) : { kind: "shellLine", text }
        const image = typeof icon?.path === "string" && icon.type !== "filetype" ? cl.host.expand(/^[/~]/.test(icon.path) ? icon.path : `${cwd ?? "~"}/${icon.path}`) : undefined
        return {
            ...row, id: typeof uid === "string" ? uid : `${title}\n${text}`, label: title, fields, enabled: valid !== false,
            // A title can say anything, so a file always shows where it is.
            description: [subtitle, row.path ?? (!subtitle && text !== title ? text : undefined)].filter(Boolean).join(" · "),
            ...(typeof match === "string" ? { keywords: [match] } : {}),
            ...(image ? { icon: icon.type === "fileicon" ? { file: image } : { path: image } } : {}),
        }
    }

    const uses = (entry, key) => keysOf(entry.cmd).includes(key)
    // Why a list cannot be read. It is read again while a person types, so its command line cannot ask.
    const wrongIn = (entry) => questionsOf(entry.cmd).length ? "asks a question in cmd, which also runs while you type, so it was left out. A question works in args"
        : uses(entry, "line") ? "has ${line} in cmd, which runs before there is a row, so it was left out. Write ${from} for the row of the list before, or use ${line} in args" : null
    const lists = () => cl.setting("lists").filter((entry) => !wrongIn(entry))
    const listNamed = (list) => lists().find(({ title }) => title === (list?.id ?? list))
    // One that needs the row of another list is opened from there only.
    const first = () => lists().filter((entry) => !uses(entry, "from"))
    const listRows = () => first().map(({ title }) => ({
        kind: "shellList", id: title, label: title, description: "List of a shell command", icon: { symbol: "list.bullet" }, command: "shell.pickFromList",
    }))

    async function rowsOfList(query, ctx, signal, { list, from }) {
        const entry = listNamed(list)
        if (!entry) { cl.alert(`There is no list "${list?.id ?? list ?? ""}" in shell.lists`); return [] }
        if (uses(entry, "from") && from === undefined) { cl.alert(`"${entry.title}" opens from a row of another list only`); return [] }
        return uses(entry, "query") ? [] : printedRows(entry, { from }, ctx, signal)
    }

    /** A list with `${query}` finds its rows itself, for each text. @param {string} query @param {any} ctx @param {any} signal @param {{ list: any, from?: any }} given */
    async function searchList(query, ctx, signal, { list, from }) {
        const entry = listNamed(list)
        if (!entry || !uses(entry, "query") || (from === undefined && uses(entry, "from"))) return []
        return !query.trim() ? [{ key: "shell:search", label: "Type what to look for", enabled: false }] : printedRows(entry, { query: query.trim(), from }, ctx, signal)
    }

    const byPrefix = (query, isSearch) => first().find((entry) => entry.prefix && query.startsWith(entry.prefix) && uses(entry, "query") === isSearch)
    const picked = (entry, row) => ({ ...row, first: true, command: "shell.pickFromList", args: { list: entry.title, line: row } })

    async function prefixSearch(query, ctx, signal) {
        const entry = byPrefix(query, true)
        return entry ? (await searchList(query.slice(entry.prefix.length), ctx, signal, { list: entry.title })).map((row) => picked(entry, row)) : []
    }

    // The prefix of a list with a text after it: its rows with all the words, in the first list.
    async function prefixRows(query, ctx) {
        const entry = byPrefix(query, false)
        if (!entry) return []
        let last = said.get(entry.title)
        if (!last || cl.host.now() - last.at > FRESH_MS) said.set(entry.title, last = { at: cl.host.now(), rows: printedRows(entry, {}, ctx) })
        const typed = query.slice(entry.prefix.length).toLowerCase().split(/\s+/)
        const holds = ({ id, label, description, keywords = [], alwaysShow }) => alwaysShow || typed.every((word) => [id, label, description, ...keywords].join("\n").toLowerCase().includes(word))
        return (await last.rows).filter(holds).map((row) => picked(entry, row))
    }

    async function pickFromList({ list, line, from }, ctx) {
        const entry = listNamed(list)
        const text = typeof line === "string" ? line : line.path ?? line.text
        if (!entry?.command) return cl.executeCommand(...(line.path || /^https?:/i.test(text) ? ["system.open", { target: text }] : ["system.copy", { text }]))
        // What the program said about the row comes along, as in \${line.subtitle}.
        const values = { line: { ...line.fields, text }, ...(from === undefined ? {} : { from }) }
        const read = (key) => Object.hasOwn(values, key) ? values[key] : cl.contextValue(ctx, key)
        try {
            const args = await fillArgs(entry.command, entry.args ?? {}, values, read, asker(cl, entry.title))
            return await cl.executeCommand(entry.command, entry.command === "shell.pickFromList" ? { ...args, from: values.line } : args)
        } catch (error) {
            if (error instanceof Left) return undefined
            throw error
        }
    }

    cl.host.after?.(0, () => {
        if (cl.setting("enabled") !== true) return
        for (const entry of cl.setting("lists")) {
            const wrong = wrongIn(entry)
            if (wrong) cl.problem(`shell.lists: "${entry.title}" ${wrong}`)
        }
    })

    return {
        name: "shell", displayName: "Shell Commands", version: "0.5.0",
        description: "Makes lists of your own, each from what a command line prints. Also runs a command line in the background for a key or another entry, without a terminal window. A command line that is a row of its own is a task.",
        categories: ["Your Own Entries"],
        endedSettings: { "shell.commands": "each entry is a task in tasks.json now. Write its title as label, cmd as a command of the type shell, and cwd in options. The page of Shell Commands shows how, also for output and questions" },
        configuration: {
            lists: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "cmd"], properties: {
                title: { type: "string", description: "The name of the list." }, cmd: { type: "string", description: "A text for zsh. Each line that it prints is a row, or each item of its JSON. With ${query}, it runs for each text that you type.", editPresentation: "multilineText" }, cwd: { type: "string", description: "The folder it runs in." },
                prefix: { type: "string", description: "Typed first, it shows the rows of the list. A word ends with a space." },
                command: { type: "string", format: "command", description: "The command that a picked row runs. Without one, a file, folder or address opens and another text is copied." },
                args: { type: "object", description: "What command gets. ${line} is the picked row, ${line.subtitle} a part of its JSON, and ${input:Name} asks you for a text." },
            } }, default: [], description: "Lists of your own, each from a command line such as ls -d ~/Papers/*.pdf." },
        },
        kinds: { shellLine: "text" },
        commands: [
            { id: "shell.run", run },
            { id: "shell.pickFromList", run: pickFromList, args: { list: { kind: "shellList", pick: "shell.lists" }, line: { pick: ["shell.list", "shell.search"], placeholder: "Pick a row", empty: "No rows" } } },
        ],
        sources: {
            "shell.lists": { mode: "list", pickers: ["root"], rows: listRows },
            "shell.list": { mode: "list", rows: rowsOfList },
            "shell.search": { mode: "search", delay: SEARCH_SECONDS, rows: searchList },
            "shell.prefix": { mode: "search", pickers: ["root"], rows: prefixRows },
            "shell.prefixSearch": { mode: "search", delay: SEARCH_SECONDS, pickers: ["root"], rows: prefixSearch },
        },
    }
}

module.exports = plugin
