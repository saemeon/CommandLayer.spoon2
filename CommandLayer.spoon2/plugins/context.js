// What the world points at now, as rows: what is selected in Finder, the page in front, the
// selected text, the open document and the window in front. The commands on each come from the other plugins.

"use strict"

const joined = (...parts) => parts.filter(Boolean).join(" · ")

// The context keys that hold an item, the most specific first, and the second line of each row.
// The label stays the item's own: commands use it, as a page's title in a Markdown link.
const SUBJECTS = [
    { key: "finderSelection", describe: (item) => joined("In Finder", item.paths?.length > 1 ? `${item.paths.length} selected` : item.description) },
    { key: "activeTab", describe: (item) => joined("Page in front", item.description) },
    { key: "selectedText", describe: (item) => item.text?.trim().replace(/\s+/g, " ") },
    { key: "openDocument", describe: (item) => joined("Open document", item.description) },
    { key: "focusedWindow", describe: (item) => joined("In front", item.description) },
]

module.exports = (cl) => {
    // A row with no command and no picker opens its actions.
    const row = (item, describe) => ({
        ...item, command: undefined, args: undefined, picker: undefined,
        description: describe(item), icon: item.icon ?? (item.path ? { file: item.path } : undefined),
    })

    // Waits for the slow keys: a page that landed late would leave the highlight on the window
    // below it. A key whose plugin is switched off has no value.
    async function rows(query, ctx) {
        const items = await Promise.all(SUBJECTS.map(({ key }) => cl.contextValue(ctx, key)))
        return items.flatMap((item, index) => item ? [row(item, SUBJECTS[index].describe)] : [])
    }

    return {
        name: "context", displayName: "Context",
        description: "Lists what you can do with what is in front of you: the files selected in Finder, the web page, the selected text, the open document and the window. Press cmd+. in the launcher to open it.",
        categories: ["The Launcher"],
        permissions: { "Control of Other Apps": "to read the selected text and the open document" },
        sources: { context: { mode: "list", pickers: ["context"], rows } },
        pickers: [{ name: "context", description: "What you are working on now: the Finder selection, the web page, the selected text, the open document and the window, with the actions for each.", title: "Context", prefix: "context ", placeholder: "Actions for what is in front", empty: "Nothing in front", order: "given" }],
        keybindings: [{ key: "cmd+.", command: "quickOpen", args: { query: "context " } }],
    }
}
