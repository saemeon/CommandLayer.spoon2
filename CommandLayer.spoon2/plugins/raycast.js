/**
 * ```launcher
 * # Commands of Raycast are in the first list
 * type raycast
 * press down
 * ```
 *
 * ## Your own list of commands
 *
 * In Raycast, `cmd+k` on a command has Copy Deeplink. Put this address into `raycast.commands`:
 *
 * ```json
 * "raycast.commands": [
 *     { "title": "Raycast: Clipboard History", "url": "raycast://extensions/raycast/clipboard-history/clipboard-history" },
 *     { "title": "Raycast: AI Chat", "url": "raycast://extensions/raycast/ai/ai-chat", "fallbackText": "${query}" },
 *     { "title": "Raycast: Define Word", "url": "raycast://extensions/someone/dictionary/define", "arguments": { "word": "${query}", "language": "${pick:en,de}" } }
 * ]
 * ```
 *
 * - `fallbackText` is put into the search field of the command, or into its first text field.
 * - `arguments` are the fields that the command shows in Raycast's search bar, by their names. The names are in the `package.json` of the extension.
 * - `${query}` is the text you type. Pick the row and type it, or type the text first and send it with `shift+cmd+k`. The other [placeholders](../configure/entries.md#placeholders) work too.
 * - Your list takes the place of the shipped one, so copy the commands that you want to keep.
 *
 * Raycast asks whether to run a command that is opened by an address.
 *
 * ## Changelog
 *
 * - 0.2.0 (2027-01-02): Sends a typed text to a command of Raycast, with `fallbackText` and `arguments`. AI Chat is in the list.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `raycastCommand`.
 * - Context keys: `raycastInstalled`, `hasRaycastTextCommands`.
 * - `raycast.open` with `{ target, title, fallbackText, arguments, query }`, `raycast.openWithText` with `{ entry, query }`; rows from `raycast.commands` and `raycast.scriptDirectories`.
 */

// Raycast as a destination: its deeplinks as rows, and its script commands, which Raycast runs.

"use strict"

const { fillWhole, keysOf } = require("../lib/fill.js")

const RAYCAST = "/Applications/Raycast.app"
const ICON = { app: "com.raycast.macos" }

// Listed by hand, because Raycast has no way to list its deeplinks.
const COMMANDS = [
    { title: "Raycast: Clipboard History", url: "raycast://extensions/raycast/clipboard-history/clipboard-history" },
    { title: "Raycast: Search Files", url: "raycast://extensions/raycast/file-search/search-files" },
    { title: "Raycast: Search Snippets", url: "raycast://extensions/raycast/snippets/search-snippets" },
    { title: "Raycast: AI Chat", url: "raycast://extensions/raycast/ai/ai-chat", fallbackText: "${query}" },
]

// Raycast reads a script's header from its first lines.
const HEADER_LINES = 40

const isText = (value) => typeof value === "string" && value.trim() !== ""

/**
 * Reads the header of a script command: `@raycast.title Hello` in a `#`, `//` or `--` comment.
 * @param {string | null} text The script, null when it cannot be read
 * @returns {Record<string, string> | null} The fields by name, null without a title
 */
function scriptHeader(text) {
    /** @type {Record<string, string>} */
    const header = {}
    for (const line of (text ?? "").split("\n", HEADER_LINES)) {
        const found = /@raycast\.(\w+)\s+(.*\S)/.exec(line)
        if (found) header[found[1]] ??= found[2]
    }
    return header.title ? header : null
}

function plugin(cl) {
    const reported = new Set()
    // Per folder: when it was changed, and the script commands in it.
    const folders = new Map()

    const installed = () => cl.host.fs.exists(RAYCAST)

    function problemOnce(message) {
        if (!reported.has(message)) cl.problem(message)
        reported.add(message)
    }

    /**
     * Opens a deeplink. A text of `fallbackText` and `arguments` can have placeholders.
     * @param {{ target?: string, title?: string, fallbackText?: string, arguments?: Record<string, string>, query?: string }} args
     *   `fallbackText` is what Raycast puts in the command's search field, `arguments` its own arguments by name
     */
    async function open({ target, title, query, ...given }, ctx) {
        if (!isText(target)) { cl.alert("Raycast: there is no deeplink to open"); return undefined }
        // Filled as JSON, so that all questions are asked at once and a quote in a text stays in it.
        const inJson = (value) => JSON.stringify(value).slice(1, -1)
        const filled = await fillWhole(cl, ctx, JSON.stringify(given), { what: "command of Raycast", title: title ?? "Raycast", escape: inJson, values: query === undefined ? {} : { query } })
        if (filled === undefined) return undefined
        const { fallbackText, arguments: named } = JSON.parse(filled)
        const fields = [["fallbackText", fallbackText], ["arguments", named && JSON.stringify(named)]].filter(([, value]) => value !== undefined)
        const added = fields.map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("&")
        return cl.executeCommand("system.open", { target: added ? `${target}${target.includes("?") ? "&" : "?"}${added}` : target, title })
    }

    const row = (label, target, more) => ({
        kind: "raycastCommand", id: target, label, command: "raycast.open", args: { target, title: label }, ...more,
    })

    /** @param {{ fallbackText?: string, arguments?: Record<string, string> }} entry */
    const takesText = ({ fallbackText, arguments: named }) => keysOf(JSON.stringify([fallbackText, named])).includes("query")

    function commandRows() {
        if (!installed()) return []
        return cl.setting("commands").map(({ title, url, fallbackText, arguments: named }) => {
            const args = { target: url, title, ...(fallbackText === undefined ? {} : { fallbackText }), ...(named ? { arguments: named } : {}) }
            // Two entries can send another text to the same command, so the title is a part of the id.
            const made = row(title, url, { description: "Raycast", icon: ICON, args, ...(Object.keys(args).length > 2 ? { id: `${url} ${title}` } : {}) })
            return takesText(args) ? { ...made, takesText: true, opens: args, command: "raycast.openWithText", args: { entry: { kind: made.kind, id: made.id, label: title, takesText: true, opens: args } } } : made
        })
    }

    // The files are read again only when the folder changed.
    function readFolder(folder) {
        const modified = cl.host.fs.modified(folder)
        const kept = folders.get(folder)
        if (kept?.modified === modified) return kept.rows
        const rows = []
        for (const file of cl.host.fs.list(folder)) {
            const header = file.startsWith(".") ? null : scriptHeader(cl.host.fs.read(`${folder}/${file}`))
            if (!header) continue
            const name = file.replace(/\.[^.]+$/, "")
            rows.push(row(header.title, `raycast://script-commands/${encodeURIComponent(name)}`, {
                description: header.packageName ? `Raycast script · ${header.packageName}` : "Raycast script",
                icon: { symbol: "chevron.left.forwardslash.chevron.right" },
            }))
        }
        folders.set(folder, { modified, rows })
        return rows
    }

    function scriptRows() {
        if (!installed()) return []
        const made = []
        for (const folder of cl.setting("scriptDirectories")) {
            if (cl.host.fs.isDirectory(folder)) made.push(...readFolder(folder))
            else problemOnce(`raycast.scriptDirectories: "${folder}" is not a folder`)
        }
        return made
    }

    return {
        name: "raycast", displayName: "Raycast", version: "0.2.0",
        description: "Opens commands of Raycast, also with a text that you type, and runs the script commands in your folders through Raycast. You need this only if you like a feature of Raycast better.",
        categories: ["Your Own Entries"],
        links: { Raycast: "https://www.raycast.com" },
        requires: ["raycastInstalled"],
        configuration: {
            commands: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "url"], properties: {
                title: { type: "string", description: "The name of the row." }, url: { type: "string", description: "The deeplink, raycast://…" },
                fallbackText: { type: "string", description: "The text for the search field of the command, or for its first text field. ${query} is what you type." },
                arguments: { type: "object", additionalProperties: { type: "string" }, description: "The command's own arguments by name. ${query} is what you type, and ${input:Which word} asks you for a text." },
            } }, default: COMMANDS, description: "Raycast's deeplinks. Raycast gives a command's url with cmd+k, Copy Deeplink." },
            scriptDirectories: { type: "array", items: { type: "string" }, default: [], description: "The folders of script commands added in Raycast's own settings. Each script is a row that Raycast runs." },
        },
        commands: [
            { id: "raycast.open", run: open },
            {
                id: "raycast.openWithText", title: "Open Command with Text", category: "Raycast", icon: ICON, when: "hasRaycastTextCommands",
                args: {
                    entry: { when: "viewItem == 'raycastCommand' && takesText", pick: "raycast.commands", placeholder: "Which command" },
                    query: { text: true, placeholder: "Text for the command" },
                },
                run: ({ entry, query }, ctx) => open({ ...entry?.opens, query }, ctx),
            },
        ],
        context: { hasRaycastTextCommands: () => installed() && cl.setting("commands").some(takesText), raycastInstalled: { title: "Raycast", instant: true, get: installed, hint: "brew install --cask raycast" } },
        sources: {
            "raycast.commands": { mode: "list", pickers: ["root"], rows: commandRows },
            "raycast.scripts": { mode: "list", pickers: ["root"], rows: scriptRows },
        },
    }
}

module.exports = plugin
