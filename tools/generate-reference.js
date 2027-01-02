// Makes the pages of the group Reference from what the plugins declare: all default keys, all lists, all commands, and the
// settings of the launcher itself. generate-pages.js has them with the other pages.

"use strict"

const { prose, code, table, settingsTable, shipped } = require("./lib/plugin-facts.js")

function lists() {
    const { plugins, pickers } = shipped()
    const shown = pickers.filter((picker) => picker.prefix || picker.palette !== false)
        .map((picker) => ({ ...picker, each: plugins.find(({ name }) => name === picker.plugin) })).sort((a, b) => a.title.localeCompare(b.title, "en"))
    const off = (each) => each.isOff ? ", off by default" : ""
    return `# All lists and prefixes

A list shows things of one sort, such as your open windows or your bookmarks. To open one, type its name or a part of it in the launcher and press Return: \`tabs\` opens **Tabs**. \`?\` shows all lists in the launcher.

A prefix opens a list as you type. At first only ${shown.filter(({ prefix }) => prefix).map(({ title, prefix }) => `**${title}** (${code(prefix)})`).join(", ").replace(/, ([^,]*)$/, " and $1")} have one. That of a word ends with a space. You can [give any list a prefix](configure/lists.md#a-prefix-of-your-own), or [a key](configure/keys.md).

A list comes with its plugin. If the plugin is off, [switch it on](extensions/spoons.md#switch-a-plugin-on-or-off) first.

${table(["List", "What it shows", "Prefix", "Plugin", "Name in `settings.json`"], shown.map(({ title, name, prefix, description, each }) => [prose(title), prose(description ?? ""), prefix ? code(prefix) : "", `[${each.displayName}](plugins/${each.name}.md)${off(each)}`, code(name)]))}

The last column is only for those who write their settings by hand: [\`pickers\`](configure/lists.md) changes a list by this name.
`
}

/** @param {string[]} categories The topics of the plugins, in their order */
function commands(categories) {
    const { plugins } = shipped()
    const all = plugins.flatMap((each) => each.commands.map((command) => ({ ...command, each })))
    const chapter = (name) => {
        const rows = all.filter(({ each }) => each.categories[0] === name).sort((a, b) => a.each.displayName.localeCompare(b.each.displayName, "en") || a.title.localeCompare(b.title, "en"))
        return rows.length ? [`## ${name}\n\n${table(["Command", "Plugin", "Id"], rows.map(({ title, id, each }) => [prose(title), `[${each.displayName}](plugins/${each.name}.md)${each.isOff ? ", off by default" : ""}`, code(id)]))}`] : []
    }
    return `# All commands

Every command that comes with the launcher, by topic. In the launcher, type \`>\` to search them. The id is for [a key](configure/keys.md), [an alias](configure/search.md#aliases-favorites-and-fallbacks) or [a list of your own](configure/lists.md#lists-of-commands). What a command does is on the page of its plugin.

The commands of a Spoon are on [its own page](plugins/README.md#spoons).

${categories.flatMap(chapter).join("\n\n")}
`
}

// As the pages write a key: cmd+shift+p, and the return key by its name.
const MODIFIERS = ["ctrl", "alt", "cmd", "shift"]
const keyName = (key) => key.split("+").map((part) => part === "enter" ? "return" : part).sort((a, b) => (MODIFIERS.indexOf(a) + 1 || 9) - (MODIFIERS.indexOf(b) + 1 || 9)).join("+")

// The conditions of the default keys in words. One that is not here is shown as it is.
const ONLY = {
    "viewItem && !isActions": "the cursor is at the end of the text",
    "hasCompletion && !isActions": "grey letters follow your text",
    "hasCompletion": "the text can be completed",
    "isActions": "the commands on a row are open",
    "hasQuery": "something is typed",
    "hasPreviousInput": "the field is empty",
    "isCompact": "no rows are shown yet",
}
function inWords(clause) {
    const kinds = clause.split(" || ").map((each) => /^viewItem == '(\w+)'$/.exec(each)?.[1])
    if (kinds.every(Boolean)) return `the row is of the kind ${kinds.join(" or ")}`
    return ONLY[clause] ?? code(clause)
}
// The keys of the launcher itself, which no plugin declares and nobody can change.
const FIXED = [["return", "Open or run the highlighted row"], ["escape", "Go back one step, and close the launcher from the first list"]]

function keys() {
    const { plugins, pickers, commands: known, keybindings } = shipped()
    const titleOf = (id) => known.find((each) => each.id === id)?.title ?? id
    const listOf = ({ picker, query }) => pickers.find((each) => each.name === picker || query && each.prefix === query)?.title
    const does = ({ command, args = {} }) => command === "quickOpen" && listOf(args) ? `Open the list ${listOf(args)}` : titleOf(command)
    const isOff = ({ source }) => plugins.some(({ name, isOff: off }) => off && source === `plugin ${name}`)
    /** @type {{ key: string, last?: string, text: string, only: string, isGlobal: boolean, command: string, row?: number }[]} */
    const rows = []
    for (const entry of keybindings.filter((each) => !isOff(each))) {
        const row = entry.args?.index
        const before = rows.at(-1)
        // The keys of the first ten rows are one line.
        if (row !== undefined && before?.command === entry.command && before.row === row - 1) { Object.assign(before, { last: keyName(entry.key), row, text: `Pick one of the first ${row + 1} rows` }); continue }
        rows.push({ key: keyName(entry.key), text: does(entry), only: entry.when ? inWords(entry.when) : "", isGlobal: entry.global, command: entry.command, row })
    }
    const shown = ({ key, last }) => code(key) + (last ? ` to ${code(last)}` : "")
    const tiles = pickers.filter(({ commands: entries }) => Array.isArray(entries) && entries.some(({ mnemonic }) => mnemonic)).map(({ title, name, plugin, presenter, commands: entries }) => {
        const opener = known.find((each) => each.plugin === plugin && /^Show (Controls|Home)$/.test(each.title))
        const says = [opener && `${code(`${opener.category}: ${opener.title}`)} opens it.`, presenter !== "keyPanel" && `It has a search field until you [give ${code(name)} tiles](configure/lists.md#lists-of-commands).`].filter(Boolean).join(" ")
        return `## ${title}\n\n${says ? `${says}\n\n` : ""}${table(["Key", "What it does"], entries.filter(({ mnemonic }) => mnemonic)
            .map((entry) => [code(entry.mnemonic), prose(entry.title ?? (entry.picker ? pickers.find((each) => each.name === entry.picker)?.title ?? entry.picker : titleOf(entry.command)))]))}`
    })
    return `# All default keys

These keys are there before you change anything. This page prints on one sheet, to lie beside the keyboard. You can [change each of them](configure/keys.md), and \`cmd+k\` on a command gives it a key of its own.

## In every app

${table(["Key", "What it does"], rows.filter(({ isGlobal }) => isGlobal).map((each) => [shown(each), prose(each.text)]))}

## While the launcher is open

${table(["Key", "What it does", "Only if"], [...FIXED.map(([key, text]) => [code(key), text, ""]), ...rows.filter(({ isGlobal }) => !isGlobal).map((each) => [shown(each), prose(each.text), each.only])])}

In the lists below one letter is enough, where they are drawn as tiles. That needs the Spoon [KeyPanel](plugins/keypanel.md).

${tiles.join("\n\n")}
`
}

const reference = () => `# Settings of the launcher

These are the settings of the launcher itself. The commands and settings of a plugin are on [its own page](plugins/README.md), and the lists are in [All lists and prefixes](lists.md). Examples are in [Search and ranking](configure/search.md), [Lists](configure/lists.md) and [Look](configure/look.md).

${settingsTable(shipped().settings.filter(([key]) => key.startsWith("quickOpen.") || ["pickers", "contextKeys"].includes(key)))}
`

/**
 * The pages, by file.
 * @param {string[]} categories
 */
const made = (categories) => ({ "docs/lists.md": lists(), "docs/commands.md": commands(categories), "docs/keys.md": keys(), "docs/reference.md": reference() })

module.exports = { made }
