/**
 * **Obsidian Notes** finds the notes of all your vaults by name, the one changed last first. `return` opens the note in Obsidian. `cmd+k` has the commands on a file too, such as Reveal in Finder. A note that you find in another list has `Open in Obsidian` there.
 *
 * ```launcher
 * # The notes of all vaults are found by name
 * type obsidian notes
 * press return
 * type meeting
 * ```
 *
 * - `New Note` and a name makes a note in the folder that Obsidian has for new notes.
 * - `Open Daily Note` opens the note of today, or makes it.
 * - `Append to Daily Note` asks for a text, adds it to the end of the daily note, and shows the note.
 *
 * These three use the vault that you opened last. `obsidian.vault` names another one. For the daily note, Obsidian's core plugin Daily notes has to be on.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `file` (a note, with `path`).
 * - Context keys: item key `obsidianNote`.
 * - `obsidian.open` with `{ note }`, `obsidian.newNote` and `obsidian.appendToDailyNote` with `{ query }`, `obsidian.openDailyNote`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// The notes in Obsidian's vaults, opened and written through its own links (https://obsidian.md/help/uri).

"use strict"

const { nameOf } = require("../lib/paths.js")

const TITLE = "Obsidian"
const APP = "/Applications/Obsidian.app"
// Obsidian's own list of the vaults: `{ vaults: { <id>: { path, ts, open } } }`.
const VAULTS = "~/Library/Application Support/obsidian/obsidian.json"

/**
 * Reads Obsidian's list of vaults.
 * @param {string | null} text
 * @returns {{ id: string, name: string, path: string }[]} The one that is open first, then the one opened last
 */
function parseVaults(text) {
    const entries = Object.entries(text ? JSON.parse(text).vaults ?? {} : {})
    return entries.sort(([, a], [, b]) => Number(Boolean(b.open)) - Number(Boolean(a.open)) || (b.ts ?? 0) - (a.ts ?? 0))
        .map(([id, { path }]) => ({ id, name: nameOf(path), path }))
}

function plugin(cl) {
    const vaults = () => parseVaults(cl.host.fs.read(cl.host.expand(VAULTS)))

    async function notesOf(vault, signal) {
        // Obsidian leaves out what starts with a dot, such as its own folder and its trash.
        const { code, stdout, stderr } = await cl.exec("/usr/bin/find", [`${vault.path}/`, "-name", ".*", "-prune", "-o", "-type", "f", "-name", "*.md", "-exec", "/usr/bin/stat", "-f", "%m %N", "{}", "+"], { signal })
        if (code !== 0 && !signal?.aborted) cl.log("error", `find: ${stderr}`)
        return stdout.split("\n").filter(Boolean).map((line) => {
            const [, changed, folder, name] = /^(\d+) (.*?)\/+([^/]*)\.md$/.exec(line) ?? []
            return { changed: Number(changed), name, path: `${folder}/${name}.md`.replace(/\/\/+/g, "/"), folder: [vault.name, ...folder.slice(vault.path.length).split("/").filter(Boolean)].join("/") }
        })
    }

    async function rows(query, ctx, signal) {
        const notes = (await Promise.all(vaults().map((vault) => notesOf(vault, signal)))).flat()
        return notes.sort((a, b) => b.changed - a.changed)
            .map(({ name, path, folder }) => ({ kind: "file", id: path, path, label: name, description: folder, icon: { symbol: "note.text" }, command: "obsidian.open" }))
    }

    const link = (action, parameters) => cl.executeCommand("system.open", {
        target: `obsidian://${action}?${Object.entries(parameters).map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("&")}`, title: TITLE,
    })

    function inVault(action, parameters = {}) {
        const wanted = cl.setting("vault")
        const vault = vaults().find(({ name }) => !wanted || name === wanted)
        if (!vault) { cl.alert(wanted ? `Obsidian has no vault "${wanted}"` : "Obsidian has no vault yet"); return undefined }
        return link(action, { vault: vault.id, ...parameters })
    }

    return {
        name: "obsidian", displayName: TITLE, version: "0.1.1",
        description: "Finds the notes of your Obsidian vaults by name and opens one, the one changed last first. Makes a new note, opens the daily note and adds a text to it. For the daily note, Obsidian's core plugin Daily notes has to be on.",
        categories: ["Notes and Papers"],
        links: { Obsidian: "https://obsidian.md" },
        requires: ["obsidianInstalled"],
        configuration: { vault: { type: "string", default: "", description: "The name of the vault for new notes and the daily note. Empty takes the one that you opened last." } },
        commands: [
            {
                id: "obsidian.open", title: "Open in Obsidian", category: TITLE, icon: { symbol: "note.text" }, palette: false,
                args: { note: { when: "viewItem == 'file' && obsidianNote", pick: "obsidian", placeholder: "Which note" } },
                run: ({ note }) => link("open", { path: note.path }),
            },
            { id: "obsidian.newNote", title: "New Note ${query}", category: TITLE, icon: { symbol: "square.and.pencil" }, args: { query: { text: true, placeholder: "Name of the note" } }, run: ({ query }) => inVault("new", { name: query }) },
            { id: "obsidian.openDailyNote", title: "Open Daily Note", category: TITLE, icon: { symbol: "calendar" }, keywords: ["today"], run: () => inVault("daily") },
            {
                id: "obsidian.appendToDailyNote", title: "Append to Daily Note ${query}", category: TITLE, icon: { symbol: "calendar" },
                args: { query: { text: true, placeholder: "Text for the end of the daily note" } }, run: ({ query }) => inVault("daily", { append: true, content: query }),
            },
        ],
        sources: { obsidian: { mode: "list", pickers: ["obsidian"], rows } },
        pickers: [{ name: "obsidian", title: "Obsidian Notes", description: "The notes of your Obsidian vaults, the one changed last first.", placeholder: "Search your notes by name", empty: "No notes", order: "given" }],
        context: {
            obsidianInstalled: { title: TITLE, instant: true, get: () => cl.host.fs.exists(APP), hint: "brew install --cask obsidian" },
            // For a file from any list.
            obsidianNote: { item: true, get: (ctx, item) => /\.md$/.test(item?.path ?? "") && vaults().some(({ path }) => item.path.startsWith(`${path}/`)) },
        },
    }
}

module.exports = Object.assign(plugin, { parseVaults })
