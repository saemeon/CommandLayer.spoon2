/**
 * ## For keys and plugins of your own
 *
 * - `largetype.show` with `{ item }`, `largetype.showTyped` with `{ query }`.
 */

// Shows a text in letters as large as the screen allows, for someone across the room.

"use strict"

// More would not be large any more.
const MOST = 500

module.exports = (cl) => {
    function show(given) {
        const text = given.trim()
        if (!text) { cl.alert("No text selected"); return }
        cl.host.largeType.show(text.length > MOST ? `${text.slice(0, MOST)}…` : text)
    }

    return {
        name: "largetype", displayName: "Large Type", version: "0.1.0",
        description: "Shows the selected text, or what you type, in large letters across the screen, such as a phone number or a code. A click or escape takes it away.",
        categories: ["Text"],
        permissions: { "Control of Other Apps": "to read the selected text" },
        commands: [
            {
                id: "largetype.show", title: "Show in Large Type", category: "Large Type", keywords: ["big", "zoom"], icon: { symbol: "textformat.size" },
                args: { item: { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true } }, run: ({ item }) => show(item?.text ?? (typeof item === "string" ? item : "")),
            },
            {
                id: "largetype.showTyped", title: "Show ${query} in Large Type", category: "Large Type", icon: { symbol: "textformat.size" },
                args: { query: { text: true, placeholder: "Text to show in large letters" } }, run: ({ query }) => show(query),
            },
        ],
        dispose: () => cl.host.largeType?.hide(),
    }
}
