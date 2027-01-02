// Makes the pages of the website that nobody writes: one for each shipped plugin and each Spoon that works with
// the launcher, the list of them, all lists, and the settings of the launcher. They are Markdown, named as if
// they were in docs/, and exist only while the website is built (generate-site.js) and in the tests.
// How to use a plugin is in the comment at the top of its file (lib/plugin-source.js). Of a Spoon it is in
// the Spoon (lib/spoons.js).

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { ROOT, prose, code, table, settingsTable, shipped } = require("./lib/plugin-facts.js")
const { sourceOf } = require("./lib/plugin-source.js")
const { ownSpoons } = require("./lib/spoons.js")
const { docsURL } = require("./lib/discover")
const { made } = require("./generate-reference.js")
const { news, latest } = require("./generate-news.js")

const PLUGINS = "docs/plugins"
const SPOONS = "docs/spoons"
const INDEX = `${PLUGINS}/README.md`
const REPOSITORY = "https://github.com/saemeon/CommandLayer.spoon2"
const SITE = docsURL("saemeon/CommandLayer.spoon2") ?? ""
const COLLECTION = "https://github.com/saemeon/Spoons2"
// In plugin-versions.js.
const VERSIONS = path.join(ROOT, "tools", "plugin-versions.json")

// What a plugin can name in `categories` and in `permissions`, in this order.
const CATEGORIES = {
    "Apps and Windows": "open, arrange and steer them",
    "Files and Folders": "find, make and change them",
    "Notes and Papers": "what you write and read",
    "Web": "tabs, links and searches",
    "Text": "change, translate, say and paste it",
    "Answers and Dates": "rows that answer as you type, and your calendar",
    "AI": "models on this Mac and services",
    "Work with Others": "send, and the tools of a team",
    "Developer Tools": "code, containers and the terminal",
    "The Mac": "its settings, sound and network",
    "Your Own Entries": "commands and links that you add",
    "The Launcher": "how it looks, orders and opens",
}
const PERMISSIONS = ["Control of Other Apps", "Automation", "Full Disk Access", "Data from Other Apps", "Calendars", "Reminders", "Microphone", "Screen Recording", "Local Network", "Notifications"]

// The first sentence, and the next one too when it is a short one.
const summary = (text) => /^.{30,}?[.!?](?=\s+[A-Z“"]|$)/s.exec(text)?.[0] ?? text
// A plugin names its author only when it is someone else than the launcher's. A Spoon always does.
const OWN_AUTHOR = JSON.parse(fs.readFileSync(path.join(ROOT, "CommandLayer.spoon2", "spoon.json"), "utf8")).author
const byOther = (author) => author && author !== OWN_AUTHOR ? `by ${author}` : ""
const anchor = (title) => title.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-")
const page = (parts) => `${parts.filter(Boolean).join("\n\n")}\n`

const categoriesOf = (categories) => categories.map((name) => `[${name}](${INDEX_FROM}#${anchor(name)})`).join(", ")
const INDEX_FROM = "../plugins/README.md"
const permissionsOf = (permissions) => Object.entries(permissions).sort(([a], [b]) => PERMISSIONS.indexOf(a) - PERMISSIONS.indexOf(b))
    .map(([name, what]) => `- Allow [${name === "Control of Other Apps" ? "the control of other apps" : name}](../start/install.md#permissions) ${prose(what)}.`)

const commandsTable = (commands) => {
    const columns = [
        ["Command", (each) => prose(each.title)],
        ["What it does", (each) => prose(each.description)],
        ["Key", (each) => each.keys.map(code).join(", ")],
        ["Id", (each) => code(each.id)],
    ].filter(([name, cell]) => name === "Command" || commands.some(/** @type {any} */ (cell)))
    return table(columns.map(([name]) => name), commands.map((each) => columns.map(([, cell]) => /** @type {any} */ (cell)(each))))
}

/** What a plugin has, each part with its heading of the given depth. */
const partsOf = (each, depth = "##") => [
    each.commands.length && `${depth} Commands`,
    each.commands.length && commandsTable(each.commands),
    each.pickers.length && `${depth} Lists`,
    each.pickers.length && table(["List", "Prefix", "What it shows", "Name"], each.pickers.map((picker) => [prose(picker.title), picker.prefix ? code(picker.prefix) : "", prose(picker.description ?? ""), code(picker.name)])),
    each.settings.length && `${depth} Settings`,
    each.settings.length && settingsTable(each.settings),
    each.privacy && `${depth} What leaves this Mac`,
    each.privacy && prose(each.privacy),
]

/** The end of a page, for who writes a list, a key or a plugin: the names of the sources, which nobody writes down, and what the plugin says. */
const forOthers = (sources, says = "") => (sources.length || says) ? ["## For keys and plugins of your own", sources.length && `Where its rows come from. [A list of your own](../configure/lists.md#a-list-of-your-own) can name such a source. One that no list shows is for a question, and may need an answer from before.\n\n${table(["Source", "Kinds of rows", "Lists that show it"], sources.map(({ name, kinds, lists }) => [code(name), kinds.map(code).join(", "), lists.map(prose).join(", ")]))}`, says] : []

/** The Spoon that a plugin needs, from the title "Spoon KeyPanel" of what it requires. */
const spoonIn = (title) => /^Spoon (\w+)$/.exec(title)?.[1]

function pluginPage(each, all, spoons) {
    const file = `${PLUGINS}/${each.name}.md`
    const before = [
        each.isOff && "- This plugin is off by default. [Switch it on](../extensions/spoons.md#switch-a-plugin-on-or-off).",
        ...each.requires.filter(({ title }) => !spoonIn(title)).map(({ title, hint, optional }) => `- ${optional ? "It can use" : "It needs"} ${prose(title)}${hint ? `: ${/^(brew|npm|sudo) /.test(hint) ? code(hint) : prose(hint)}` : ""}.`.replace(/\.\.$/, ".")),
        ...each.requires.flatMap(({ title, hint }) => {
            const name = spoonIn(title)
            return name ? [name in spoons ? `- Load the Spoon [${name}](../spoons/${name}.md) first.` : `- It needs the Spoon ${name}. ${prose(hint)}`] : []
        }),
        ...permissionsOf(each.permissions),
    ].filter(Boolean)
    const similar = all.filter((other) => other !== each && other.categories[0] === each.categories[0])
    const { use, setup, changes, others } = each.source
    const issue = `${REPOSITORY}/issues/new?title=${encodeURIComponent(`${each.displayName}: `)}`
    return [file, page([
        `# ${each.displayName}`, prose(each.description),
        [`Version ${each.version}`, `changed ${each.changed}`, byOther(each.author)].filter(Boolean).join(" · "),
        `${categoriesOf(each.categories)} · [Source](../../CommandLayer.spoon2/plugins/${each.name}.js) · [Report a problem](${issue})`,
        (before.length || setup) && "## Before you start", before.length && before.join("\n"), setup,
        // Else it would stand under the heading above.
        (before.length || setup) && use && !use.startsWith("## ") && "## How to use it", use,
        ...partsOf(each),
        similar.length && "## More like this",
        similar.length && similar.map((other) => `[${other.displayName}](${other.name}.md)`).join(" · "),
        ...forOthers(each.sources, others),
        changes.length && "## Changelog",
        changes.length && changes.map(({ version, date, text }) => `- ${version} (${date}): ${text}`).join("\n"),
    ])]
}

/** A Spoon names its pictures as files in its folder. The website has a copy of them. */
const withPictures = (name, text) => text.replace(/(!\[[^\]]*\]\()(?![a-z]+:|\/|\.\.)([^)\s]+\))/gi, `$1${SITE}spoon-${name}/$2`)

function spoonPage(name, facts, plugins) {
    const uses = plugins.find((each) => each.requires.some(({ title }) => spoonIn(title) === name))
    return [`${SPOONS}/${name}.md`, page([
        `# ${name}`, prose(facts.description),
        [`Version ${facts.version}`, facts.author && `by ${facts.author}`, `[Source and documentation](${COLLECTION}#${name.toLowerCase()})`].filter(Boolean).join(" · "),
        "## Before you start",
        uses && `The plugin [${uses.displayName}](../plugins/${uses.name}.md) uses this Spoon, and its page says how.`,
        !facts.setup.includes("hs.spoons.use(") && `- This is a [Spoon of its own](../extensions/spoons.md#load-a-spoon). Load it in your \`init.js\`, and reload Hammerspoon:\n\n${["```js", ...facts.load.split("\n"), "```"].map((line) => line && `    ${line}`).join("\n")}`,
        facts.setup,
        facts.use && !facts.use.startsWith("## ") && "## How to use it", withPictures(name, facts.use),
        facts.actions.length && `## ${facts.plugins.some(({ commands }) => commands.length) ? "More commands" : "Commands"}`,
        facts.actions.length && `They are in the first list, as \`${name}: ${facts.actions[0]}\`. ${facts.actions.length > 1 ? `The others: ${facts.actions.slice(1).map(prose).join(", ")}.` : ""}`.trim(),
        ...facts.plugins.flatMap((each) => facts.plugins.length > 1 ? [`## ${each.displayName}`, prose(each.description), ...partsOf(each, "###")] : partsOf(each)),
        ...forOthers(facts.plugins.flatMap(({ sources }) => sources)),
    ])]
}

/**
 * The page of a Spoon by others that brings a plugin for the launcher. Its text is theirs: the website shows it
 * without HTML, and with links and pictures that are safe.
 */
const communityFile = ({ url, name }) => `${SPOONS}/${`${url.split("/")[3]}-${name}`.replace(/[^\w-]/g, "-")}.md`
function communityPage(each) {
    const { name, plugins } = each
    return page([
        `# ${name}`, prose(each.description),
        [`by ${prose(each.author)}`, each.version && `Version ${prose(each.version)}`, `[Source and documentation](${each.url})`].filter(Boolean).join(" · "),
        "## Before you start",
        `- This Spoon is not part of the launcher, and nobody has reviewed it. It can do all that Hammerspoon can, so [read its code](${each.url}) first.`,
        each.load ? `- Load it in your \`init.js\`, and reload Hammerspoon:\n\n    \`\`\`js\n    ${each.load}\n    \`\`\`` : "- Its page on GitHub says how to install it.",
        each.setup,
        each.use && !each.use.startsWith("## ") && "## How to use it", each.use,
        each.actions.length && `## ${plugins.some(({ commands }) => commands.length) ? "More commands" : "Commands"}`, each.actions.length && each.actions.map((action) => `- ${prose(`${name}: ${action}`)}`).join("\n"),
        ...plugins.flatMap((made) => plugins.length > 1 ? [`## ${prose(made.displayName)}`, prose(made.description), ...partsOf(made, "###")] : partsOf(made)),
        ...forOthers(plugins.flatMap(({ sources }) => sources)),
    ])
}

/** What the overview shows of each plugin and each Spoon. */
const entriesOf = (plugins, spoons) => [
    ...plugins.map((each) => ({
        title: each.displayName, file: `${PLUGINS}/${each.name}.md`, text: each.description, categories: each.categories, commands: each.commands.map(({ title }) => title),
        by: byOther(each.author), version: each.version, changed: each.changed, isOff: each.isOff, isSpoon: false, needs: each.requires.filter(({ optional }) => !optional).map(({ title }) => title),
    })),
    ...Object.entries(spoons).map(([name, facts]) => ({
        title: name, file: `${SPOONS}/${name}.md`, text: facts.description, categories: [], commands: [...facts.actions, ...facts.plugins.flatMap((each) => each.commands.map(({ title }) => title))],
        by: facts.author ? `by ${facts.author}` : "", version: facts.version, isOff: false, isSpoon: true, needs: [],
    })),
].sort((a, b) => a.title.localeCompare(b.title, "en"))

function index(plugins, spoons) {
    const entries = entriesOf(plugins, {})
    const names = Object.keys(CATEGORIES)
    return `# Plugins

Everything in the launcher comes from a plugin. Each has a page with what it needs, how to use it, its commands and its settings. You can switch each one on or off in the settings window. A plugin stands under each of its topics.

${names.map((name) => `- [${name}](#${anchor(name)}): ${CATEGORIES[name]}`).join("\n")}

The [Spoons](#spoons) at the end are programs of their own. All lists in one place are in [All lists and prefixes](../lists.md).

${names.map((name) => `## ${name}\n\n${table(["Plugin", "What it does"], entries.filter((each) => each.categories.includes(name)).map((each) => [`[${each.title}](${path.posix.relative(PLUGINS, each.file)})`, `${prose(summary(each.text))}${each.isOff ? " Off by default." : ""}`]))}`).join("\n\n")}

## Spoons

A Spoon is a program of its own for Hammerspoon, which also works without the launcher. [How to load one](../extensions/spoons.md#load-a-spoon).

${table(["Spoon", "What it does", "Version"], Object.entries(spoons).map(([name, facts]) => [`[${name}](../spoons/${name}.md)`, `${prose(facts.description)}${byOther(facts.author) ? ` It is ${byOther(facts.author)}.` : ""}`, facts.version ?? ""]))}
`
}

function everything() {
    const known = JSON.parse(fs.readFileSync(VERSIONS, "utf8"))
    const plugins = shipped().plugins.map((each) => ({ ...each, source: sourceOf(each.name), changed: known[each.name]?.changed ?? "" }))
    return { plugins, spoons: ownSpoons(plugins.flatMap(({ requires }) => requires.map(({ title }) => spoonIn(title)).filter(Boolean))) }
}

const entries = () => { const { plugins, spoons } = everything(); return entriesOf(plugins, spoons).map((each) => ({ ...each, text: summary(each.text) })) }

/**
 * The text of each page by its file. Those of the Spoons are there only beside a clone of Spoons2.
 * @param {Parameters<typeof news>[1]} [releases] For the page What's new
 * @returns {Record<string, string>}
 */
function pages(releases) {
    const { plugins, spoons } = everything()
    return Object.fromEntries([
        ...Object.entries(made(Object.keys(CATEGORIES))),
        ["docs/news.md", news(plugins, releases)],
        [INDEX, index(plugins, spoons)],
        ...plugins.map((each) => pluginPage(each, plugins, spoons)),
        ...Object.entries(spoons).map(([name, facts]) => spoonPage(name, facts, plugins)),
    ])
}

/** The newest changes, as in `docs/news.md`. */
const newest = (count) => latest(everything().plugins, count)

module.exports = { newest, communityFile, communityPage, pages, entries, CATEGORIES, PERMISSIONS, INDEX }
