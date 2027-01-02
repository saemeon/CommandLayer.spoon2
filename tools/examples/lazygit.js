// Three projects that are not there.

"use strict"

const FOLDERS = ["website", "launcher", "thesis"]
    .map((name) => ({ kind: "project", id: `/Users/me/Git/${name}`, label: name, description: `Project · ~/Git/${name}`, path: `/Users/me/Git/${name}`, icon: { symbol: "folder" } }))

module.exports = { uses: ["terminal", () => ({ name: "projects", kinds: { project: "folder" }, sources: { projects: { mode: "list", kinds: ["project"], pickers: [], rows: () => FOLDERS } } })] }
