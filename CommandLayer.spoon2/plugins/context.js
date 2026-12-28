// What the world points at now, as rows: what is selected in Finder, the page in front, the
// selected text and the window in front. The commands on each come from the other plugins.

"use strict"

const joined = (...parts) => parts.filter(Boolean).join(" · ")

// The context keys that hold an item, the most specific first, and the second line of each row.
// The label stays the item's own: commands use it, as a page's title in a Markdown link.
const SUBJECTS = [
    { key: "finderSelection", describe: (item) => joined("In Finder", item.paths?.length > 1 ? `${item.paths.length} selected` : item.description) },
    { key: "activeTab", describe: (item) => joined("Page in front", item.description) },
    { key: "selectedText", describe: (item) => item.text?.trim().replace(/\s+/g, " ") },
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

    // The actions of the most specific thing, as small tiles beside the pointer.
    async function showActionsAtPointer(args, ctx) {
        for (const { key } of SUBJECTS) {
            const item = await cl.contextValue(ctx, key)
            if (item) return cl.executeCommand("quickOpen", { item, presenter: "pointerPanel" })
        }
        cl.alert("Nothing is in front")
    }

    return {
        name: "context",
        commands: [{ id: "context.showActionsAtPointer", title: "Show Actions at Pointer", category: "Context", icon: { symbol: "scope" }, run: showActionsAtPointer }],
        sources: { context: { mode: "list", pickers: ["context"], rows } },
        pickers: [{ name: "context", title: "Context", prefix: "context ", placeholder: "Actions for what is in front", empty: "Nothing in front", order: "given" }],
        keybindings: [{ key: "cmd+.", command: "quickOpen", args: { query: "context " } }],
    }
}
