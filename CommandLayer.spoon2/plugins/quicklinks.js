// Links a person names in a setting. A link with `${query}` in its URL takes typed text.

"use strict"

const HOLE = "${query}"

// The replacement is a function: in a text, `$&` and `$'` would mean something.
const fillHole = (text, value) => text.replaceAll(HOLE, () => value)

const isText = (value) => typeof value === "string" && value.trim() !== ""

function labelOf(link, text) {
    if (link.title.includes(HOLE)) return fillHole(link.title, text || "…")
    return text ? `${link.title} for “${text}”` : link.title
}

function plugin(cl) {
    const reported = new Set()

    // The links that read. A wrong entry is a problem, shown once.
    function readLinks() {
        const links = []
        for (const [index, entry] of cl.setting("links").entries()) {
            if (isText(entry?.title) && isText(entry.url) && (entry.prefix === undefined || isText(entry.prefix))) {
                links.push(entry)
                continue
            }
            const message = `quicklinks.links, entry ${index + 1}: needs a title and a url, and a prefix that is a text if it has one`
            if (!reported.has(message)) cl.problem(message)
            reported.add(message)
        }
        return links
    }

    const takesText = (link) => link.url.includes(HOLE)

    // The row is the item: `quicklinks.openWithText` takes it as its link and then asks for the text.
    const textRow = (link, text) => ({
        kind: "quicklink", id: link.title, url: link.url, takesText: true, label: labelOf(link, text),
        description: "Quicklink that takes text", icon: { symbol: "magnifyingglass" }, command: "quicklinks.openWithText",
    })

    const rows = () => readLinks().map((link) => takesText(link) ? textRow(link, "") : {
        kind: "quicklink", id: link.title, url: link.url, label: link.title, description: "Quicklink",
        icon: { symbol: "link" }, command: "browser.open", args: { page: { url: link.url } },
    })

    // A link's own prefix with text after it: one pick opens the filled URL.
    function prefixRows(query) {
        const made = []
        for (const link of readLinks()) {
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
            links: { type: "array", items: { type: "object", required: ["title", "url"], properties: { title: { type: "string" }, url: { type: "string" }, prefix: { type: "string" } } }, default: [], description: "Your own links, each { title, url, prefix }. A ${query} in the url takes typed text; typing the prefix and the text fills it at once." },
        },
        commands: [
            {
                id: "quicklinks.openWithText", title: "Open Link with Text", category: "Quicklinks", icon: { symbol: "magnifyingglass" },
                when: "hasTextQuicklinks",
                args: {
                    link: { when: "viewItem == 'quicklink' && takesText", pick: "quicklinks.links", placeholder: "Which link" },
                    query: { text: true, placeholder: "Text for the link" },
                },
                run: ({ link, query }) => {
                    if (!isText(link?.url)) { cl.alert("Quicklinks: there is no link to open"); return undefined }
                    return cl.executeCommand("browser.open", { page: { url: fillHole(link.url, encodeURIComponent(query)) } })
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
        context: { hasTextQuicklinks: () => readLinks().some(takesText) },
    }
}

module.exports = plugin
