// A few installed apps, as `mdfind` lists them. Two of them run.

"use strict"

const APPS = [["Safari", "com.apple.Safari"], ["Notes", "com.apple.Notes"], ["Mail", "com.apple.mail"], ["Music", "com.apple.Music"], ["Keynote", "com.apple.Keynote"]]

module.exports = {
    services: {
        home: "/Users/me", expand: (path) => path.replace(/^~/, "/Users/me"), fs: { exists: () => false },
        applications: { running: () => APPS.slice(0, 2).map(([name, id]) => ({ id, name })), frontmost: () => null },
    },
    answers: (command) => command.endsWith("mdfind") ? { stdout: APPS.map(([name, id]) => `/Applications/${name}.app   kMDItemCFBundleIdentifier = ${id}   kMDItemDisplayName = ${name}`).join("\n") } : undefined,
}
