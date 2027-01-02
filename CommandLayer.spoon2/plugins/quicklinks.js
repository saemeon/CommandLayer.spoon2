/**
 * ```launcher
 * # A text that finds nothing can be searched for on a website
 * type graph theory
 * press return
 * press down
 * ```
 *
 * A quicklink is a link with a name. Type the name and press `return` to open it. These web searches are there by default:
 *
 * - Search Google Scholar
 * - Search GitHub
 * - Search GitHub Repositories
 * - Search npm
 * - Search MDN
 * - Search Stack Overflow
 *
 * They have no prefix. Pick one and type the text, or type the text first: when it finds nothing, the row `Open Link with Text` lists them.
 *
 * ```launcher
 * # A typed text is sent to a link, or to another command that takes one
 * type berlin
 * press shift+cmd+k
 * ```
 *
 * ## Your own links
 *
 * Add them in the settings window, or in `settings.json`:
 *
 * ```json
 * "quicklinks.links": [
 *     { "title": "Hammerspoon Documentation", "url": "https://www.hammerspoon.org/docs/" },
 *     { "title": "Search Issues on GitHub", "url": "https://github.com/search?type=issues&q=${query}", "prefix": "gh " },
 *     { "title": "Look Up in Scholar", "url": "https://scholar.google.com/scholar?q=${selectedText}" }
 * ]
 * ```
 *
 * A list of your own in `settings.json` takes the place of the shipped one, so copy the searches that you want to keep. In the settings window they are rows: change one, take it out, or add your own beside them. `[]` leaves no link.
 *
 * `${query}` is what you type. With the example above, `gh hammerspoon` searches at once. The other [placeholders](../configure/entries.md#placeholders) work too.
 *
 * What you type or copy is encoded, so that it stays one part of the address: `owner/repo` becomes `owner%2Frepo`. If a link needs the text as it is, add `:/raw`:
 *
 * ```json
 * "quicklinks.links": [
 *     { "title": "Open Repository", "url": "https://github.com/${query:/raw}", "prefix": "repo " }
 * ]
 * ```
 *
 * With `/raw` the text can change where the link leads and what it asks the website for. Use it only after the name of the website and a `/`, and only for a text that you know.
 *
 * Two more fields say how a link opens:
 *
 * ```json
 * "quicklinks.links": [
 *     { "title": "Mail", "url": "https://mail.example.com", "revealIfOpen": true },
 *     { "title": "Shared Calendar", "url": "https://calendar.example.com", "application": "org.mozilla.firefox" }
 * ]
 * ```
 *
 * - `revealIfOpen` goes to the tab that shows the page, when there is one. It looks in Safari and in the Chromium browsers that run. The address has to be the same. A `/` at the end does not count, and a part after `#` counts only when your link has one. A page that sends you on to another address is not found.
 * - `application` is the bundle id of the app that opens the link, in place of your browser. `osascript -e 'id of app "Firefox"'` prints the one of Firefox. With both fields, only the tabs of that app are looked at.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): `:/raw` in a placeholder leaves the text as it is, such as `owner/repo`.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `quicklink` (with `url`).
 * - Context keys: `hasTextQuicklinks`.
 * - `quicklinks.open` with `{ url, query, application, revealIfOpen }`, `quicklinks.openWithText` with `{ link, query }`, `quicklinks.copyUrl`.
 */

// Links a person names in a setting. A link with `${query}` in its URL takes typed text.

"use strict"

const { fillWhole, keysOf, hasHoles } = require("../lib/fill.js")

const HOLE = "${query}"

// Shipped as the default of the setting, so a list of the person's own takes their place.
const SEARCHES = [
    { title: "Search Google Scholar", url: "https://scholar.google.com/scholar?q=${query}" },
    { title: "Search GitHub", url: "https://github.com/search?q=${query}" },
    { title: "Search GitHub Repositories", url: "https://github.com/search?type=repositories&q=${query}" },
    { title: "Search npm", url: "https://www.npmjs.com/search?q=${query}" },
    { title: "Search MDN", url: "https://developer.mozilla.org/en-US/search?q=${query}" },
    { title: "Search Stack Overflow", url: "https://stackoverflow.com/search?q=${query}" },
]

// The replacement is a function: in a text, `$&` and `$'` would mean something.
const fillHole = (text, value) => text.replaceAll(HOLE, () => value)

const isText = (value) => typeof value === "string" && value.trim() !== ""

function labelOf(link, text) {
    if (link.title.includes(HOLE)) return fillHole(link.title, text || "…")
    return text ? `${link.title} for “${text}”` : link.title
}

function plugin(cl) {
    const takesText = (link) => keysOf(link.url).includes("query")

    /**
     * How a link opens, as `browser.open` takes it.
     * @param {{ application?: string, revealIfOpen?: boolean }} link
     */
    const wayOf = ({ application, revealIfOpen }) => ({ ...(application ? { application } : {}), ...(revealIfOpen ? { revealIfOpen } : {}) })

    // The row is the item: `quicklinks.openWithText` takes it as its link and then asks for the text.
    const itemOf = (link) => ({ kind: "quicklink", id: link.title, url: link.url, takesText: true, label: link.title, ...wayOf(link) })
    const textRow = (link, text) => ({
        ...itemOf(link), label: labelOf(link, text), args: { link: itemOf(link) },
        description: "Quicklink that takes text", icon: { symbol: "magnifyingglass" }, command: "quicklinks.openWithText",
    })

    const rows = () => cl.setting("links").map((link) => takesText(link) ? textRow(link, "") : {
        kind: "quicklink", id: link.title, url: link.url, label: link.title, description: contextOf(link.url).length ? `Quicklink with ${contextOf(link.url).join(" and ")}` : "Quicklink",
        icon: { symbol: "link" }, ...(hasHoles(link.url) ? { command: "quicklinks.open", args: { url: link.url, ...wayOf(link) } } : { command: "browser.open", args: { page: { url: link.url }, ...wayOf(link) } }),
    })

    // What the link takes from what is in front, beside typed text.
    const contextOf = (url) => keysOf(url).filter((key) => key !== "query")

    // Nothing is opened half filled: a search for an empty text would look like an answer.
    async function open({ url, query, ...way }, ctx) {
        const filled = await fillWhole(cl, ctx, url, { what: "link", title: "Open Link", escape: encodeURIComponent, values: { query } })
        if (filled === undefined) return undefined
        return cl.executeCommand("browser.open", { page: { url: filled }, ...wayOf(way) })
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
        name: "quicklinks", displayName: "Quicklinks", version: "0.1.1",
        description: "Searches websites such as Google Scholar and GitHub for the text you type, and opens links that you name in the settings.",
        categories: ["Web", "Your Own Entries"],
        privacy: "The text that you type goes to the website of the link.",
        configuration: {
            links: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "url"], properties: {
                title: { type: "string", description: "The name of the row." }, url: { type: "string", description: "Its address; ${query} is the text you type, ${selectedText} the text that is selected, ${clipboard} the text that is copied, ${date} today." },
                prefix: { type: "string", description: "Typed first, it fills the text at once. A word ends with a space." },
                application: { type: "string", description: "The bundle id of the app that opens it, such as org.mozilla.firefox; empty for your browser." },
                revealIfOpen: { type: "boolean", default: false, description: "Go to the tab that shows the page, when it is open in Safari or a Chromium browser." },
            } }, default: SEARCHES, description: "Your own links, in place of the web searches that are here at first. A ${query} in the url takes typed text; typing the prefix and the text fills it at once. A context key, such as ${selectedText} or ${clipboard}, is filled from what is in front, and ${date} with the date. ${query:/downcase} and the like change a value, and ${query:/raw} leaves it as it is." },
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
                    return open({ url: link.url, query, ...wayOf(link) }, ctx)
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
