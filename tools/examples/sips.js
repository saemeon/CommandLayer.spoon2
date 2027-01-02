// Two pictures among other files.

"use strict"

const FILES = ["Lisbon.jpg", "Report 2026.pdf", "Garden.heic"]
    .map((name) => ({ kind: "file", id: `/Users/me/Documents/${name}`, path: `/Users/me/Documents/${name}`, label: name, description: "~/Documents", icon: { symbol: "doc" } }))

module.exports = {
    uses: [() => ({ name: "files", sources: { files: { mode: "list", kinds: ["file"], pickers: ["root"], rows: () => FILES } } })],
    services: { home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: () => true, isDirectory: () => false } },
}
