/**
 * ```launcher
 * # Pick what is in front of you, and see what can be done with it
 * type context
 * press return
 * press down
 * press return
 * ```
 *
 * ## The open document
 *
 * `cmd+.` also lists the file that is open in the window in front, such as a PDF in Preview. All commands on a file work with it, without a way through Finder: copy its path, show it in Finder, send it, or open it with another app.
 *
 * `Copy Path`, `Copy`, `Reveal in Finder`, `Quick Look`, `Open in Editor`, `Open in Terminal` and `Open With…` take it by themselves, also on [a key of their own](../configure/keys.md). In Finder they take what is selected there. To take another file, find it with `cmd+p` and press `cmd+k`. `Rename…`, `Move to…` and `Compress` take the open document only from `cmd+.`.
 *
 * The app has to tell macOS which file it shows, and not every app does. Nothing is listed for such an app, for a new document that is not saved, for a web page, and for the folder of a terminal.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Says "command" where it said "action".
 *
 * ## For keys and plugins of your own
 *
 * - The `context ` picker (`cmd+.`): the items of `finderSelection`, `activeTab`, `selectedText`, `openDocument` and `focusedWindow`; a pick opens the actions.
 */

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
        name: "context", displayName: "Context", version: "0.1.1",
        description: "Lists what you can do with what is in front of you: the files selected in Finder, the web page, the selected text, the open document and the window. Press cmd+. in the launcher to open it.",
        categories: ["The Launcher"],
        permissions: { "Control of Other Apps": "to read the selected text and the open document" },
        sources: { context: { mode: "list", pickers: ["context"], rows } },
        pickers: [{ name: "context", description: "What you are working on now: the Finder selection, the web page, the selected text, the open document and the window, with the commands for each.", title: "Context", prefix: "context ", placeholder: "Commands for what is in front", empty: "Nothing in front", order: "given" }],
        keybindings: [{ key: "cmd+.", command: "quickOpen", args: { query: "context " } }],
    }
}
