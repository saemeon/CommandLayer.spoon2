// Three snippets of a person's own.

"use strict"

const FILE = "/Users/me/launcher/snippets/mine.code-snippets"
const SNIPPETS = {
    Reply: { prefix: "reply", body: ["Dear ${1:name},", "", "thank you for your message.", "", "Kind regards", "Ada"], description: "An answer to a mail" },
    "Reply with a Date": { prefix: "date", body: "Does ${1:day} suit you?", description: "A question for a day" },
    Address: { prefix: "addr", body: ["Bahnhofstrasse 1", "8001 Zurich"], description: "For letters" },
}

module.exports = {
    uses: ["form"],
    services: {
        userDir: () => "/Users/me/launcher", expand: (path) => path.replace(/^~/, "/Users/me"),
        fs: { list: (folder) => FILE.startsWith(`${folder}/`) ? [FILE.split("/").at(-1)] : [], read: (path) => path === FILE ? JSON.stringify(SNIPPETS) : null, exists: (path) => path === FILE, modified: () => 1, isDirectory: () => false },
    },
}
