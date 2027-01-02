/**
 * A [script command](https://github.com/raycast/script-commands) is a script file with its title in a comment at the top. Raycast made this form, and there are many such scripts. Here they run without Raycast.
 *
 * ```launcher
 * # The scripts of a folder are rows, by the titles in the files
 * type script command
 * press down
 * ```
 *
 * 1. Put your scripts into one folder, such as `~/Scripts`.
 * 2. Name the folder in the settings:
 *
 *     ```json
 *     "scriptcommands.directories": ["~/Scripts"]
 *     ```
 *
 * 3. Type the title of a script and press `return`. `script` finds all of them.
 *
 * The folders in it are not searched. A file without a title is not listed, and neither is one with `.template.` in its name.
 *
 * ## Write a script
 *
 * ```bash
 * #!/bin/bash
 *
 * # @raycast.schemaVersion 1
 * # @raycast.title Count the Lines of a Page
 * # @raycast.mode compact
 * # @raycast.icon 📏
 * # @raycast.argument1 { "type": "text", "placeholder": "Address of the page" }
 *
 * curl -s "$1" | wc -l
 * ```
 *
 * The first line names the program that runs the file. It can be any, such as `#!/usr/bin/env python3`. A file without this line does not run, and the launcher says so. The comments begin with `#` or `//`.
 *
 * | `@raycast.…` | What it does |
 * |---|---|
 * | `title` | The name of the row. It is needed |
 * | `mode` | How the output is shown, see below |
 * | `packageName` | What stands beside the name. Without one it is the name of the folder |
 * | `icon` | An emoji, or a picture as a path from the folder of the script. One from the web is not shown |
 * | `argument1` to `argument3` | What the launcher asks for before the script runs |
 * | `needsConfirmation` | With `true`, the launcher asks first whether to run the script |
 * | `currentDirectoryPath` | The folder in which the script runs. Without one it is the folder of the script |
 *
 * | `mode` | What you see |
 * |---|---|
 * | `fullOutput` | All of the output, in a window, when the script has ended |
 * | `compact`, `silent` | The last line, for a moment |
 * | `inline` | The first line, for a moment |
 *
 * If a script fails, the launcher shows the last line of what it said.
 *
 * ## Arguments
 *
 * An argument is JSON in one line: `{ "type": "text", "placeholder": "Name" }`.
 *
 * - `type` is `text`, `password` or `dropdown`. A dropdown has its choices in `data`: `[{ "title": "Large", "value": "l" }]`. A password is asked for in a dialog of macOS and is kept nowhere.
 * - With `"optional": true` it can stay empty. The script then gets an empty text in its place.
 * - With `"percentEncoded": true` the text is encoded for a web address.
 *
 * The script gets each text as one argument, such as `$1`. No shell reads it before. In a shell script, write `"$1"` with the quotes. While a script runs, other programs on your Mac can see its arguments, also a password.
 *
 * ## Unlike in Raycast
 *
 * - No script runs in the background. `refreshTime` has no effect, and the output of an `inline` script does not stand in the list.
 * - `iconDark` has no effect, and colours in the output are left out.
 * - The launcher asks for the arguments after you pick the row, and not in the search field.
 * - To let Raycast run a script instead, name the folder in the setting `raycast.scriptDirectories` of the plugin [Raycast](raycast.md).
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Its description leads to the page of Raycast's script commands.
 * - 0.1.0 (2027-01-02): Runs the script commands in your folders.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `scriptCommand` (with `path`).
 * - `scriptcommands.run` with `{ script, arguments }`: the path of the file, and a list of texts. Without `arguments` the launcher asks for them.
 */

// Runs script files in the form of Raycast's script commands. The program in the first line of a file does the work.

"use strict"

const { asker } = require("../lib/fill.js")
const { page, escapeHtml } = require("../lib/html.js")
const { reasonOf } = require("../lib/failed.js")
const { headerOf, pathFrom, scriptReader } = require("../lib/scriptcommands.js")

// A program that thinks it writes to a terminal colours its text.
const COLOUR = new RegExp(`${String.fromCharCode(27)}\\[[\\d;?]*[A-Za-z]`, "g")
const ARGUMENTS = ["argument1", "argument2", "argument3"]
const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const folderOf = (path) => path.slice(0, path.lastIndexOf("/"))

/**
 * Reads the arguments that a script asks for.
 * @param {Record<string, string>} header
 * @returns {{ name: string, type?: string, placeholder?: string, optional?: boolean, percentEncoded?: boolean, secure?: boolean, data?: { title: string, value: string }[] }[]}
 */
function argumentsOf(header) {
    return ARGUMENTS.filter((name) => header[name]).map((name) => {
        let given
        try { given = JSON.parse(header[name]) } catch { given = null }
        if (typeof given !== "object" || given === null) throw new Error(`@raycast.${name} is not JSON in one line`)
        if (given.type === "dropdown" && !(Array.isArray(given.data) && given.data.length)) throw new Error(`@raycast.${name} is a dropdown without "data"`)
        return { ...given, name }
    })
}

function plugin(cl) {
    const reported = new Set()
    const scriptsIn = scriptReader(cl.host)

    function folders() {
        return cl.setting("directories").filter((folder) => {
            if (cl.host.fs.isDirectory(folder)) return true
            if (!reported.has(folder)) cl.problem(`scriptcommands.directories: "${folder}" is not a folder`)
            reported.add(folder)
            return false
        })
    }

    const rows = () => folders().flatMap((folder) => scriptsIn(folder).map(({ path, title, packageName, icon }) => ({
        kind: "scriptCommand", id: path, path, label: title, description: `Script command · ${packageName || nameOf(folder.replace(/\/$/, ""))}`, icon, keywords: ["script command", packageName],
        command: "scriptcommands.run", args: { script: path },
    })))

    /** @returns {Record<string, string>} */
    const headerAt = (path) => headerOf(cl.host.fs.read(path)) ?? { title: nameOf(path) }

    /** Asks for the arguments, the passwords last and in a dialog of their own. Nothing when a question was left. */
    async function askFor(wanted, title) {
        const isSecret = ({ type, secure }) => type === "password" || secure === true
        const questions = wanted.filter((each) => !isSecret(each)).map(({ name, type, placeholder = name, optional, data }) => ({
            name, placeholder, ...(optional ? { optional } : {}),
            ...(type === "dropdown" ? { options: [...(optional ? [{ label: "None", value: "" }] : []), ...data.map((each) => ({ label: each.title, value: each.value }))] } : {}),
        }))
        const answers = questions.length ? await asker(cl, title)(questions) : {}
        if (!answers) return undefined
        for (const { name, placeholder = name, optional } of wanted.filter(isSecret)) {
            const typed = await cl.host.secrets.askOnce(`${title}: ${placeholder}`, "It goes to the script, and is kept nowhere.")
            if (!typed && !optional) return undefined
            answers[name] = typed ?? ""
        }
        return wanted.map(({ name, percentEncoded }) => percentEncoded ? encodeURIComponent(answers[name]) : String(answers[name]))
    }

    /** @param {{ script: string, arguments?: string[] }} what */
    async function run({ script, arguments: given }) {
        const path = typeof script === "string" ? cl.host.expand(script) : ""
        const text = path && cl.host.fs.read(path)
        if (typeof text !== "string") { cl.alert(`There is no script ${script ?? "to run"}`); return { code: 1 } }
        const header = headerAt(path)
        const { title, mode, currentDirectoryPath } = header
        // As macOS reads it, which also needs the file to be executable. Many that people download are not.
        const [program, ...options] = /^#!\s*(\S.*)/.exec(text)?.[1].trim().split(/\s+/) ?? []
        if (!program) { cl.alert(`${title}: the first line of ${nameOf(path)} has to name a program, such as #!/bin/bash`); return { code: 1 } }
        let values = given
        if (!values) {
            try { values = await askFor(argumentsOf(header), title) } catch (error) { cl.alert(`${title}: ${error.message}`); return { code: 1 } }
            // A question that was left runs nothing, and the commands after it neither.
            if (!values) return { code: -1, stdout: "", stderr: "" }
        }
        const folder = folderOf(path)
        const result = await cl.exec(program, [...options, path, ...values], { cwd: currentDirectoryPath ? pathFrom(cl.host, folder, currentDirectoryPath) : folder })
        if (result.code !== 0) {
            cl.alert(`Failed: ${title}\n${reasonOf(result)}`)
            // Without the arguments, as one can be a password.
            cl.log("error", `${path}: ${result.stderr}`)
            return result
        }
        const said = result.stdout.replace(COLOUR, "")
        if (mode === "fullOutput") {
            await cl.executeCommand("webview.open", { html: page(`<pre>${escapeHtml(said.trim() || "It said nothing.")}</pre>`), title })
            return result
        }
        const line = said.split("\n").filter((each) => each.trim() !== "").at(mode === "inline" ? 0 : -1)
        if (line) cl.alert(`${title}: ${line}`)
        return result
    }

    return {
        name: "scriptcommands", displayName: "Script Commands", version: "0.1.1",
        description: "Runs script files that have their title in a comment at the top, as Raycast's script commands do. Raycast is not needed.",
        categories: ["Your Own Entries"],
        links: { "script commands": "https://github.com/raycast/script-commands" },
        configuration: {
            directories: { type: "array", items: { type: "string" }, default: [], description: "The folders with your script commands, such as ~/Scripts. Each script with a title is a row." },
        },
        commands: [{
            id: "scriptcommands.run", run,
            confirm: ({ script }) => {
                const { needsConfirmation, title } = headerAt(cl.host.expand(String(script)))
                return needsConfirmation === "true" ? `Run ${title}?` : null
            },
        }],
        sources: { "scriptcommands.scripts": { mode: "list", pickers: ["root"], rows } },
    }
}

module.exports = plugin
