// The media keys.

"use strict"

module.exports = () => ({
    // Presses a system key, by its name in hs.eventtap.systemKeys. It goes to macOS, not to the app in front.
    systemKeyStroke: (key) => hs.eventtap.systemKeyStroke(key),
})
