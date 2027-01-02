/**
 * ## For keys and plugins of your own
 *
 * - `imdb.search` with `{ query }`.
 */

// IMDb's search for films, series and people. On a page it finds, the plugins for Radarr and Sonarr
// offer to look the title up there.

"use strict"

const plugin = (cl) => ({
    name: "imdb", displayName: "IMDb", version: "0.1.0",
    description: "Searches IMDb in the browser for the film, series or person you type.",
    categories: ["Web"],
    privacy: "The text that you type goes to IMDb.",
    links: { IMDb: "https://www.imdb.com" },
    configurationDefaults: { "imdb.enabled": false },
    commands: [{
        id: "imdb.search", title: "Search for ${query}", category: "IMDb", keywords: ["film", "movie"], icon: { symbol: "magnifyingglass" },
        args: { query: { text: true, placeholder: "Search IMDb" } },
        run: ({ query }) => cl.executeCommand("browser.open", { page: { url: `https://www.imdb.com/find/?q=${encodeURIComponent(query)}` } }),
    }],
})

module.exports = plugin
