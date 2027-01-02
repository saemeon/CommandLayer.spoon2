// Two vaults with a few notes, the one changed last first.

"use strict"

const VAULTS = { vaults: { a: { path: "/Users/me/Notes", ts: 2, open: true }, b: { path: "/Users/me/Thesis", ts: 1 } } }
const NOTES = ["Notes/Meetings/Meeting with Anna.md", "Thesis/Chapter 2.md", "Notes/Recipes/Lentil soup.md",
    "Thesis/Meetings/Meeting on the data.md", "Notes/Reading list.md", "Notes/Meetings/Meeting with Ben.md"]

module.exports = {
    services: { home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: () => true, read: (path) => path.endsWith("/obsidian.json") ? JSON.stringify(VAULTS) : null } },
    answers: (command, args) => command === "/usr/bin/find" ? {
        stdout: NOTES.map((path, index) => `${900 - index} /Users/me/${path}`).filter((line) => line.includes(args[0])).join("\n"),
    } : undefined,
}
