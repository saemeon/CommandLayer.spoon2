// Four favorites of a person: an app, a folder, a command and a list.

"use strict"

module.exports = {
    uses: ["apps", "files", "windows"],
    services: {
        home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), openDocument: () => null,
        fs: { exists: () => true, isDirectory: () => true, list: () => [], read: () => null, modified: () => 0 },
        applications: { running: () => [], frontmost: () => null }, windows: { list: () => [], focused: () => null, displays: () => [], observe() {}, unobserve() {} },
    },
    settings: { "favorites.commands": [
        { command: "apps.open", args: { app: { kind: "app", id: "com.apple.mail", label: "Mail", path: "/System/Applications/Mail.app" } }, icon: { app: "com.apple.mail" } },
        { command: "files.open", args: { target: { kind: "folder", id: "/Users/me/Git/thesis", label: "thesis", path: "/Users/me/Git/thesis" } } },
        "files.newFolder", { command: "quickOpen", args: { picker: "windows" } },
    ] },
}
