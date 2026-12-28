// Opening things with the system, and the clipboard.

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

    clipboard: {
        read: () => hs.pasteboard.readString(),
        write: (text) => hs.pasteboard.writeString(text),
    },
})
