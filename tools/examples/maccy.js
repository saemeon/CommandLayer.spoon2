// What a person copied today, as `sqlite3` gives it from Maccy's database.

"use strict"

const COPIES = [
    { text: "https://www.visitlisboa.com/en", files: [] }, { text: "Dear Anna, thank you for the lovely evening.", files: [] }, { text: "#4F46E5", files: [] },
    { text: "", picture: 284_000, title: "Ticket 2048, platform 3", files: [] }, { text: "", files: ["file:///Users/me/Documents/Report%202026.pdf"] }, { text: "Bahnhofstrasse 1, 8001 Zurich", pinned: 1, files: [] },
].map((copy, index) => ({ id: index + 1, title: "", pinned: 0, picture: null, copied: 820_000_000 - index * 600, ...copy, files: JSON.stringify(copy.files) }))

module.exports = {
    services: { home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), now: () => (978_307_200 + 820_000_300) * 1000, fs: { exists: () => true, isDirectory: (path) => !/\.\w+$/.test(path) } },
    answers: (command, args) => command === "/bin/sh" && args.at(-1).includes("ZHISTORYITEM") ? { stdout: JSON.stringify(COPIES) } : undefined,
}
