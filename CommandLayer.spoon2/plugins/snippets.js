/**
 * Texts that you write often. Pick one in the launcher and it is pasted into the app in front.
 *
 * ```json
 * "snippets.snippets": [
 *     { "title": "Signature", "body": ["Kind regards", "Ada"] },
 *     { "title": "Meeting Notes", "body": "# ${input:Topic}\n${date:D MMMM YYYY}\n\n" },
 *     { "title": "Quote", "body": "> ${clipboard:/trim}" }
 * ]
 * ```
 *
 * - `body` is a text, or a list of its lines. Its [placeholders](../configuration.md#placeholders) are filled in first. When one has no value, or you leave a question, nothing is pasted.
 * - The text goes through the clipboard and stays there.
 * - "Insert Snippet…" shows only the snippets. A key pastes one with `"command": "snippets.insert", "args": { "snippet": "Signature" }`.
 * - A snippet does not appear by itself while you type. The Spoon [Snippets](https://github.com/treyg/hs2-spoons) does that. While it is loaded, the launcher shows the snippets that you gave it beside your own. It pastes them as they are, without placeholders. The Spoon's own `!date`, `!time` and `!ts` are not shown.
 * - If [Raycast](https://www.raycast.com) keeps your snippets, the row "Raycast: Search Snippets" of the plugin Raycast opens its search.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `snippet` (without its text).
 * - Context keys: `hasSnippets`.
 * - `snippets.insert` with `{ snippet }`, one of `snippets.snippets` by its title, or of the Spoon Snippets by its trigger.
 */

// Texts of the person's own, pasted with their placeholders filled in, and those of
// the Spoon Snippets.

"use strict"

const { fillWhole } = require("../lib/fill.js")

// https://github.com/treyg/hs2-spoons: it replaces a trigger while you type, and holds its texts by trigger.
const SPOON = "Snippets"
const SHORT = 60

const textOf = ({ body }) => [].concat(body).join("\n")

function short(text) {
    const line = text.trim().replace(/\s+/g, " ")
    return line.length > SHORT ? `${line.slice(0, SHORT)}…` : line
}

module.exports = (cl) => {
    // The row names the snippet and does not carry its text, so what is saved of a row does not either.
    const row = (title, description) => ({ kind: "snippet", id: title, label: title, description, icon: { symbol: "text.quote" }, command: "snippets.insert", args: { snippet: title } })

    const ownSnippet = (title) => cl.setting("snippets").find((each) => each.title === title)
    const spoonTexts = () => cl.host.spoons?.texts(SPOON, "snippets") ?? []

    // Of two with one name the first is shown, and `insert` takes that one too.
    const rows = () => [
        ...cl.setting("snippets").map((snippet) => row(snippet.title, short(textOf(snippet)))),
        ...spoonTexts().map(({ name, text }) => row(name, ["Spoon Snippets", text && short(text)].filter(Boolean).join(" · "))),
    ]

    // As the Spoon has it: what looks like a placeholder is a part of its text.
    async function insertOfSpoon(name) {
        const { value, error } = cl.host.spoons.text(SPOON, "snippets", name)
        if (error) throw new Error(error)
        return cl.executeCommand("system.paste", { text: value })
    }

    async function insert({ snippet: given }, ctx) {
        const title = given?.id ?? given
        const snippet = ownSnippet(title)
        if (!snippet && spoonTexts().some(({ name }) => name === title)) return insertOfSpoon(title)
        if (!snippet) { cl.alert(`There is no snippet "${title}" in snippets.snippets`); return undefined }
        const text = await fillWhole(cl, ctx, textOf(snippet), { what: "snippet", title })
        return text === undefined ? undefined : cl.executeCommand("system.paste", { text })
    }

    return {
        name: "snippets", displayName: "Snippets", version: "0.1.0",
        description: "Pastes texts that you keep in the settings, with the date, the copied text or your answers filled in, and the texts of the Spoon Snippets.",
        categories: ["Text", "Your Own Entries"],
        permissions: { "Control of Other Apps": "to paste" },
        links: { "Spoon Snippets": "https://github.com/treyg/hs2-spoons" },
        configuration: {
            snippets: {
                type: "array", default: [],
                description: "Your own texts. ${date}, ${clipboard}, ${selectedText} and other context keys are filled in; ${input:Name} asks you for a text and ${pick:one,two} for a choice.",
                items: { type: "object", additionalProperties: false, required: ["title", "body"], properties: {
                    title: { type: "string", description: "The name of the row." },
                    body: { type: ["string", "array"], minItems: 1, items: { type: "string" }, editPresentation: "multilineText", description: "The text that is pasted, or a list of its lines." },
                } },
            },
        },
        commands: [
            {
                id: "snippets.insert", title: "Insert Snippet…", category: "Snippets", keywords: ["paste", "template"], icon: { symbol: "text.quote" },
                when: "hasSnippets",
                args: { snippet: { kind: "snippet", pick: "snippets.list", placeholder: "Which snippet", empty: "No snippets in snippets.snippets" } },
                run: insert,
            },
        ],
        sources: { "snippets.list": { mode: "list", kinds: ["snippet"], pickers: ["root"], rows } },
        context: {
            hasSnippets: () => cl.setting("snippets").length > 0 || spoonTexts().length > 0,
        },
    }
}
