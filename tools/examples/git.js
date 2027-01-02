// Three repositories that are not there, with the branches of one.

"use strict"

const FOLDERS = ["website", "launcher", "thesis"].map((name) => ({ kind: "project", id: `/Users/me/Git/${name}`, label: name, description: "~/Git", path: `/Users/me/Git/${name}`, icon: { symbol: "folder" } }))
const BRANCHES = [["main", "*", "2 hours ago", "Shorten the front page"], ["new-search", " ", "yesterday", "Find a page by its commands"], ["dark-mode", " ", "5 days ago", "Take the colours of the system"], ["fix-links", " ", "3 weeks ago", "Correct two links"]]

module.exports = {
    uses: [() => ({ name: "projects", kinds: { project: "folder" }, sources: { projects: { mode: "list", kinds: ["project"], pickers: [], rows: () => FOLDERS } } })],
    services: { expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: (path) => path.endsWith("/.git"), isDirectory: () => true } },
    answers: (command, args) => command === "git" && args.includes("branch") ? { stdout: `${BRANCHES.map(([name, ...rest]) => [`refs/heads/${name}`, ...rest].join("\t")).join("\n")}\n` } : undefined,
}
