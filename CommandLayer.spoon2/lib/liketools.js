// What makes the launcher like another one: settings and keys that go over those of a profile.
// From the manuals of the tools, read on 2027-01-02. How Alfred and Spotlight order what they find is
// not written there, so nothing is said about it here.

"use strict"

const OPEN_SETTINGS = { key: "cmd+,", command: "workbench.openSettings" }
const ALT_SPACE = { key: "alt+space", command: "quickOpen", global: true }
const isFile = "viewItem == 'file' || viewItem == 'folder'"
/** Shows an app or a file in Finder. */
const reveal = (key) => [{ key, command: "apps.revealInFinder", when: "viewItem == 'app'" }, { key, command: "files.revealInFinder", when: isFile }]
const alias = (name, command) => ({ alias: name, command })
// As in the presets of the plugin Ranking, which the settings window offers.
const ranking = (usage, whenTyped, learn, unused = "given") => ({ "quickOpen.ranker": "ranking", "ranking.usage": usage, "ranking.whenTyped": whenTyped, "ranking.learn": learn, "ranking.unused": unused })

/** @type {Record<string, { settings: Record<string, any>, keybindings: { key: string, command: string, args?: object, when?: string, global?: boolean }[] }>} */
const TOOLS = {
    Raycast: {
        settings: { "quickOpen.showRowKeys": false, "richchooser.layout": "standard", "richchooser.theme": "Graphite", "quickOpen.compact": false, ...ranking("frecency", "tiebreak", true) },
        keybindings: [
            ALT_SPACE, OPEN_SETTINGS, ...reveal("cmd+enter"),
            { key: "ctrl+n", command: "quickOpen.selectNext" }, { key: "ctrl+p", command: "quickOpen.selectPrevious" },
            { key: "backspace", command: "quickOpen.back", when: "activePicker != 'root'" },
            { key: "cmd+w", command: "quickOpen.hide" }, { key: "cmd+f", command: "favorites.add" },
            { key: "shift+cmd+up", command: "favorites.moveUp" }, { key: "shift+cmd+down", command: "favorites.moveDown" },
        ],
    },
    Alfred: {
        settings: {
            "richchooser.layout": "spacious", "richchooser.footer": false, "richchooser.theme": "Graphite", "quickOpen.compact": true, "quickOpen.showRowKeys": true,
            pickers: { files: { prefix: "open " } },
            "aliases.commands": [
                alias("lock", "system.lockScreen"), alias("sleep", "system.sleep"), alias("sleepdisplays", "system.sleepDisplays"), alias("screensaver", "system.startScreenSaver"),
                alias("restart", "system.restart"), alias("shutdown", "system.shutDown"), alias("logout", "system.logOut"), alias("emptytrash", "system.emptyTrash"), alias("eject", "system.eject"),
                alias("quitall", "apps.quitAll"), alias("volup", "media.volumeUp"), alias("voldown", "media.volumeDown"), alias("mute", "media.mute"), alias("snip", "snippets.insert"),
            ],
            "quicklinks.links": [
                { title: "Search Google", url: "https://www.google.com/search?q=${query}", prefix: "google " },
                { title: "Search Wikipedia", url: "https://en.wikipedia.org/w/index.php?search=${query}", prefix: "wiki " },
                { title: "Search Amazon", url: "https://www.amazon.com/s?k=${query}", prefix: "amazon " },
                { title: "Search Google Maps", url: "https://www.google.com/maps/search/${query}", prefix: "maps " },
            ],
        },
        keybindings: [
            ALT_SPACE, OPEN_SETTINGS, ...reveal("cmd+enter"),
            { key: "space", command: "quickOpen", args: { picker: "files" }, when: "activePicker == 'root'" },
            { key: "cmd+y", command: "files.quickLook", when: isFile },
            { key: "alt+cmd+c", command: "quickOpen", args: { picker: "maccy.history" }, global: true },
        ],
    },
    Spotlight: {
        settings: {
            "quickOpen.showRowKeys": false,
            "richchooser.layout": "spacious", "richchooser.footer": false, "richchooser.theme": "Graphite", "quickOpen.compact": true,
            pickers: { applications: { title: "Applications", sources: ["apps"] } },
        },
        keybindings: [
            { key: "cmd+space", command: "quickOpen", global: true }, ...reveal("cmd+r"),
            { key: "cmd+1", command: "quickOpen", args: { picker: "applications" } }, { key: "cmd+2", command: "quickOpen", args: { picker: "files" } },
            { key: "cmd+3", command: "quickOpen", args: { picker: "commands" } }, { key: "cmd+4", command: "quickOpen", args: { picker: "maccy.history" } },
        ],
    },
    // Its keys cmd+p and cmd+shift+p are there without this.
    "VS Code": {
        settings: { "quickOpen.showRowKeys": false, "richchooser.layout": "compact", "quickOpen.compact": false, "quickOpen.matchType": "words", "quickOpen.preserveInput": 0, ...ranking("recency", "first", false, "alphabetical") },
        keybindings: [OPEN_SETTINGS, { key: "ctrl+r", command: "quickOpen", args: { picker: "projects" } }, { key: "ctrl+w", command: "quickOpen", args: { picker: "windows" } }],
    },
}

const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const has = (all, value) => all.some((each) => JSON.stringify(each) === JSON.stringify(value))

/**
 * One value over another. Lists and objects are put together, so that a person keeps what is theirs.
 * @param {any} under
 * @param {any} over
 */
function laidOver(under, over) {
    if (Array.isArray(under) && Array.isArray(over)) return [...under, ...over.filter((each) => !has(under, each))]
    if (!isObject(under) || !isObject(over)) return over
    return { ...under, ...Object.fromEntries(Object.entries(over).map(([key, value]) => [key, laidOver(under[key], value)])) }
}

module.exports = { TOOLS, laidOver, has }
