// Two projects, and the lines of one that `rg` can find.

"use strict"

const FOLDERS = ["website", "launcher"]
    .map((name) => ({ kind: "project", id: `/Users/me/Git/${name}`, label: name, description: `Project · ~/Git/${name}`, path: `/Users/me/Git/${name}`, icon: { symbol: "folder" } }))
const LINES = [
    ["index.html", 12, "<h1>Welcome to the garden</h1>"], ["about.md", 3, "We opened the garden in May."],
    ["about.md", 18, "The garden is open from nine to five."], ["style.css", 40, ".garden { color: green }"], ["todo.md", 7, "Water the plants"],
]

module.exports = {
    uses: [() => ({ name: "projects", kinds: { project: "folder" }, sources: { projects: { mode: "list", kinds: ["project"], pickers: [], rows: () => FOLDERS } } })],
    services: { home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: () => true, isDirectory: () => true } },
    answers: (command, args) => {
        if (command !== "rg") return undefined
        const [text, folder] = args.slice(args.indexOf("--") + 1)
        return { stdout: LINES.filter(([, , line]) => line.toLowerCase().includes(text.toLowerCase())).map(([file, ...rest]) => [`${folder}/${file}`, ...rest].join("\x1f")).join("\n") }
    },
}
