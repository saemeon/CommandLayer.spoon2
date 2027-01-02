/**
 * ```launcher
 * # Open in lazygit asks for a project
 * type lazygit
 * press return
 * press down
 * ```
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a folder.
 *
 * ## For keys and plugins of your own
 *
 * - `lazygit.open` with `{ folder }` (an item with `path`).
 */

// Opens a folder or a project in lazygit, in the terminal the setting `terminal.application` names.

"use strict"

function plugin(cl) {
    const title = "Open in lazygit"

    function open({ folder }) {
        // An argument given by id is not checked, and terminal.run without a folder takes the home folder.
        if (typeof folder?.path !== "string" || folder.path === "") { cl.alert("No folder for lazygit"); return }
        // You leave lazygit by quitting it, so its window has nothing to stay open for.
        return cl.executeCommand("terminal.run", { cmd: ["lazygit"], target: folder.path, title, keepOpen: false })
    }

    return {
        name: "lazygit", displayName: "lazygit", version: "0.1.1",
        description: "Opens a folder or project in lazygit, a git program for the terminal. Pick Open in lazygit, or press cmd+k on a folder.",
        categories: ["Developer Tools"],
        links: { lazygit: "https://github.com/jesseduffield/lazygit" },
        requires: ["lazygitInstalled"],
        context: { lazygitInstalled: { title: "lazygit", instant: true, get: () => cl.host.hasProgram("lazygit"), hint: "brew install lazygit" } },
        commands: [{
            id: "lazygit.open", title, icon: { symbol: "arrow.triangle.branch" },
            args: { folder: { kind: "folder", placeholder: "Which folder", empty: "No folders" } },
            run: open,
        }],
    }
}

module.exports = plugin
