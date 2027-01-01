// The text selected in the app in front: Look Up, Search the Web, Copy.

"use strict"

// Look Up and a search take a word or a phrase. A longer selection is left out, not cut:
// Copy would copy less than was selected.
const MAX_LENGTH = 1000
// For what reads a whole page: a question to Claude, reading aloud.
const MAX_WHOLE = 50000

module.exports = (cl) => {
    function selected(most) {
        const text = cl.host.selection.read()
        if (typeof text !== "string" || text.length > most || text.trim() === "") return undefined
        // The id is not the text: history is kept under it, in a file.
        return { kind: "text", id: "selectedText", label: "Selected text", text, icon: { symbol: "text.quote" } }
    }

    // Without a selection there is nothing to choose from, so the command says so and does not ask.
    const command = (id, title, symbol, run) => ({
        id: `selection.${id}`, title, category: "Selection", icon: { symbol },
        args: { item: { kind: "text", current: "selectedText", preferCurrent: true, optional: true } },
        run: ({ item }) => {
            if (typeof item?.text !== "string" || item.text.trim() === "") { cl.alert("No text selected"); return undefined }
            return run(item.text)
        },
    })

    return {
        name: "selection", displayName: "Selected Text",
        description: "Uses the text that is selected in any app: looks it up, searches the web for it or copies it. Look Up opens the Dictionary app.",
        links: { Dictionary: "https://support.apple.com/guide/dictionary/welcome/mac" },
        commands: [
            command("lookUp", "Look Up", "book", (text) =>
                cl.executeCommand("system.open", { target: `dict://${encodeURIComponent(text.trim())}`, title: "Look Up" })),
            command("searchWeb", "Search the Web", "magnifyingglass", (text) =>
                cl.executeCommand("browser.searchWeb", { query: text.trim() })),
            command("copy", "Copy", "doc.on.doc", (text) => cl.executeCommand("system.copy", { text })),
        ],
        context: { selectedText: () => selected(MAX_LENGTH), wholeSelectedText: () => selected(MAX_WHOLE), selectionTooLong: () => (cl.host.selection.read()?.length ?? 0) > MAX_WHOLE },
    }
}
