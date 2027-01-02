// Makes the pages of the group Reference from what the plugins declare: all lists, all commands, and the settings
// of the launcher itself. generate-pages.js has them with the other pages.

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

const reference = () => `# Settings of the launcher

These are the settings of the launcher itself. The commands and settings of a plugin are on [its own page](plugins/README.md), and the lists are in [All lists and prefixes](lists.md). Examples are in [Search and ranking](configure/search.md), [Lists](configure/lists.md) and [Look](configure/look.md).

${settingsTable(shipped().settings.filter(([key]) => key.startsWith("quickOpen.") || ["pickers", "contextKeys"].includes(key)))}
`

/**
 * The pages, by file.
 * @param {string[]} categories
 */
const made = (categories) => ({ "docs/lists.md": lists(), "docs/commands.md": commands(categories), "docs/reference.md": reference() })

module.exports = { made }
