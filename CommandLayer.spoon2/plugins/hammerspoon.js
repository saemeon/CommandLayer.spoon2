/**
 * `Hammerspoon: Restart` quits Hammerspoon 2 and opens it again. `System: Restart…` restarts the Mac.
 *
 * ## Changelog
 *
 * - 0.2.1 (2027-01-02): `Restart` waits until Hammerspoon 2 has quit before it opens it again.
 * - 0.2.0 (2027-01-02): `Restart` quits Hammerspoon 2 and opens it again.
 *
 * ## For keys and plugins of your own
 *
 * - `hammerspoon.reload`, `hammerspoon.restart`, `hammerspoon.openConsole`, `hammerspoon.openSettings` (its own menu item, as there is no call), `hammerspoon.openConfigFolder`.
 */

// Hammerspoon 2 itself: reload it, open its console, its settings and its config folder.

"use strict"

// It outlives Hammerspoon 2, waits until that has quit, and opens it. When it does not quit, nothing happens.
const OPEN_AGAIN = '( for i in $(seq 60); do kill -0 "$2" 2>/dev/null || { sleep 1; /usr/bin/open -b "$1"; exit; }; sleep 0.5; done ) </dev/null >/dev/null 2>&1 &'

module.exports = (cl) => ({
    name: "hammerspoon", displayName: "Hammerspoon", version: "0.2.1",
    description: "Reloads or restarts Hammerspoon, and opens its console, its settings and the folder with its files.",
    categories: ["Your Own Entries"],
    links: { Hammerspoon: "https://github.com/Hammerspoon/hammerspoon2" },
    commands: [
        {
            id: "hammerspoon.reload", title: "Reload", category: "Hammerspoon", icon: { symbol: "arrow.clockwise" },
            // A moment later, so the reload does not end the kernel while it is still running the pick.
            run: () => { cl.host.after(0.1, () => cl.host.hammerspoon.reload()) },
        },
        {
            id: "hammerspoon.restart", title: "Restart", description: "Quits Hammerspoon and opens it again.", category: "Hammerspoon", icon: { symbol: "arrow.clockwise.circle" },
            confirm: "Restart Hammerspoon?",
            run: async () => {
                const { id, pid } = cl.host.hammerspoon.info()
                const { code } = await cl.host.exec("/bin/sh", ["-c", OPEN_AGAIN, "sh", id, String(pid)])
                if (code !== 0 || !cl.host.applications.quit(id)) cl.alert("Could not restart Hammerspoon")
            },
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
