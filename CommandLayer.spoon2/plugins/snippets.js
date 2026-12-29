// Raycast's snippet search: Raycast keeps, searches and expands the snippets.

"use strict"

const RAYCAST = "/Applications/Raycast.app"
const SEARCH_SNIPPETS = "raycast://extensions/raycast/snippets/search-snippets"

module.exports = (cl) => {
    const installed = () => cl.host.fs.exists(RAYCAST)

    function open() {
        // A key or a call runs the command whatever its `when` says.
        if (!installed()) { cl.alert("No snippets app is installed"); return undefined }
        return cl.executeCommand("system.open", { target: SEARCH_SNIPPETS, title: "Raycast's snippet search" })
    }

    return {
        name: "snippets", displayName: "Snippets",
        description: "Opens Raycast's search for snippets. Raycast keeps the snippets and inserts them; the launcher only opens its search.",
        requires: { name: "Raycast", installed, install: "brew install --cask raycast" },
        commands: [{
            id: "snippets.open", title: "Search Snippets", category: "Raycast", icon: { symbol: "text.quote" },
            when: "snippetsInstalled", run: open,
        }],
        context: { snippetsInstalled: installed },
    }
}
