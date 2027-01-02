// The tasks of a person, as they are in tasks.json.

"use strict"

const TASKS = [
    { label: "Build Site", type: "shell", command: "make html", options: { cwd: "~/Git/website" } },
    { label: "Show Site", type: "open", command: "http://localhost:8000", dependsOn: "Build Site" },
    { label: "Back Up Photos", type: "shell", command: "rsync -a ~/Pictures /Volumes/Backup" },
    { label: "Archive This Page", type: "open", command: "https://web.archive.org/save/${url}" },
]

module.exports = {
    uses: ["terminal"],
    services: {
        home: "/Users/me", userDir: () => "/Users/me/launcher", expand: (path) => path.replace(/^~/, "/Users/me"), env: () => undefined,
        readUserFile: (name) => name === "tasks.json" ? JSON.stringify({ version: "2.0.0", tasks: TASKS }) : null, fs: { exists: () => false, read: () => null },
    },
}
