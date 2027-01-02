// A few apps, as Spotlight lists them, and a person's alias for one.

"use strict"

const APPS = [["Firefox", "org.mozilla.firefox"], ["FaceTime", "com.apple.FaceTime"], ["Mail", "com.apple.mail"], ["Font Book", "com.apple.FontBook"], ["Notes", "com.apple.Notes"]]
    .map(([label, id]) => ({ kind: "app", id, label, path: `/Applications/${label}.app` }))

module.exports = {
    uses: ["apps"],
    services: { applications: { running: () => [], frontmost: () => null }, expand: (path) => path, fs: { exists: () => false } },
    answers: (command) => command === "/usr/bin/mdfind" ? {
        stdout: APPS.map(({ id, label, path }) => `${path}   kMDItemCFBundleIdentifier = ${id}   kMDItemDisplayName = ${label}`).join("\n"),
    } : undefined,
    settings: { "aliases.commands": [{ alias: "ff", command: "apps.open", args: { app: APPS[0] } }] },
}
