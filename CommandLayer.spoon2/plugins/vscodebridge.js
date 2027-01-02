/**
 * ```launcher
 * # A typed text is looked for in VS Code, in its files or as the name of one
 * type readme
 * press down
 * ```
 *
 * > [!WARNING]
 * > The extension in VS Code runs any VS Code command from any `vscode://` link, also from one on a web page. VS Code asks before it opens such a link, unless you told it not to ask again for this extension. Install the extension only if you accept that, and let VS Code ask.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `vscodeBridge`.
 * - `vscodebridge.run` with `{ command, args }` (any VS Code command by id), `vscodebridge.findInFiles` and `vscodebridge.quickOpen` with `{ query }`, `vscodebridge.runTask`, `vscodebridge.runCommand`, needs the Command Layer extension in VS Code.
 */

// What only a VS Code with the Command Layer extension in it answers: any command by its id.
// Off as shipped; switching it on says that the extension is installed.

"use strict"

const { fill } = require("../lib/fill.js")

// The extension's publisher and name, which VS Code takes as the host of its URLs.
const EXTENSION = "saemeon.command-layer"
const FOLDER = "~/.vscode/extensions"

// Only unreserved characters are left as they are, so a value is one parameter whatever it holds.
const encode = (text) => encodeURIComponent(text).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)

/**
 * Writes the URL that runs a command in VS Code. VS Code decodes the query once before the
 * extension reads it, so each argument's JSON is encoded twice.
 * @param {string} command
 * @param {any[]} [args]
 * @returns {string}
 */
const urlOf = (command, args = []) => `vscode://${EXTENSION}?command=${encode(command)}`
    + args.map((value, index) => `&args${index}=${encode(encode(JSON.stringify(value)))}`).join("")

const COMMAND_ID = /^[\w.-]+$/

function plugin(cl) {
    // Looked for when a command runs. An extension installed from its own folder is only in
    // extensions.json; one that was copied is a folder.
    function installed() {
        try {
            const entries = JSON.parse(cl.host.fs.read(`${FOLDER}/extensions.json`) ?? "[]")
            if (Array.isArray(entries) && entries.some((entry) => String(entry?.identifier?.id).toLowerCase() === EXTENSION)) return true
        } catch {
            // A list that does not read names nothing.
        }
        return cl.host.fs.list(FOLDER).some((name) => name === EXTENSION || name.startsWith(`${EXTENSION}-`))
    }

    function send(command, args) {
        return cl.executeCommand("system.open", { target: urlOf(command, args), title: "VS Code" })
    }

    async function filled(value, ctx) {
        if (typeof value === "string") return fill(value, (key) => cl.contextValue(ctx, key))
        if (Array.isArray(value)) return Promise.all(value.map((each) => filled(each, ctx)))
        if (typeof value !== "object" || !value) return value
        return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([key, each]) => [key, await filled(each, ctx)])))
    }

    const command = (id, title, symbol, args, run) => ({
        id: `vscodebridge.${id}`, title, category: "VS Code", icon: { symbol }, when: "vscodeBridge", args, run,
    })

    return {
        name: "vscodebridge", displayName: "VS Code Bridge", version: "0.1.0",
        description: "Runs any VS Code command by its id, also with text you type. Needs the Command Layer extension in VS Code.",
        categories: ["Developer Tools"],
        links: { "VS Code": "https://code.visualstudio.com" },
        requires: ["vscodeExtensionInstalled"],
        configurationDefaults: { "vscodebridge.enabled": false },
        commands: [
            {
                // For a keybinding: { command, args }, a `${key}` in the args being a context key.
                id: "vscodebridge.run",
                run: async ({ command: id, args }, ctx) => {
                    if (typeof id !== "string" || !COMMAND_ID.test(id)) { cl.alert("VS Code: there is no command to run"); return undefined }
                    return send(id, await filled(Array.isArray(args) ? args : [], ctx))
                },
            },
            command("findInFiles", "Find in Files for “${query}”", "magnifyingglass", { query: { text: true, placeholder: "Text to find in VS Code's folder" } },
                ({ query }) => send("workbench.action.findInFiles", [{ query, triggerSearch: true }])),
            command("quickOpen", "Go to File “${query}”", "doc.text.magnifyingglass", { query: { text: true, placeholder: "File name to look for in VS Code" } },
                ({ query }) => send("workbench.action.quickOpen", [query])),
            command("runTask", "Run Task by Name…", "play", { task: { text: true, placeholder: "Task, as VS Code's Run Task names it" } },
                ({ task }) => send("workbench.action.tasks.runTask", [task])),
            command("runCommand", "Run Command by Id…", "command", {
                command: {
                    text: true, placeholder: "Command id, such as workbench.action.toggleZenMode",
                    validate: (text) => COMMAND_ID.test(text.trim()) ? null : "An id has letters, digits, dots, dashes and underscores",
                },
            }, ({ command: id }) => send(id.trim())),
        ],
        context: {
            vscodeExtensionInstalled: { title: "the Command Layer extension in VS Code", instant: true, get: installed, hint: "Developer: Install Extension from Location…, in VS Code" },
            vscodeBridge: () => cl.setting("enabled") === true,
        },
    }
}

module.exports = Object.assign(plugin, { urlOf })
