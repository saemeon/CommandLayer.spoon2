// Texts of the person's own, pasted with their placeholders filled in, and Raycast's snippet search
// for the snippets that Raycast keeps.

"use strict"

const { fillWhole } = require("../lib/fill.js")

const RAYCAST = "/Applications/Raycast.app"
const SEARCH_SNIPPETS = "raycast://extensions/raycast/snippets/search-snippets"
const SHORT = 60

const textOf = ({ body }) => [].concat(body).join("\n")

function short(text) {
    const line = text.trim().replace(/\s+/g, " ")
    return line.length > SHORT ? `${line.slice(0, SHORT)}…` : line
}

module.exports = (cl) => {
    const installed = () => cl.host.fs.exists(RAYCAST)

    const open = () => cl.executeCommand("system.open", { target: SEARCH_SNIPPETS, title: "Raycast's snippet search" })

    // The row names the snippet and does not carry its text, so what is saved of a row does not either.
    const rows = () => cl.setting("snippets").map((snippet) => ({
        kind: "snippet", id: snippet.title, label: snippet.title, description: short(textOf(snippet)), icon: { symbol: "text.quote" },
        command: "snippets.insert", args: { snippet: snippet.title },
    }))

    async function insert({ snippet: given }, ctx) {
        const title = given?.id ?? given
        const snippet = cl.setting("snippets").find((each) => each.title === title)
        if (!snippet) { cl.alert(`There is no snippet "${title}" in snippets.snippets`); return undefined }
        const text = await fillWhole(cl, ctx, textOf(snippet), { what: "snippet", title })
        return text === undefined ? undefined : cl.executeCommand("system.paste", { text })
    }

    return {
        name: "snippets", displayName: "Snippets",
        description: "Pastes texts that you keep in the settings, with the date, the clipboard or your answers filled in. Opens Raycast's search for snippets too, for those that Raycast keeps.",
        links: { "search for snippets": "https://manual.raycast.com/snippets", Raycast: "https://www.raycast.com" },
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
            {
                id: "snippets.open", title: "Search Snippets", category: "Raycast", icon: { symbol: "text.quote" },
                when: "snippetsInstalled", requires: ["snippetsInstalled"], run: open,
            },
        ],
        sources: { "snippets.list": { mode: "list", kinds: ["snippet"], pickers: ["root"], rows } },
        context: {
            hasSnippets: () => cl.setting("snippets").length > 0,
            snippetsInstalled: { title: "Raycast", instant: true, get: installed, hint: "brew install --cask raycast" },
        },
    }
}
