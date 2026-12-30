// Raycast's snippet search: Raycast keeps, searches and expands the snippets.

"use strict"

const RAYCAST = "/Applications/Raycast.app"
const SEARCH_SNIPPETS = "raycast://extensions/raycast/snippets/search-snippets"

module.exports = (cl) => {
    const installed = () => cl.host.fs.exists(RAYCAST)

    const open = () => cl.executeCommand("system.open", { target: SEARCH_SNIPPETS, title: "Raycast's snippet search" })

    return {
        name: "snippets", displayName: "Snippets",
        description: "Opens Raycast's search for snippets. Raycast keeps the snippets and inserts them; the launcher only opens its search.",
        links: { "search for snippets": "https://manual.raycast.com/snippets", Raycast: "https://www.raycast.com" },
        requires: ["snippetsInstalled"],
        commands: [{
            id: "snippets.open", title: "Search Snippets", category: "Raycast", icon: { symbol: "text.quote" },
            when: "snippetsInstalled", run: open,
        }],
        context: { snippetsInstalled: { title: "Raycast", instant: true, get: installed, hint: "brew install --cask raycast" } },
    }
}
