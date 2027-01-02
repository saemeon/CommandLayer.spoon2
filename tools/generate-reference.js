// Makes two pages from what the plugins declare: docs/lists.md, all lists with their prefixes, for everyone, and
// docs/reference.md, the settings of the launcher itself. generate-pages.js has them with the other pages.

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

const reference = () => `# Settings of the launcher

These are the settings of the launcher itself. The commands and settings of a plugin are on [its own page](plugins/README.md), and the lists are in [All lists and prefixes](lists.md). Examples are in [Search and ranking](configure/search.md), [Lists](configure/lists.md) and [Look](configure/look.md).

${settingsTable(shipped().settings.filter(([key]) => key.startsWith("quickOpen.") || ["pickers", "contextKeys"].includes(key)))}
`

/** The pages, by file. */
const made = () => ({ "docs/lists.md": lists(), "docs/reference.md": reference() })

module.exports = { made }
