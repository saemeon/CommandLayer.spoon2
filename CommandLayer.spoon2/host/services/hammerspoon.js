// Hammerspoon 2 itself: its reload, its console, and what it is called and where its config is.

"use strict"

/** @type {(() => void) | null} */
let ours = null

module.exports = () => ({
    hammerspoon: {
        // Hammerspoon 2 calls this for a click on its Dock icon when its settings say so, and shows
        // the console otherwise. One from the person's config stays.
        onRelaunch(fn) {
            if (hs.onRelaunch && hs.onRelaunch !== ours) return
            hs.onRelaunch = ours = fn
        },
        reload: () => hs.reload(),
        openConsole: () => hs.openConsole(),
        // `configDir` follows a config file that was moved in Hammerspoon 2's settings.
        info: () => ({ id: hs.appinfo.bundleIdentifier, name: hs.appinfo.appName, pid: hs.appinfo.pid, configDir: hs.appinfo.configDir }),
    },
})
