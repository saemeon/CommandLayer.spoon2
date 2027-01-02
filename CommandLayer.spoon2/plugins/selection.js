/**
 * ## Collecting quotes
 *
 * `Append to Clipboard` adds the selected text to the text that you copied, so several quotes from a paper can be pasted at once. Copy the first one with `cmd+c`, then select the next and append it, and so on. To start afresh, copy with `cmd+c` again. Give it [a key](#a-key-and-the-separator), and it works without the launcher.
 *
 * - A blank line stands between two texts. `selection.appendSeparator` changes that.
 * - The result is plain text: the formatting of the first copy is gone.
 * - It changes nothing, and says why, when nothing is selected, when you copied files or a picture, and when the copy is a private one of a password manager. A selection can have 50,000 characters.
 * - Some apps do not tell macOS what is selected. There it says `No text selected`.
 * - A clipboard history such as Maccy keeps every step: the first quote, the first two, and so on.
 *
 * ## A key and the separator
 *
 * [Append to Clipboard](#collecting-quotes) has no key by default. This one, in `keybindings.json`, works in every app:
 *
 * ```json
 * { "key": "ctrl+alt+c", "command": "selection.appendToClipboard", "global": true }
 * ```
 *
 * What stands between two texts is a setting, a blank line by default. `\n` is a new line:
 *
 * ```json
 * "selection.appendSeparator": "\n\n---\n\n"
 * ```
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): "Copied" comes from the plugin System, as everywhere.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `text` (with `text`).
 * - Context keys: `selectedText` (up to 1,000 characters), `wholeSelectedText` (up to 50,000), `selectionTooLong` (more than that).
 * - `selection.lookUp`, `selection.searchWeb`, `selection.copy` with `{ item }`; `selection.appendToClipboard`, which takes only the selection (`id == 'selectedText'`).
 */

// The text selected in the app in front: Look Up, Search the Web, Copy, Append to Clipboard.

"use strict"

// Look Up and a search take a word or a phrase. A longer selection is left out, not cut.
const MAX_LENGTH = 1000
// For what takes a whole page: Copy, a question to Claude, reading aloud.
const MAX_WHOLE = 50000

// Why the selected text cannot be added to what is on the clipboard.
const REFUSALS = {
    private: "Not added: what you copied is private",
    files: "Not added: you copied files, not text",
    other: "Not added: what you copied is not text",
    changing: "Not added: the clipboard is changing. Try again",
}

module.exports = (cl) => {
    function selected(most) {
        const text = cl.host.selection.read()
        if (typeof text !== "string" || text.length > most || text.trim() === "") return undefined
        // The id is not the text: history is kept under it, in a file.
        return { kind: "text", id: "selectedText", label: "Selected text", text, icon: { symbol: "text.quote" } }
    }

    // Without a selection there is nothing to choose from, so the command says so and does not ask.
    const command = (id, title, symbol, run, current = "selectedText") => ({
        id: `selection.${id}`, title, category: "Selection", icon: { symbol },
        args: { item: { kind: "text", current, preferCurrent: true, optional: true } },
        run: async ({ item }, ctx) => {
            if (typeof item?.text !== "string" || item.text.trim() === "") {
                const isLong = await cl.contextValue(ctx, "wholeSelectedText") || await cl.contextValue(ctx, "selectionTooLong")
                cl.alert(isLong ? "The selected text is too long" : "No text selected")
                return undefined
            }
            return run(item.text)
        },
    })

    async function append({ item }, ctx) {
        if (typeof item?.text !== "string" || item.text.trim() === "") {
            cl.alert(await cl.contextValue(ctx, "selectionTooLong") ? "The selected text is too long to add" : "No text selected")
            return undefined
        }
        // Read now and not from the context key `clipboard`, which keeps its value while the launcher is open.
        const copied = cl.host.ambient.clipboardContent(cl.setting("ambient.privateTypes"))
        if (REFUSALS[copied.kind]) { cl.alert(REFUSALS[copied.kind]); return undefined }
        const text = copied.kind === "text" ? copied.text + cl.setting("appendSeparator") + item.text : item.text
        await cl.executeCommand("system.copy", { text })
        if (copied.kind === "text") cl.alert("Added to the clipboard")
        return undefined
    }

    return {
        name: "selection", displayName: "Selected Text", version: "0.1.1",
        description: "Uses the text that is selected in any app: looks it up, searches the web for it, copies it or adds it to what you copied. Look Up opens the Dictionary app.",
        categories: ["Text"],
        permissions: { "Control of Other Apps": "to read the selected text" },
        privacy: "Search the Web sends the selected text to your search engine. The other commands send nothing.",
        links: { Dictionary: "https://support.apple.com/guide/dictionary/welcome/mac" },
        configuration: {
            appendSeparator: { type: "string", default: "\n\n", editPresentation: "multilineText", description: "What Append to Clipboard puts between two texts. A blank line at first." },
        },
        commands: [
            command("lookUp", "Look Up", "book", (text) =>
                cl.executeCommand("system.open", { target: `dict://${encodeURIComponent(text.trim())}`, title: "Look Up" })),
            command("searchWeb", "Search the Web", "magnifyingglass", (text) =>
                cl.executeCommand("browser.searchWeb", { query: text.trim() })),
            command("copy", "Copy", "doc.on.doc", (text) => cl.executeCommand("system.copy", { text }), "wholeSelectedText"),
            {
                id: "selection.appendToClipboard", title: "Append to Clipboard", description: "Adds the selected text to what you copied.", category: "Selection", keywords: ["add", "collect", "quote", "copy"], icon: { symbol: "doc.on.clipboard" },
                // Only the selection: the text of another row can be a part of what it stands for.
                args: { item: { kind: "text", when: "id == 'selectedText'", current: "wholeSelectedText", preferCurrent: true, optional: true } },
                run: append,
            },
        ],
        context: { selectedText: () => selected(MAX_LENGTH), wholeSelectedText: () => selected(MAX_WHOLE), selectionTooLong: () => (cl.host.selection.read()?.length ?? 0) > MAX_WHOLE },
    }
}
