// Word prefixes for the lists and commands that ship without one, as a person can give them. With
// them a test gets into a list by typing.

"use strict"

const { plugin } = require("./fakehost.js")

const LISTS = {
    "menus": "menus ",
    "bluetooth": "bluetooth ",
    "tabs": "tabs ",
    "bookmarks": "bookmarks ",
    "history": "history ",
    "calendar": "calendar ",
    "reminders": "reminders ",
    "newEvent": "event ",
    "claude.sessions": "sessions ",
    "emoji": "emoji ",
    "icons": "icons ",
    "collection": "collection ",
    "colors": "color ",
    "displays": "displays ",
    "docker": "docker ",
    "files": "files ",
    "files.folders": "folders ",
    "files.downloads": "downloads ",
    "findspoons": "find spoons ",
    "repositories": "repos ",
    "pullRequests": "prs ",
    "issues": "issues ",
    "keepawake": "awake ",
    "linear": "linear ",
    "maccy.history": "clipboard ",
    "new": "new ",
    "notes": "notes ",
    "notion": "notion ",
    "obsidian": "obsidian ",
    "papers": "doi ",
    "processes": "processes ",
    "processes.ports": "ports ",
    "projects": "projects ",
    "screenshots": "screenshots ",
    "shortcuts": "shortcuts ",
    "slack": "slack ",
    "slackMessages": "slack search ",
    "spaces": "spaces ",
    "spoons": "spoons ",
    "states": "states ",
    "systemsettings": "systemsettings ",
    "tldr": "tldr ",
    "todoist": "todoist ",
    "uv": "uv ",
    "vpn": "vpn ",
    "windows": "windows ",
    "zellij": "zellij ",
    "zotero": "zotero ",
    "zoxide": "zoxide ",
}
const COMMANDS = {
    "ai.ask": "ask ",
    "brew.install": "brew install ",
    "brew.search": "brew search ",
    "brew.info": "brew info ",
    "calendar.addReminder": "remind ",
    "chatgpt.ask": "chatgpt ",
    "claude.ask": "claude ",
    "fm.run": "do ",
    "gemini.ask": "gemini ",
    "imdb.search": "imdb ",
    "largetype.showTyped": "large ",
    "notes.newNote": "note ",
    "obsidian.appendToDailyNote": "daily ",
    "perplexity.ask": "perplexity ",
    "uv.installTool": "uv install ",
}

const given = (entries, key, prefixes) => entries?.map((entry) => prefixes[entry[key]] ? { ...entry, prefix: prefixes[entry[key]] } : entry)

/**
 * A shipped plugin whose lists and commands have a word prefix.
 * @param {string} name
 */
function prefixed(name) {
    const shipped = plugin(name)
    return Object.assign((cl) => {
        const declaration = shipped(cl)
        const panel = declaration.panel && { ...declaration.panel, prefix: LISTS[name] }
        return { ...declaration, ...(panel ? { panel } : {}), ...(declaration.pickers ? { pickers: given(declaration.pickers, "name", LISTS) } : {}), ...(declaration.commands ? { commands: given(declaration.commands, "id", COMMANDS) } : {}) }
    }, shipped)
}

module.exports = { prefixed }
