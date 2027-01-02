// A few files, which `mdfind` finds by their names.

"use strict"

const FILES = ["Documents/Report 2026.pdf", "Documents/Report 2026.numbers", "Git/website/report.md", "Desktop/Report draft.txt", "Documents/Taxes/Tax return 2026.pdf", "Downloads/Ticket Lisbon.pdf"].map((path) => `/Users/me/${path}`)

module.exports = {
    services: {
        home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"),
        fs: { exists: () => true, isDirectory: (path) => !/\.\w+$/.test(path), list: () => [], read: () => null, modified: () => 0 },
    },
    answers: (command, args) => {
        if (!command.endsWith("mdfind")) return undefined
        // Without a name it asks for those used last.
        return { stdout: (args.includes("-name") ? FILES.filter((path) => path.split("/").at(-1).toLowerCase().includes(args.at(-1).toLowerCase()))
            : FILES.map((path, index) => `${path}   kMDItemLastUsedDate = 2027-01-0${9 - index} 08:00:00 +0000`)).join("\n") }
    },
}
