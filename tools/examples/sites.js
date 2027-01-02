// The commands of one made-up site, which is open in the browser in front.

"use strict"

const SITE = { name: "Player", match: "player\\.example/watch", commands: [
    { title: "Mute", keys: "m" }, { title: "Next Video", keys: "shift+n" }, { title: "Theatre Mode", keys: "t" }, { title: "Go to Comments", js: "scrollTo(0, 900)" },
] }
const CHROME = "com.google.Chrome"

module.exports = {
    uses: ["apps", "browser"],
    services: {
        userDir: () => "/Users/me/launcher", expand: (path) => path, defaultBrowser: () => CHROME, env: () => undefined,
        fs: {
            list: (folder) => folder.endsWith("/sites") ? ["player.jsonc"] : [], exists: () => false, modified: () => 0,
            read: (path) => path.endsWith("/player.jsonc") ? JSON.stringify(SITE) : null,
        },
        applications: { running: () => [{ id: CHROME }], frontmost: () => ({ id: CHROME, name: "Chrome" }) },
    },
    answers: (command, args) => command === "/usr/bin/osascript" && args[1].includes("active tab of front window") ? {
        stdout: "https://player.example/watch?v=1\nA Walk through Lisbon\n",
    } : undefined,
}
