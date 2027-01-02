// Files from three folders, which a person collected before.

"use strict"

const FILES = ["Documents/Report 2026.pdf", "Desktop/Photo of the team.jpg", "Downloads/Ticket Lisbon.pdf"].map((path) => `/Users/me/${path}`)

module.exports = {
    uses: ["files", (cl) => { setImmediate(() => cl.executeCommand("collection.add", { target: FILES })); return { name: "collected" } }],
    services: {
        home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), openDocument: () => null,
        fs: { exists: () => true, isDirectory: (path) => !/\.\w+$/.test(path), list: () => [], read: () => null, modified: () => 0 },
    },
}
