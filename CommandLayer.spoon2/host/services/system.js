// Opening things with the system, keys, the lock and the clipboard.

"use strict"

module.exports = (host) => ({
    // Opens a URL or a path, or several, as /usr/bin/open does.
    open(target, options = {}) {
        const args = []
        if (options.bundle) args.push("-b", options.bundle)
        if (options.application) args.push("-a", options.application)
        if (options.reveal) args.push("-R")
        if (options.text) args.push("-t")
        return host.exec("/usr/bin/open", [...args, ...[].concat(target)])
    },

    // The bundle id of the app that opens web addresses.
    defaultBrowser: () => hs.urlevent.getDefaultHandler("https"),

    // An environment variable of the app, or undefined.
    env: (name) => hs.appinfo.environment[name],

    // Presses a key with modifiers in the app that has focus.
    keyStroke: (modifiers, key) => hs.eventtap.keyStroke(modifiers, key),

    // The modifier keys that are held down now. Caps lock and fn change no shortcut.
    heldModifiers: () => hs.eventtap.currentModifiers().filter((name) => ["cmd", "alt", "ctrl", "shift"].includes(name)),

    isDark: () => hs.hostinfo.interfaceStyle() === "dark",

    lockScreen: () => hs.power.lockScreen(),
    sleep: () => hs.power.systemSleep(),
    startScreenSaver: () => hs.power.startScreensaver(),

    clipboard: {
        read: () => hs.pasteboard.readString(),
        write: (text) => hs.pasteboard.writeString(text),
        // The files themselves, as Finder copies them.
        writeFiles: (paths) => hs.pasteboard.writeURLs(paths.map((path) => hs.fs.urlFromPath(path))),
    },
})
