/**
 * ```launcher
 * # Pages and databases are found by title
 * type notion
 * press return
 * type plan
 * ```
 *
 * ## Before you start
 *
 * Make a connection at [app.notion.com/developers/connections](https://app.notion.com/developers/connections), with "API token" as its authentication method. Its token is on the tab Configuration. Then choose under "Content access" which pages it may see: it finds no others. Only an owner of the workspace can make a connection.
 *
 * Enter it with `Set Token…`. It is kept in the [Keychain](../configure/settings.md#keys-and-tokens).
 *
 * ## Use it
 *
 * - **Notion** with a text finds pages and databases by title. Without a text it lists what was edited last. Pick one to open it.
 * - A new page takes a while until Notion's search finds it.
 * - `"notion.openIn": "app"` opens pages in Notion's app. Notion does not document the addresses for this, so it could stop working.
 * - The launcher changes nothing in Notion.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `notionPage` (with `url`).
 * - `notion.open` with `{ page }`; the source `notion.pages`, a search; off as shipped. Read only, through `lib/account.js`.
 */

// Notion through its API, version 2026-12-01 (https://developers.notion.com/reference/post-search):
// finds pages and databases by title. It changes nothing there.

"use strict"

const { account } = require("../lib/account.js")

const SEARCH = "https://api.notion.com/v1/search"
const VERSION = "2026-12-01"
const MOST = 25

/**
 * The title of a page, which is in the one property of the type `title`, or of a database.
 * @param {any} found
 * @returns {string}
 */
function titleOf(found) {
    const parts = found.object === "page" ? Object.values(found.properties ?? {}).find((property) => property?.type === "title")?.title : found.title
    return (Array.isArray(parts) ? parts : []).map((part) => part.plain_text ?? "").join("").trim() || "Untitled"
}

function plugin(cl) {
    const { request, notice } = account(cl, { name: "notion", displayName: "Notion", headers: [`Notion-Version: ${VERSION}`] })

    function rowOf(found) {
        // Since 2025 the API calls each table of a database a data source.
        const isPage = found.object === "page"
        const page = { kind: "notionPage", id: found.id, url: found.url, label: titleOf(found) }
        return {
            ...page, description: [isPage ? "Page" : "Database", String(found.last_edited_time ?? "").slice(0, 10)].filter(Boolean).join(" · "),
            icon: { symbol: isPage ? "doc.text" : "tablecells" }, command: "notion.open", args: { page },
        }
    }

    async function rows(text, ctx, signal) {
        const query = text.trim()
        try {
            const data = { page_size: MOST, ...(query ? { query } : { sort: { timestamp: "last_edited_time", direction: "descending" } }) }
            const { results = [] } = await request(SEARCH, { data, signal }) ?? {}
            // One that the token may not read comes without its address.
            return results.filter((found) => /^https:/.test(found.url ?? "") && !found.in_trash).map(rowOf)
        } catch (error) {
            return signal?.aborted ? [] : [notice(error)]
        }
    }

    const openPage = ({ page: { url } }) => cl.executeCommand("system.open", { target: cl.setting("openIn") === "app" ? url.replace(/^https:/, "notion:") : url })

    return {
        name: "notion", displayName: "Notion", version: "0.1.0",
        description: "Finds the pages and databases of your Notion by title and opens them. Without a text it lists what was edited last. Needs a token that you make in Notion, sees only the pages that you share with it there, and changes nothing.",
        categories: ["Work with Others"],
        privacy: "Your token and what you search for go to Notion.",
        links: { Notion: "https://www.notion.com" },
        configurationDefaults: { "notion.enabled": false },
        configuration: {
            token: { type: "string", secret: true, description: "The API token of a connection of yours. Make one at app.notion.com/developers/connections, and choose its pages there under Content access." },
            openIn: { type: "string", default: "browser", enum: ["browser", "app"], enumItemLabels: ["The browser", "Notion's app"], description: "Where a page opens." },
        },
        pickers: [{ name: "notion", title: "Notion", placeholder: "Find a page or database by its title", description: "The pages and databases of your Notion, by title.", empty: "Nothing found. A new page takes a while to be found, and your connection needs access to it" }],
        // Notion allows three requests in a second.
        sources: { "notion.pages": { mode: "search", delay: 0.4, kinds: ["notionPage"], pickers: ["notion"], rows } },
        commands: [{
            id: "notion.open", title: "Open in Notion", category: "Notion", icon: { symbol: "arrow.up.forward.app" }, palette: false,
            args: { page: { kind: "notionPage", pick: "notion.pages" } }, run: openPage,
        }],
    }
}

module.exports = Object.assign(plugin, { titleOf })
