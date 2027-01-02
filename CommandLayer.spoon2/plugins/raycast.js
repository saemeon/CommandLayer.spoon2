/**
 * ```launcher
 * # Commands of Raycast are in the first list
 * type raycast
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `raycastCommand`.
 * - Context keys: `raycastInstalled`.
 * - `raycast.open` with `{ target, title, fallbackText }`; rows from `raycast.commands` and `raycast.scriptDirectories`.
 */

// Raycast as a destination: its deeplinks as rows, and its script commands, which Raycast runs.

"use strict"

const RAYCAST = "/Applications/Raycast.app"
const ICON = { app: "com.raycast.macos" }

// Listed by hand, because Raycast has no way to list its deeplinks.
const COMMANDS = [
    { title: "Raycast: Clipboard History", url: "raycast://extensions/raycast/clipboard-history/clipboard-history" },
    { title: "Raycast: Search Files", url: "raycast://extensions/raycast/file-search/search-files" },
    { title: "Raycast: Search Snippets", url: "raycast://extensions/raycast/snippets/search-snippets" },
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
     * @param {{ target?: string, title?: string, fallbackText?: string }} args `fallbackText` is
     *   the text Raycast puts in the command's search field.
     */
    function open({ target, title, fallbackText }) {
        if (!isText(target)) { cl.alert("Raycast: there is no deeplink to open"); return undefined }
        const text = fallbackText === undefined ? "" : `${target.includes("?") ? "&" : "?"}fallbackText=${encodeURIComponent(fallbackText)}`
        return cl.executeCommand("system.open", { target: target + text, title })
    }

    const row = (label, target, more) => ({
        kind: "raycastCommand", id: target, label, command: "raycast.open", args: { target, title: label }, ...more,
    })

    function commandRows() {
        if (!installed()) return []
        return cl.setting("commands").map((entry) => row(entry.title, entry.url, { description: "Raycast", icon: ICON }))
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
        name: "raycast", displayName: "Raycast", version: "0.1.0",
        description: "Runs the Raycast commands that you list in the settings, and the script commands in your folders.",
        categories: ["Your Own Entries"],
        links: { Raycast: "https://www.raycast.com" },
        requires: ["raycastInstalled"],
        configuration: {
            commands: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "url"], properties: { title: { type: "string", description: "The name of the row." }, url: { type: "string", description: "The deeplink, raycast://…" } } }, default: COMMANDS, description: "Raycast's deeplinks. Raycast gives a command's url with cmd+k, Copy Deeplink." },
            scriptDirectories: { type: "array", items: { type: "string" }, default: [], description: "The folders of script commands added in Raycast's own settings. Each script is a row that Raycast runs." },
        },
        commands: [
            { id: "raycast.open", run: open },
        ],
        context: { raycastInstalled: { title: "Raycast", instant: true, get: installed, hint: "brew install --cask raycast" } },
        sources: {
            "raycast.commands": { mode: "list", pickers: ["root"], rows: commandRows },
            "raycast.scripts": { mode: "list", pickers: ["root"], rows: scriptRows },
        },
    }
}

module.exports = plugin
