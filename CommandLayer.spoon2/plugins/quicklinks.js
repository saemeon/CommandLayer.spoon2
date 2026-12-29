// Links a person names in a setting. A link with `${query}` in its URL takes typed text.

"use strict"

const { fill, keysOf, asker, Left } = require("../lib/fill.js")

const HOLE = "${query}"

// The replacement is a function: in a text, `$&` and `$'` would mean something.
const fillHole = (text, value) => text.replaceAll(HOLE, () => value)

const isText = (value) => typeof value === "string" && value.trim() !== ""

function labelOf(link, text) {
    if (link.title.includes(HOLE)) return fillHole(link.title, text || "…")
    return text ? `${link.title} for “${text}”` : link.title
}

function plugin(cl) {
    const takesText = (link) => link.url.includes(HOLE)

    // The row is the item: `quicklinks.openWithText` takes it as its link and then asks for the text.
    const itemOf = (link) => ({ kind: "quicklink", id: link.title, url: link.url, takesText: true, label: link.title })
    const textRow = (link, text) => ({
        ...itemOf(link), label: labelOf(link, text), args: { link: itemOf(link) },
        description: "Quicklink that takes text", icon: { symbol: "magnifyingglass" }, command: "quicklinks.openWithText",
    })

    const rows = () => cl.setting("links").map((link) => takesText(link) ? textRow(link, "") : {
        kind: "quicklink", id: link.title, url: link.url, label: link.title, description: contextOf(link.url).length ? `Quicklink with ${contextOf(link.url).join(" and ")}` : "Quicklink",
        icon: { symbol: "link" }, ...(contextOf(link.url).length ? { command: "quicklinks.open", args: { url: link.url } } : { command: "browser.open", args: { page: { url: link.url } } }),
    })

    // What the link takes from what is in front, beside typed text.
    const contextOf = (url) => keysOf(url).filter((key) => key !== "query")

    // Nothing is opened half filled: a search for an empty text would look like an answer.
    async function open({ url, query }, ctx) {
        const read = async (key) => {
            const value = key === "query" ? query : await cl.contextValue(ctx, key)
            // An item in the context, such as the selected text, stands for its text or address.
            return typeof value === "object" && value !== null && !url.includes(`\${${key}.`) ? value.text ?? value.url ?? value.path : value
        }
        for (const key of keysOf(url)) {
            const value = await read(key)
            if (value === undefined || value === null || value === "") { cl.alert(`There is no ${key} now, which the link needs`); return undefined }
        }
        let filled
        try {
            filled = await fill(url, read, encodeURIComponent, asker(cl, "Open Link"))
        } catch (error) {
            // A question that was left opens nothing.
            if (error instanceof Left) return undefined
            throw error
        }
        return cl.executeCommand("browser.open", { page: { url: filled } })
    }

    // A link's own prefix with text after it: one pick opens the filled URL.
    function prefixRows(query) {
        const made = []
        for (const link of cl.setting("links")) {
            if (!link.prefix || !takesText(link) || !query.startsWith(link.prefix)) continue
            const text = query.slice(link.prefix.length).trim()
            // With no text yet it is the link's own row, which the kernel then shows once.
            made.push({ ...textRow(link, text), first: true, ...(text ? { key: `quicklink:prefix:${link.title}`, args: { query: text } } : {}) })
        }
        return made
    }

    return {
        name: "quicklinks", displayName: "Quicklinks",
        description: "Opens links that you name in the settings. A link can take text you type, for example to search one website.",
        configuration: {
            links: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "url"], properties: {
                title: { type: "string", description: "The name of the row." }, url: { type: "string", description: "Its address; ${query} is the text you type, ${selectedText} the text that is selected." },
                prefix: { type: "string", description: "Typed first, it fills the text at once. A word ends with a space." },
            } }, default: [], description: "Your own links. A ${query} in the url takes typed text; typing the prefix and the text fills it at once. A context key, such as ${selectedText}, is filled from what is in front." },
        },
        commands: [
            { id: "quicklinks.open", run: open },
            {
                id: "quicklinks.openWithText", title: "Open Link with Text", category: "Quicklinks", icon: { symbol: "magnifyingglass" },
                when: "hasTextQuicklinks",
                args: {
                    link: { when: "viewItem == 'quicklink' && takesText", pick: "quicklinks.links", placeholder: "Which link" },
                    query: { text: true, placeholder: "Text for the link" },
                },
                run: ({ link, query }, ctx) => {
                    if (!isText(link?.url)) { cl.alert("Quicklinks: there is no link to open"); return undefined }
                    return open({ url: link.url, query }, ctx)
                },
            },
            {
                id: "quicklinks.copyUrl", title: "Copy URL", category: "Quicklinks", icon: { symbol: "link" },
                args: { link: { kind: "quicklink", pick: "quicklinks.links", placeholder: "Which link", empty: "No links in quicklinks.links" } },
                run: ({ link }) => cl.executeCommand("system.copy", { text: link.url }),
            },
        ],
        sources: {
            "quicklinks.links": { mode: "list", kinds: ["quicklink"], pickers: ["root"], rows },
            "quicklinks.prefix": { mode: "search", pickers: ["root"], rows: prefixRows },
        },
        context: { hasTextQuicklinks: () => cl.setting("links").some(takesText) },
    }
}

module.exports = plugin
