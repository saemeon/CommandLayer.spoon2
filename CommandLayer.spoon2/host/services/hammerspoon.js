// Hammerspoon 2 itself: its reload, its console, and what it is called and where its config is.

"use strict"

module.exports = () => ({
    hammerspoon: {
        reload: () => hs.reload(),
        openConsole: () => hs.openConsole(),
        // `configDir` follows a config file that was moved in Hammerspoon 2's settings.
        info: () => ({ id: hs.appinfo.bundleIdentifier, name: hs.appinfo.appName, configDir: hs.appinfo.configDir }),
    },
})
