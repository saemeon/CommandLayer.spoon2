/**
 * ## For keys and plugins of your own
 *
 * - `hammerspoon.reload`, `hammerspoon.openConsole`, `hammerspoon.openSettings` (its own menu item, as there is no call), `hammerspoon.openConfigFolder`.
 */

// Hammerspoon 2 itself: reload it, open its console, its settings and its config folder.

"use strict"

module.exports = (cl) => ({
    name: "hammerspoon", displayName: "Hammerspoon", version: "0.1.0",
    description: "Reloads Hammerspoon, and opens its console, its settings and the folder with its files.",
    categories: ["Your Own Entries"],
    links: { Hammerspoon: "https://github.com/Hammerspoon/hammerspoon2" },
    commands: [
        {
            id: "hammerspoon.reload", title: "Reload", category: "Hammerspoon", icon: { symbol: "arrow.clockwise" },
            // A moment later, so the reload does not end the kernel while it is still running the pick.
            run: () => { cl.host.after(0.1, () => cl.host.hammerspoon.reload()) },
        },
        {
            id: "hammerspoon.openConsole", title: "Open Console", category: "Hammerspoon", icon: { symbol: "terminal" },
            run: () => cl.host.hammerspoon.openConsole(),
        },
        {
            // Hammerspoon 2 has no call that opens its settings window, so its own menu item does.
            id: "hammerspoon.openSettings", title: "Open Settings", category: "Hammerspoon", icon: { symbol: "gearshape" },
            run: () => {
                const { id, name } = cl.host.hammerspoon.info()
                return cl.executeCommand("appmenus.select", { app: id, path: [name, "Settings…"] })
            },
        },
        {
            id: "hammerspoon.openConfigFolder", title: "Open Config Folder", category: "Hammerspoon", icon: { symbol: "folder" },
            run: () => cl.executeCommand("system.open", { target: cl.host.hammerspoon.info().configDir }),
        },
    ],
})
