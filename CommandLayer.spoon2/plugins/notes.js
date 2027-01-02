/**
 * - **Notes** finds a note of Apple's Notes app by its title, the one changed last first. A pick opens it. The launcher asks Notes for the titles only, never for the text of a note. A locked note stays locked, and Notes asks for its password.
 * - `New Note` asks for a text, makes a new note and shows it. `New Note from Selected Text` does the same with the selected text. The first line is the title.
 *
 * ```launcher
 * # A note is found by its title
 * type notes
 * press return
 * type lisbon
 * ```
 *
 * Notes has to run for this, so macOS starts it when you open the list. macOS asks once whether Hammerspoon 2 may control it.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): When macOS does not allow it, a row in the list opens the right page of System Settings.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `note`.
 * - `notes.open` with `{ note }` (an item or its id), `notes.newNote` with `{ query }`, `notes.newNoteFromText` with `{ item }`; titles only, through JavaScript for Automation.
 */

// Apple Notes: finds a note by its title and opens it, and makes a new one. The text of a note is never read.

"use strict"

// JavaScript and not AppleScript: it asks for each property of all notes at once, and then writes
// 5,000 of them in milliseconds, where a loop in AppleScript takes seconds.
const LIST_SCRIPT = `const notes = Application("Notes").notes
const ids = notes.id(), titles = notes.name(), dates = notes.modificationDate()
if (titles.length !== ids.length || dates.length !== ids.length) throw new Error("the notes changed meanwhile")
JSON.stringify(ids.map((id, index) => [id, titles[index], Number(dates[index])]).sort((a, b) => b[2] - a[2]).map(([id, title]) => [id, title]))`
const OPEN_SCRIPT = `tell application "Notes"
show note id \${id}
activate
end tell`
const NEW_SCRIPT = `tell application "Notes"
show (make new note with properties {body:\${body}})
activate
end tell`
const { refusedRow, NOT_ALLOWED } = require("../lib/access.js")

/** A text as the HTML that Notes takes, a line each. Notes makes the first line the title. */
const htmlOf = (text) => text.trim().split(/\r?\n/).map((line) => {
    const escaped = line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    return `<div>${escaped.replace(/\t/g, "    ").replace(/^ | (?= )/g, "&nbsp;") || "<br>"}</div>`
}).join("")

function plugin(cl) {
    /** @type {any[] | null} The rows of the last read */
    let kept = null
    let last = ""
    /** @type {Promise<any[]> | null} */
    let reading = null

    // The list of the last read is shown at once, and read again behind it.
    function read() {
        reading ??= (async () => {
            const { code, stdout, stderr } = await cl.exec("/usr/bin/osascript", ["-l", "JavaScript", "-e", LIST_SCRIPT])
            reading = null
            if (code !== 0) {
                cl.log("error", `list: ${stderr}`)
                if (NOT_ALLOWED.test(stderr)) return [refusedRow("automation", "macOS does not let Hammerspoon 2 control Notes")]
                cl.alert("Could not read the list of notes")
                return kept ?? []
            }
            if (kept && stdout === last) return kept
            const isFirst = kept === null
            last = stdout
            kept = JSON.parse(stdout).map(([id, title]) => {
                const note = { kind: "note", id, label: title || "Untitled" }
                return { ...note, icon: { app: "com.apple.Notes" }, command: "notes.open", args: { note } }
            })
            if (!isFirst) cl.invalidate("notes")
            return kept
        })()
        return reading
    }

    function rows() {
        const reread = read()
        return kept ?? reread
    }

    const open = ({ note }) => cl.executeCommand("applescript.run", { title: "Open Note", script: OPEN_SCRIPT, values: { id: note?.id ?? note } })

    function newNote(text) {
        if (!text.trim()) { cl.alert("No text selected"); return undefined }
        return cl.executeCommand("applescript.run", { title: "New Note", script: NEW_SCRIPT, values: { body: htmlOf(text) } })
    }

    return {
        name: "notes", displayName: "Notes", version: "0.1.1",
        description: "Finds the notes of Apple's Notes app by their title and opens one. Makes a new note from what you type or from the selected text. It never reads the text of a note. macOS asks you to allow it.",
        categories: ["Notes and Papers"],
        permissions: { Automation: "of Notes" },
        links: { Notes: "https://support.apple.com/guide/notes/welcome/mac" },
        commands: [
            { id: "notes.open", title: "Open Note", category: "Notes", icon: { symbol: "note.text" }, palette: false, args: { note: { kind: "note" } }, run: open },
            {
                id: "notes.newNote", title: "New Note ${query}", category: "Notes", icon: { symbol: "square.and.pencil" },
                args: { query: { text: true, placeholder: "What to write down" } }, run: ({ query }) => newNote(query),
            },
            {
                id: "notes.newNoteFromText", title: "New Note from Selected Text", category: "Notes", icon: { symbol: "square.and.pencil" },
                args: { item: { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true } },
                run: ({ item }) => newNote(item?.text ?? (typeof item === "string" ? item : "")),
            },
        ],
        sources: { notes: { mode: "list", kinds: ["note"], pickers: ["notes"], rows } },
        pickers: [{ name: "notes", title: "Notes", description: "The notes of Apple's Notes app by their title, the one changed last first.", placeholder: "Find a note by its title", empty: "No notes", order: "given" }],
    }
}

module.exports = Object.assign(plugin, { LIST_SCRIPT, OPEN_SCRIPT, NEW_SCRIPT, htmlOf })
