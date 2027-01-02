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

    /** The volumes that can be ejected: disks, sticks, disk images and shares, but not the Mac's own. */
    ejectable: () => Object.entries(hs.fs.volumes() ?? {}).filter(([, volume]) => !volume.isRootFileSystem && !volume.isInternal && volume.isBrowsable !== false)
        .map(([path, { name, isLocal = true, totalCapacity = 0 }]) => ({ path, name: name ?? path.split("/").pop() ?? path, isLocal, size: totalCapacity })),

    clipboard: {
        read: () => hs.pasteboard.readString(),
        write: (text) => hs.pasteboard.writeString(text),
        // With the marker of nspasteboard.org that password managers set, so that clipboard histories leave it out.
        writePrivate: (text) => hs.pasteboard.writeObjects({ "public.utf8-plain-text": text, "org.nspasteboard.ConcealedType": "" }),
        // A private text for a while. Gives what ends it, unless something else was copied since: the copy from before is back, or nothing is there.
        lend(text, { isPutBack = true } = {}) {
            const before = isPutBack ? hs.pasteboard.readItems() : []
            hs.pasteboard.writeObjects({ "public.utf8-plain-text": text, "org.nspasteboard.ConcealedType": "" })
            const count = hs.pasteboard.changeCount
            return () => {
                if (hs.pasteboard.changeCount !== count) return
                if (!before.length || !hs.pasteboard.writeItems(before)) hs.pasteboard.clear()
            }
        },
        // The formatted form of a copy, or null. A caller looks first whether the copy is private.
        readHTML: () => hs.pasteboard.readHTML(),
        // The files themselves, as Finder copies them.
        writeFiles: (paths) => hs.pasteboard.writeURLs(paths.map((path) => hs.fs.urlFromPath(path))),
        // One copy in several forms, such as a text and its HTML, each under its type.
        writeForms: (forms) => hs.pasteboard.writeObjects(forms),
        // Bytes as Base64, such as a picture.
        writeData: (base64, type) => hs.pasteboard.writeData(base64, type),
    },
})
