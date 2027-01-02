#!/usr/bin/env node
// Writes a page for each shipped plugin and each Spoon that works with the launcher, and the list of them:
// docs/plugins/<name>.md, docs/spoons/<name>.md and docs/plugins/README.md. It is run by `npm run reference`.
// How to use a plugin is in the comment at the top of its file (lib/plugin-source.js). Of a Spoon it is
// between two marks on its page, written by hand, and stays.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { execFileSync } = require("node:child_process")
const { ROOT, prose, code, table, settingsTable, read, shipped } = require("./lib/plugin-facts.js")
const { sourceOf, versionsOf } = require("./lib/plugin-source.js")

const PLUGINS = "docs/plugins"
const SPOONS = "docs/spoons"
const INDEX = `${PLUGINS}/README.md`
const REPOSITORY = "https://github.com/saemeon/CommandLayer.spoon2"
const COLLECTION = "https://github.com/saemeon/Spoons2"
const START = "<!-- Written by hand from here on. -->"
const END = "<!-- Written by hand up to here. -->"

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

// The Spoons with a page. What they say about themselves is kept in tools/spoons.json, so the pages can be
// made without them. `plugin` is the shipped plugin that uses the Spoon and explains it.
const SPOON_LIST = {
    AutoQuit: { categories: ["Apps and Windows"], load: { config: '{ apps: { "com.apple.Preview": 30 } }', start: true } },
    KeyboardLock: { categories: ["The Mac"] },
    KeyPanel: { categories: ["The Launcher"], plugin: "keypanel" },
    MediaStack: { categories: ["Web"] },
    RichChooser: { categories: ["The Launcher"], plugin: "richchooser" },
    ScreenEffects: { categories: ["The Mac"] },
    TextCapture: {
        categories: ["Text"], plugin: "textcapture",
        by: { author: "hugoh", home: "https://github.com/hugoh/TextCapture.spoon2", source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip", description: "Copies the text in an area of the screen.", actions: [], plugins: [] },
    },
    Timers: { categories: ["Answers and Dates"], load: { start: true }, permissions: { Notifications: "to show that a timer is over; without it a timer only plays its sound" } },
    VoiceInput: { categories: ["The Launcher"], plugin: "voice" },
    WiiM: { categories: ["The Mac"], permissions: { "Local Network": "to find the speakers" } },
}
const FACTS = path.join(ROOT, "tools", "spoons.json")
// The version of each plugin, the day of it, and a sum of its code, to find a change without a new version.
const VERSIONS = "tools/plugin-versions.json"
const FOLDER = path.resolve(process.env.SPOONS2 ?? path.join(ROOT, "..", "Spoons2"))

// The first sentence, and the next one too when it is a short one.
const summary = (text) => /^.{30,}?[.!?](?=\s+[A-Z“"]|$)/s.exec(text)?.[0] ?? text
// An author is named only when it is someone else than the launcher's.
const OWN_AUTHOR = JSON.parse(fs.readFileSync(path.join(ROOT, "CommandLayer.spoon2", "spoon.json"), "utf8")).author
const byOther = (author) => author && author !== OWN_AUTHOR ? `by ${author}` : ""
const anchor = (title) => title.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-")
const readFile = (file) => fs.existsSync(path.join(ROOT, file)) ? fs.readFileSync(path.join(ROOT, file), "utf8") : ""

/** What is written by hand on the page of a Spoon. */
function written(file) {
    const text = readFile(file)
    const [from, to] = [text.indexOf(START), text.indexOf(END)]
    if (text && (from < 0 || to < from)) throw new Error(`${file} has lost a mark of its written part: "${START}" or "${END}"`)
    return text ? text.slice(from + START.length, to).trim() : ""
}

const page = (note, parts) => `${[`<!-- Made by tools/generate-pages.js (npm run reference). ${note} -->`, ...parts].filter(Boolean).join("\n\n")}\n`

const categoriesOf = (categories) => categories.map((name) => `[${name}](${INDEX_FROM}#${anchor(name)})`).join(", ")
const INDEX_FROM = "../plugins/README.md"
const permissionsOf = (permissions) => Object.entries(permissions).sort(([a], [b]) => PERMISSIONS.indexOf(a) - PERMISSIONS.indexOf(b))
    .map(([name, what]) => `- Allow [${name}](../using.md#permissions) ${prose(what)}.`)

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

function pluginPage(each, all, spoons) {
    const file = `${PLUGINS}/${each.name}.md`
    const before = [
        each.isOff && "- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).",
        ...each.requires.filter(({ title }) => !title.startsWith("Spoon ")).map(({ title, hint, optional }) => `- ${optional ? "It can use" : "It needs"} ${prose(title)}${hint ? `: ${/^(brew|npm|sudo) /.test(hint) ? code(hint) : prose(hint)}` : ""}.`.replace(/\.\.$/, ".")),
        ...Object.keys(spoons).filter((name) => SPOON_LIST[name].plugin === each.name).map((name) => `- Load the Spoon [${name}](../spoons/${name}.md) first.`),
        ...permissionsOf(each.permissions),
    ].filter(Boolean)
    const similar = all.filter((other) => other !== each && other.categories[0] === each.categories[0])
    const { use, setup, changes, others } = each.source
    const issue = `${REPOSITORY}/issues/new?title=${encodeURIComponent(`${each.displayName}: `)}`
    return [file, page(`Do not edit: the text is in the comment at the top of CommandLayer.spoon2/plugins/${each.name}.js.`, [
        `# ${each.displayName}`, prose(each.description),
        [`Version ${each.version}`, `changed ${each.changed}`, byOther(each.author)].filter(Boolean).join(" · "),
        `${categoriesOf(each.categories)} · [Source](../../CommandLayer.spoon2/plugins/${each.name}.js) · [Report a problem](${issue})`,
        (before.length || setup) && "## Before you start", before.length && before.join("\n"), setup,
        // Else it would stand under the heading above.
        (before.length || setup) && use && !use.startsWith("## ") && "## How to use it", use,
        ...partsOf(each),
        changes.length && "## Changelog",
        changes.length && changes.map(({ version, date, text }) => `- ${version} (${date}): ${text}`).join("\n"),
        similar.length && "## More like this",
        similar.length && similar.map((other) => `[${other.displayName}](${other.name}.md)`).join(" · "),
        others && "## For keys and plugins of your own", others,
    ])]
}

function spoonPage(name, facts, plugins) {
    const file = `${SPOONS}/${name}.md`
    const { categories, load = {}, plugin, permissions = {} } = SPOON_LIST[name]
    const home = facts.home ?? `${COLLECTION}#${name.toLowerCase()}`
    const options = [`source: "${facts.source ?? "saemeon/Spoons2"}"`, load.config && `config: ${load.config}`, load.start && "start: true"].filter(Boolean)
    const uses = plugins.find((each) => each.name === plugin)
    return [file, page("Only what is between the two marks is written by hand.", [
        `# ${name}`, prose(facts.description),
        [facts.version && `Version ${facts.version}`, byOther(facts.author), categoriesOf(categories), `[Source and documentation](${home})`].filter(Boolean).join(" · "),
        "## Before you start",
        [`- This is a [Spoon of its own](../configuration.md#other-spoons). Load it in your \`init.js\`, and reload Hammerspoon:\n\n    \`\`\`js\n    hs.spoons.use("${name}", { ${options.join(", ")} })\n    \`\`\`\n`,
            uses && `- The plugin [${uses.displayName}](../plugins/${uses.name}.md) uses it, and its page says how.`,
            ...permissionsOf(permissions)].filter(Boolean).join("\n").trim(),
        START, written(file), END,
        facts.actions.length && "## Actions",
        facts.actions.length && `They are in the first list, as \`${name}: ${facts.actions[0]}\`. ${facts.actions.length > 1 ? `The others: ${facts.actions.slice(1).map(prose).join(", ")}.` : ""}`.trim(),
        ...facts.plugins.flatMap((each) => facts.plugins.length > 1 ? [`## ${each.displayName}`, prose(each.description), ...partsOf(each, "###")] : partsOf(each)),
    ])]
}

/** What the overview shows of each plugin and each Spoon. */
const entriesOf = (plugins, spoons) => [
    ...plugins.map((each) => ({
        title: each.displayName, file: `${PLUGINS}/${each.name}.md`, text: each.description, categories: each.categories, commands: each.commands.map(({ title }) => title),
        by: byOther(each.author), version: each.version, changed: each.changed, isOff: each.isOff, isSpoon: false, needs: each.requires.filter(({ optional }) => !optional).map(({ title }) => title),
    })),
    ...Object.entries(spoons).map(([name, facts]) => ({
        title: name, file: `${SPOONS}/${name}.md`, text: facts.description, categories: SPOON_LIST[name].categories, commands: [...facts.actions, ...facts.plugins.flatMap((each) => each.commands.map(({ title }) => title))],
        by: byOther(facts.author), version: facts.version, isOff: false, isSpoon: true, needs: [],
    })),
].sort((a, b) => a.title.localeCompare(b.title, "en"))

function index(plugins, spoons) {
    // A Spoon that a plugin explains is found there.
    const entries = entriesOf(plugins, spoons).filter(({ title, isSpoon }) => !isSpoon || !SPOON_LIST[title].plugin)
    const names = Object.keys(CATEGORIES)
    return `<!-- Made by tools/generate-pages.js (npm run reference) from the plugins; do not edit. -->

# Plugins

Everything in the launcher comes from a plugin. Each has a page with what it needs, how to use it, its commands and its settings. You can switch each one on or off in the settings window. A plugin stands under each of its topics.

${names.map((name) => `- [${name}](#${anchor(name)}): ${CATEGORIES[name]}`).join("\n")}

The [Spoons](#spoons) at the end are programs of their own. All lists in one place are in [Lists and prefixes](../lists.md).

${names.map((name) => `## ${name}\n\n${table(["Plugin", "What it does"], entries.filter((each) => each.categories.includes(name)).map((each) => [`[${each.title}](${path.posix.relative(PLUGINS, each.file)})`, `${prose(summary(each.text))}${each.isOff ? " Off at first." : ""}${each.isSpoon ? " A Spoon of its own." : ""}`]))}`).join("\n\n")}

## Spoons

A Spoon is a program of its own for Hammerspoon, which also works without the launcher. [How to load one](../configuration.md#other-spoons).

${table(["Spoon", "What it does", "Version"], Object.entries(spoons).map(([name, facts]) => [`[${name}](../spoons/${name}.md)`, `${prose(facts.description)}${byOther(facts.author) ? ` It is ${byOther(facts.author)}.` : ""}`, facts.version ?? ""]))}
`
}

/** Takes any call and does nothing, in place of Hammerspoon while a Spoon is read. */
const nothing = () => new Proxy(function () {}, {
    get: (target, key) => key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator ? [][Symbol.iterator] : key === "then" ? undefined : nothing(),
    apply: () => nothing(),
    construct: () => nothing(),
})

/** What the Spoons beside this repository say about themselves. */
function askSpoons() {
    const any = nothing()
    const spoons = {}
    const { hs: before } = /** @type {any} */ (globalThis)
    Object.assign(globalThis, { hs: new Proxy({ spoons }, { get: (known, key) => known[key] ?? any[key] }) })
    try {
        return Object.fromEntries(Object.entries(SPOON_LIST).filter(([, { by }]) => !by).map(([name]) => {
            const folder = path.join(FOLDER, `${name}.spoon2`)
            const { version, author, description } = JSON.parse(fs.readFileSync(path.join(folder, "spoon.json"), "utf8"))
            spoons[name] = require(path.join(folder, "init.js"))
            const service = require("../CommandLayer.spoon2/host/services/spoons.js")().spoons
            const { plugins } = read(service.withPlugin().filter((each) => each.name === name).map((each) => each.plugin), { spoons: service, after: () => () => {} })
            return [name, {
                version, author, description, actions: Object.values(spoons[name].bindings ?? {}).map(({ message }) => message).filter(Boolean),
                plugins: plugins.map((each) => ({
                    name: each.name, displayName: each.displayName, description: each.description, privacy: each.privacy, commands: each.commands,
                    pickers: each.pickers.map(({ name: id, title, prefix, description: what }) => ({ name: id, title, prefix, description: what })),
                    settings: each.settings.map(([key, declared]) => [key, { default: declared.default, description: declared.description }]),
                })),
            }]
        }))
    } finally { Object.assign(globalThis, { hs: before }) }
}

/** The versions that the plugins have now, compared with those of the last commit. */
function versions() {
    let before = {}
    try { before = JSON.parse(execFileSync("git", ["show", `HEAD:${VERSIONS}`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })) } catch { /* The first time, or without git. */ }
    const now = new Date()
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-")
    return versionsOf(shipped().plugins.map(({ name, version }) => ({ name, version, ...sourceOf(name) })), before, today)
}

function everything() {
    const asked = JSON.parse(fs.readFileSync(FACTS, "utf8"))
    const known = JSON.parse(readFile(VERSIONS))
    const plugins = shipped().plugins.map((each) => ({ ...each, source: sourceOf(each.name), changed: known[each.name]?.changed ?? "" }))
    return { plugins, spoons: Object.fromEntries(Object.entries(SPOON_LIST).map(([name, { by }]) => [name, by ?? asked[name]])) }
}

const entries = () => { const { plugins, spoons } = everything(); return entriesOf(plugins, spoons).map((each) => ({ ...each, text: summary(each.text) })) }

/**
 * The text of each page by its file.
 * @returns {Record<string, string>}
 */
function pages() {
    const { plugins, spoons } = everything()
    return Object.fromEntries([
        [INDEX, index(plugins, spoons)],
        ...plugins.map((each) => pluginPage(each, plugins, spoons)),
        ...Object.entries(spoons).map(([name, facts]) => spoonPage(name, facts, plugins)),
    ])
}

/** The pages of plugins and Spoons that are not there any more. */
const leftOver = (made) => [PLUGINS, SPOONS].flatMap((folder) => fs.existsSync(path.join(ROOT, folder)) ? fs.readdirSync(path.join(ROOT, folder)).map((name) => `${folder}/${name}`) : []).filter((file) => !(file in made))

module.exports = { VERSIONS, versions, pages, entries, leftOver, CATEGORIES, PERMISSIONS, INDEX, PLUGINS, SPOONS }

if (require.main === module) {
    const isCheck = process.argv.includes("--check")
    if (!isCheck && fs.existsSync(FOLDER)) fs.writeFileSync(FACTS, `${JSON.stringify(askSpoons(), null, 2)}\n`)
    const { versions: now, mistakes } = versions()
    for (const mistake of mistakes) console.error(mistake)
    if (mistakes.length) process.exit(1)
    if (!isCheck) fs.writeFileSync(path.join(ROOT, VERSIONS), `{\n${Object.entries(now).sort(([a], [b]) => a < b ? -1 : 1).map(([name, each]) => `  ${JSON.stringify(name)}: ${JSON.stringify(each)}`).join(",\n")}\n}\n`)
    const made = pages()
    const old = Object.keys(made).filter((file) => readFile(file) !== made[file])
    for (const file of leftOver(made)) console.error(`${file} is the page of no plugin: move what is written in it, and take it away`)
    if (isCheck) for (const file of old) console.error(`${file} is out of date: run \`npm run reference\` to update it`)
    else for (const file of old) { fs.mkdirSync(path.dirname(path.join(ROOT, file)), { recursive: true }); fs.writeFileSync(path.join(ROOT, file), made[file]) }
    if (leftOver(made).length || isCheck && old.length) process.exitCode = 1
}
