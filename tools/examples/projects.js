// The recent folders of VS Code, one of them on a server, the folders that zoxide counts, and a folder of repositories.

"use strict"

const HOME = "/Users/me"
const recent = (path, more) => ({ id: "openRecentFolder", uri: { scheme: "file", path, ...more } })
const RECENT = { lastKnownMenubarData: { menus: { File: { items: [
    recent(`${HOME}/Git/website`), recent("/srv/shop", { scheme: "vscode-remote", authority: "ssh-remote+web-server" }), recent(`${HOME}/Git/thesis`),
] } } } }

module.exports = {
    settings: { "projects.folders": ["~/Git"] },
    services: {
        home: HOME, expand: (path) => path.replace(/^~/, HOME),
        fs: {
            modified: () => 1, read: (path) => path.endsWith("storage.json") ? JSON.stringify(RECENT) : null,
            exists: (path) => path !== `${HOME}/Git/.git`, isDirectory: () => true, list: () => ["launcher", "thesis", "weather-map", "website"],
        },
    },
    answers: (command) => command === "zoxide" ? { stdout: `${HOME}/Git/launcher\n${HOME}/Git/website\n` } : undefined,
}
