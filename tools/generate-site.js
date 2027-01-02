#!/usr/bin/env node
// Builds the documentation website from the README, the pages in docs/ and the comments in init.js.
// Nothing is written for the site alone: change those files. The home page is made from the chapters of the README
// (generate-home.js), and the launcher to try on it from the code (demo/bundle.js). The pages of the plugins and Spoons are made
// from their code (generate-pages.js), and the Spoons of others come from GitHub (lib/spoons.js).
//
// Usage: node tools/generate-site.js [output directory, default _site]

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { Marked } = require("marked")
const hljs = require("highlight.js")
const { ROOT, readSpoon, findSpoons, repositorySlug, docsURL } = require("./lib/discover")
const { analyseSource } = require("./lib/extract")
const { spoonPage, stylesheet } = require("./generate-docs")
const { newest, communityFile, communityPage, pages, entries, CATEGORIES, INDEX } = require("./generate-pages")
const { FOLDER, fromGitHub, communitySpoons } = require("./lib/spoons")
const { releasesOf } = require("./generate-news")
const { index } = require("./generate-index")
const { home } = require("./generate-home")
const { bundle } = require("./demo/bundle")
const { shippedExamples, spoonExamples, play, svgOf, writer, drawLooks } = require("./lib/examples")

const NAME = "Command Layer"
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "CommandLayer.spoon2", "spoon.json"), "utf8")).version
const SLUG = repositorySlug() ?? "saemeon/CommandLayer.spoon2"
const SITE = docsURL("saemeon/CommandLayer.spoon2") ?? ""
const EXTENSIONS = "extensions.html"
// What an agent reads first. The overview for agents begins with it.
const AGENTS = "docs/automate/agents.md"
/**
 * The pages by their group in the sidebar, in the order in which someone reads them: first who uses the launcher, then
 * who writes for it. `about` tells a coding agent what is on the page, in llms.txt.
 * @type {Record<string, { file?: string, to: string, title: string, about?: string }[]>}
 */
const GROUPS = {
    "Get started": [
        { file: "README.md", to: "index.html", title: "Overview", about: "what it does, and how to install it" },
        { file: "docs/start/install.md", to: "start-install.html", title: "Install and permissions", about: "the lines for `init.js`, what macOS asks for, and missing programs" },
        { file: "docs/start/coming-from.md", to: "start-coming-from.html", title: "Coming from another tool", about: "for users of Raycast, Alfred, Spotlight or VS Code: what to use here, and what is missing" },
        { file: "docs/start/problems.md", to: "start-problems.html", title: "Something does not work", about: "what to check, by what you see" },
        { file: "docs/news.md", to: "news.html", title: "What's new", about: "the latest changes, by day" },
    ],
    "Use": [
        { file: "docs/use/search.md", to: "use-search.html", title: "Search and lists", about: "keys, lists, prefixes and the order of the rows" },
        { file: "docs/use/actions.md", to: "use-actions.html", title: "Commands on a row", about: "what `cmd+k` offers for a row, for several, or for a text" },
        { file: "docs/use/recipes.md", to: "use-recipes.html", title: "Recipes", about: "entries to copy, by goal: one key for several apps, a search of a website, a key for a selected text" },
        { file: "docs/use/how-it-works.md", to: "use-how-it-works.html", title: "How it works", about: "the model: the parts, the way of a command, `when` and `requires`" },
    ],
    "Extensions": [
        { file: INDEX, to: EXTENSIONS, title: "All extensions", about: "every plugin, by topic. Each has a page with what it needs, its commands and its settings" },
        { file: "docs/extensions/spoons.md", to: "extensions-spoons.html", title: "Add extensions", about: "plugins that are off, the apps that plugins use, and other Spoons" },
    ],
    "Configure": [
        { file: "docs/configure/settings.md", to: "configure-settings.html", title: "Settings window and files", about: "the window, the files, tokens and several Macs" },
        { file: "docs/configure/keys.md", to: "configure-keys.html", title: "Keys", about: "`keybindings.json`, `when`, sequences" },
        { file: "docs/configure/lists.md", to: "configure-lists.html", title: "Lists", about: "the setting `pickers`: order, prefixes, lists of your own, grids" },
        { file: "docs/configure/search.md", to: "configure-search.html", title: "Search and ranking", about: "matching, order, aliases, favorites and fallbacks" },
        { file: "docs/configure/look.md", to: "configure-look.html", title: "Look", about: "place, colours and preview" },
        { file: "docs/configure/entries.md", to: "configure-entries.html", title: "Your own entries", about: "links, texts, scripts, placeholders, `requires`, and context keys of your own" },
    ],
    "Automate": [
        { file: "docs/automate/events.md", to: "automate-events.html", title: "Events and scripts", about: "addresses of commands, events and widgets" },
        { file: "docs/automate/command-line.md", to: "automate-command-line.html", title: "Command line", about: "start here to run a command from a terminal or as an agent" },
        { file: AGENTS, to: "automate-agents.html", title: "For AI agents", about: "the text above" },
    ],
    "Write your own": [
        { file: "docs/write/plugin.md", to: "write-plugin.html", title: "Write a plugin", about: "start here: an example, then lists, commands and settings" },
        { file: "docs/write/more.md", to: "write-more.html", title: "More for your plugin", about: "panels, forms, previews, themes, passwords, voice, and what a command needs" },
        { file: "docs/write/spoon.md", to: "write-spoon.html", title: "Write a Spoon", about: "a Spoon that brings its own lists" },
        { file: "docs/write/reference.md", to: "write-reference.html", title: "Plugin reference", about: "the full contract. Search it for the field or the member of `cl` you need" },
        { file: "docs/write/contributing.md", to: "write-contributing.html", title: "Contributing", about: "to change the launcher itself: commands, rules, and what belongs on which page" },
    ],
    "Reference": [
        { file: "docs/keys.md", to: "keys.html", title: "All default keys", about: "every key that the launcher comes with" },
        { file: "docs/lists.md", to: "lists.html", title: "All lists and prefixes", about: "every list, with its prefix and its name in `pickers`" },
        { file: "docs/commands.md", to: "commands.html", title: "All commands", about: "every command of the plugins, with its id" },
        { file: "docs/reference.md", to: "reference.html", title: "Settings of the launcher", about: "each setting with its default" },
        // From the comments in init.js. The name is the one the page always had.
        { to: "CommandLayer.html", title: "Options in init.js" },
    ],
}
// Pages that the sidebar does not have, and the one that links to them.
const UNLISTED = [{ file: "docs/write/style.md", to: "write-style.html", title: "Style guide", about: "how the documentation is written and reviewed", from: "write-contributing.html" }]
const ALL = Object.values(GROUPS).flat()
const PAGES = /** @type {{ file: string, to: string, title: string, about: string, from?: string }[]} */ ([...ALL.filter(({ file }) => file), ...UNLISTED])
const OPTIONS = ALL[ALL.length - 1]
// Chapters that are no longer there under their name, and the page that has what was in them.
const ENDED = {
    "start": "start-install.html", "lists-and-their-order": "configure-lists.html", "from-the-command-line-and-with-an-agent": "automate-command-line.html",
    "plugins-and-the-apps-they-use": "extensions-spoons.html", "an-example-that-is-drawn": "write-contributing.html", "tests": "write-contributing.html",
}
// Each page that was there before, and those that have its chapters now. A link to a chapter leads to the one that has it.
const MOVED = {
    "plugins.html": [EXTENSIONS], "spoons.html": [EXTENSIONS],
    "using.html": ["use-search.html", "use-actions.html", "start-install.html", "extensions-spoons.html"],
    "configuration.html": ["configure-settings.html", "configure-keys.html", "configure-lists.html", "configure-search.html", "configure-look.html", "configure-entries.html", "extensions-spoons.html"],
    "events.html": ["automate-events.html", "automate-command-line.html"],
    "writing-plugins.html": ["write-plugin.html", "write-more.html", "write-spoon.html", "write-contributing.html"],
    "configure-requirements.html": ["configure-entries.html#what-a-command-requires"],
    "how-it-works.html": ["use-how-it-works.html"], "write-how-it-works.html": ["use-how-it-works.html"], "plugin-reference.html": ["write-reference.html", "write-contributing.html"],
}
// The same for the Markdown of a page, which the overview for agents named: its old file, the page now, and the chapter.
const MOVED_TEXTS = { "docs/configure/requirements.md": ["What a command requires", "entries.md#what-a-command-requires"] }

// An overview for a coding agent, in the form of https://llmstxt.org. The site has each page as Markdown too,
// under the name it has in the repository or would have there, so their links to each other work.
const AGENT = "llms.txt"

const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
// As GitHub names a heading, so the links of the Markdown files work here too.
const anchor = (text) => text.trim().toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-")

/** The page of the site that a Markdown file becomes. One of a plugin or a Spoon is `plugin-<name>.html` or `spoon-<name>.html`. */
const pageOf = (file) => PAGES.find((each) => each.file === file)?.to ?? /^docs\/(plugin|spoon)s\/([\w-]+)\.md$/.exec(file)?.slice(1).join("-").concat(".html")

/** Where a link of a Markdown file leads on the site: a page of the site, a picture, or the repository on GitHub. */
function linkFrom(file, target, repository) {
    // A Markdown file links to a page that only the site has by its address.
    if (target.startsWith(SITE)) return target.slice(SITE.length) || "index.html"
    if (/^([a-z]+:|#)/i.test(target)) return target
    const [place, hash] = target.split("#")
    const at = path.posix.normalize(path.posix.join(path.posix.dirname(file), place))
    if (at.startsWith("assets/")) return at
    return `${pageOf(at) ?? `${repository}/blob/main/${at}`}${hash ? `#${hash}` : ""}`
}

/** The Markdown file of a page of the site, of those that have one. */
const fileOf = (to, texts) => Object.keys(texts).find((file) => pageOf(file) === to)

/**
 * The Markdown of a page as the site gives it: its links lead to the Markdown of other pages, and to GitHub for a
 * file that the site has not.
 * @param {string} file
 * @param {Record<string, string>} texts The Markdown of all pages by file
 * @param {(at: string) => string} [address] How another file of the site is named, from `file` by default
 */
function markdownOf(file, texts, repository, address = (at) => path.posix.relative(path.posix.dirname(file), at)) {
    const lead = (target) => {
        const isOurs = target.startsWith(SITE)
        if (!isOurs && /^([a-z]+:|#)/i.test(target)) return target
        const [place, hash] = (isOurs ? target.slice(SITE.length) : target).split("#")
        const at = isOurs ? fileOf(place || "index.html", texts) : path.posix.normalize(path.posix.join(path.posix.dirname(file), place))
        if (!at) return target
        return `${at in texts || at.startsWith("assets/") ? address(at) : `${repository}/blob/main/${at}`}${hash ? `#${hash}` : ""}`
    }
    // An example is as it is.
    let fence = ""
    return texts[file].split("\n").map((line) => {
        const [, ticks] = /^\s*(`{3,})/.exec(line) ?? []
        if (ticks && (!fence || ticks.length >= fence.length)) { fence = fence ? "" : ticks; return line }
        return fence ? line : line.replace(/\]\(([^)\s]+)\)/g, (_, target) => `](${lead(target)})`)
    }).join("\n")
}

/** The pictures of the examples, by plugin, and by `spoon-<name>` for a Spoon. None without RichChooser, and then the steps stay as text. */
async function drawExamples() {
    if (!writer()) { console.warn("No pictures of the examples: the repository Spoons2 is not beside this one, nor in SPOONS2."); return {} }
    /** @type {Record<string, { title: string, svg: string }[]>} */
    const drawn = {}
    for (const [name, examples] of Object.entries(shippedExamples())) {
        drawn[name] = []
        for (const example of examples) drawn[name].push({ title: example.title, svg: svgOf(await play(name, example), example.title) })
    }
    for (const [name, examples] of Object.entries(spoonExamples())) {
        drawn[`spoon-${name}`] = []
        for (const example of examples) drawn[`spoon-${name}`].push({ title: example.title, svg: svgOf(await play("spoons", example, example.made), example.title) })
    }
    return drawn
}
// A plugin and a Spoon can have the same name but for its capitals, which a file system may not tell apart.
const drawnName = (file) => `${file.startsWith("docs/spoons/") ? "spoon-" : ""}${path.basename(file, ".md")}`
const pictureOf = (name, index) => `example-${name}-${index + 1}.svg`

/**
 * @param {{ title: string, svg: string }[]} [drawn] The pictures of the examples in the text, in their order
 * @param {{ url: string, files: string }} [foreign] The Spoon whose text it is, when others wrote it: then it can
 *   hold no HTML, its links are web pages, and its pictures come from its own folder
 */
function html(file, text, repository, drawn = [], foreign = undefined) {
    let examples = 0
    const markdown = new Marked({
        renderer: {
            heading({ tokens, depth, text: title }) { return `<h${depth} id="${anchor(title)}">${this.parser.parseInline(tokens)}</h${depth}>\n` },
            ...(foreign ? { html: ({ text: raw }) => escape(raw) } : {}),
            link({ href, tokens }) {
                if (foreign && !/^(https:\/\/|#)/.test(href)) return this.parser.parseInline(tokens)
                return `<a href="${escape(linkFrom(file, href, repository))}">${this.parser.parseInline(tokens)}</a>`
            },
            image({ href, text: alt }) {
                const at = foreign && URL.canParse(href, foreign.files) ? new URL(href, foreign.files).href : ""
                if (foreign) return at.startsWith(foreign.files) ? `<img src="${escape(at)}" alt="${escape(alt)}">` : escape(alt)
                return `<img src="${escape(linkFrom(file, href, repository))}" alt="${escape(alt)}">`
            },
            // `> [!WARNING]` is how GitHub writes a box with a heading.
            blockquote({ tokens, text: quote }) {
                const [, kind] = /^\[!(WARNING|NOTE|TIP|IMPORTANT|CAUTION)\]\n/.exec(quote) ?? []
                if (!kind) return `<blockquote>\n${this.parser.parse(tokens)}</blockquote>\n`
                const name = kind[0] + kind.slice(1).toLowerCase()
                return `<blockquote class="${kind.toLowerCase()}">\n<p><strong>${name}</strong></p>\n${this.parser.parse(tokens).replace(`[!${kind}]`, "")}</blockquote>\n`
            },
            code({ text: code, lang }) {
                if (lang === "mermaid" && !foreign) return `<pre class="mermaid">${escape(code)}</pre>\n`
                const example = lang === "launcher" ? drawn[examples++] : undefined
                if (example) return `<figure class="example"><img src="${pictureOf(drawnName(file), examples - 1)}" alt="${escape(example.title)}"><figcaption>${escape(example.title)}</figcaption></figure>\n`
                const language = hljs.getLanguage(lang ?? "") ? /** @type {string} */ (lang) : "plaintext"
                return `<pre><code class="hljs language-${language}">${hljs.highlight(code, { language }).value}</code></pre>\n`
            },
        },
    })
    return markdown.parse(text)
}

// What draws the charts, as GitHub does by itself. Only a page that has one loads it.
const CHARTS = `<script type="module">
import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11.12.0/dist/mermaid.esm.min.mjs"
mermaid.initialize({ theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "neutral" })
</script>
`

const CARD_STYLE = `
.find { display: flex; flex-wrap: wrap; gap: 8px; margin: 20px 0; }
.find input { font: inherit; padding: 10px 14px; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 10px; background: transparent; color: inherit; }
.find button { font: inherit; font-size: .85em; padding: 4px 12px; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); border-radius: 99px; background: transparent; color: inherit; cursor: pointer; }
.find select { font: inherit; font-size: .9em; padding: 0 10px; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 10px; background: var(--bg, Canvas); color: inherit; }
.find button[aria-pressed=true] { background: color-mix(in srgb, currentColor 16%, transparent); }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
.card { display: flex; flex-direction: column; gap: 8px; padding: 16px; border: 1px solid color-mix(in srgb, currentColor 16%, transparent); border-radius: 12px; color: inherit; text-decoration: none; }
.card:hover, .card:focus-visible { border-color: color-mix(in srgb, currentColor 45%, transparent); }
.card[hidden] { display: none; }
.card strong { display: flex; align-items: center; gap: 10px; font-size: 1.05em; }
.card i { display: grid; place-items: center; width: 30px; height: 30px; flex: none; border-radius: 8px; background: hsl(var(--hue) 55% 45%); color: white; font-style: normal; font-size: .9em; }
.card span { flex: 1; opacity: .8; font-size: .92em; line-height: 1.45; }
.card small { opacity: .65; }
.card abbr, .card time { text-decoration: none; white-space: nowrap; }
.find div { display: flex; flex-wrap: wrap; gap: 8px; flex: 1 1 100%; }
.card em { margin-left: auto; order: 1; font-style: normal; font-weight: 400; font-size: .8em; opacity: .7; }
.card .adds { opacity: .9; }
.find .view { flex: none; align-items: center; }
.find input { min-width: 200px; flex: 1 1 0; }
.as-list .cards { display: block; border-top: 1px solid var(--border); }
.as-list .card:not([hidden]) { display: grid; grid-template-columns: 210px minmax(0, 1fr); align-items: center; gap: 16px; padding: 4px 8px; border: none; border-bottom: 1px solid var(--border); border-radius: 0; }
.as-list .card:hover, .as-list .card:focus-visible { background: color-mix(in srgb, currentColor 8%, transparent); }
.as-list .card i { width: 22px; height: 22px; border-radius: 6px; font-size: .75em; }
.as-list .card span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.as-list .card small, .as-list .card em { display: none; }
@media (max-width: 760px) { .as-list .card:not([hidden]) { grid-template-columns: minmax(0, 1fr); gap: 0; } }
.shots { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); gap: 26px 20px; align-items: start; }
.shot { display: flex; flex-direction: column; gap: 3px; color: inherit; }
.shot[hidden] { display: none; }
.shot img { width: 100%; margin-top: 7px; }
.shot span { opacity: .75; font-size: .88em; line-height: 1.4; }
.card[target] strong::after { content: "↗"; opacity: .5; font-weight: 400; }
.layout { max-width: 1400px; }
.sidebar a { color: inherit; }
.sidebar a[aria-current=page] { color: var(--accent); }
.chapters { flex: 0 0 210px; align-self: flex-start; position: sticky; top: 0; max-height: 100vh; overflow-y: auto; box-sizing: border-box; padding: 32px 16px 32px 0; font-size: .86em; }
.chapters h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); margin: 0 0 8px; }
.chapters ul { list-style: none; padding: 0; margin: 0; }
.chapters li { margin: 5px 0; line-height: 1.35; }
.chapters a { color: inherit; opacity: .75; }
.chapters .level3 { padding-left: 12px; }
.neighbours { display: flex; justify-content: space-between; gap: 14px; margin-top: 48px; }
.neighbours a { padding: 10px 16px; border: 1px solid var(--border); border-radius: 10px; text-decoration: none; }
.neighbours a:last-child { text-align: right; }
.neighbours small { display: block; color: var(--muted); }
.sidebar .topics { margin: 0; padding-left: 12px; font-size: .88em; opacity: .85; }
.to-pages { display: none; margin-left: auto; }
@media (max-width: 1100px) { .chapters { display: none; } }
@media (max-width: 760px) { .to-pages { display: inline; } .sidebar { order: 1; border-bottom: none; border-top: 1px solid var(--border); } }
.search { position: relative; flex: 0 1 300px; margin-left: auto; align-self: center; }
.search[hidden] { display: none; }
.search input { box-sizing: border-box; width: 100%; font: inherit; font-size: 14px; padding: 7px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: inherit; }
.search ul, .search p { position: absolute; z-index: 5; right: 0; width: min(460px, 92vw); max-height: min(70vh, 560px); overflow-y: auto; margin: 6px 0 0; padding: 6px; box-sizing: border-box; list-style: none; border: 1px solid var(--border); border-radius: 10px; background: var(--bg); box-shadow: 0 10px 30px rgb(0 0 0 / .25); }
.search p { padding: 12px 14px; font-size: 14px; }
.search :is(ul, p)[hidden] { display: none; }
.search li a { display: block; padding: 7px 10px; border-radius: 6px; color: inherit; text-decoration: none; }
.search li a:hover { background: var(--code-bg); }
.search li[aria-selected=true] a { background: color-mix(in srgb, var(--accent) 20%, transparent); }
.search strong, .search small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.search strong { font-size: 14px; font-weight: 600; }
.search small { color: var(--muted); font-size: 12.5px; }
.site-header .to-pages { margin-left: 0; }
@media (max-width: 760px) { .search { order: 1; flex: 1 1 100%; } .search ul, .search p { left: 0; right: auto; width: 100%; } .site-header .to-pages { margin-left: auto; } }
.code { position: relative; }
.copy { position: absolute; top: 7px; right: 7px; font: 12px/1 -apple-system, BlinkMacSystemFont, sans-serif; padding: 6px 9px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg); color: var(--fg); cursor: pointer; opacity: 0; }
.code:hover .copy, .copy:focus-visible { opacity: 1; }
@media (hover: none) { .copy { opacity: .85; } }
main footer { margin-top: 40px; padding-top: 12px; border-top: 1px solid var(--border); color: var(--muted); font-size: 14px; }
main footer p { margin: 6px 0; }
@media print {
  @page { margin: 12mm; }
  .site-header, .sidebar, .chapters, .neighbours, main footer, .copy { display: none !important; }
  main { padding: 0; }
  .page-keys { font-size: 10.5px; line-height: 1.3; }
  .page-keys main { columns: 2; column-gap: 8mm; }
  .page-keys h1 { font-size: 20px; }
  .page-keys h2 { font-size: 13px; margin: 10px 0 5px; padding: 0; border: none; break-after: avoid; }
  .page-keys p { margin: 5px 0; }
  .page-keys table { display: table; }
  .page-keys tr { break-inside: avoid; }
  .page-keys :is(th, td) { padding: 2px 6px; }
}
.example { margin: 24px 0; }
main img:is([src^="example-"], [src^="look-"]) { border-radius: 0; filter: drop-shadow(0 8px 18px rgb(0 0 0 / .28)); }
.example figcaption { margin-top: 6px; font-size: .88em; opacity: .7; }
`

/** What is told of a plugin or a Spoon in a few words. */
const factsOf = (each) => [
    each.isSpoon ? "Spoon" : "Built in", each.by, each.isForeign ? "not reviewed" : "", each.version ? `v${each.version}` : "", each.changed ? `changed ${each.changed}` : "",
    !each.isSpoon && each.commands.length ? `${each.commands.length} ${each.commands.length === 1 ? "command" : "commands"}` : "",
    each.isOff ? "off by default" : "", each.needs?.length ? `needs ${each.needs.join(", ")}` : "",
].filter(Boolean)

const KINDS = ["Built in", "Spoons"]
// The topic here of each topic of awesome-hs2. A new one of theirs is under OTHER until it is named here.
const OTHER = "Other"
const TOPICS = {
    "Windows & Displays": "Apps and Windows", "Launchers & Hotkeys": "Apps and Windows", "Clipboard & Text": "Text", "Audio & Meetings": "The Mac", "App Integrations": "Apps and Windows",
    "Screen & Pointer": "The Mac", "System & Monitoring": "The Mac", "Accessibility": "The Mac", "Building Blocks": "The Launcher",
}
// The pages that a person should see first, in this order.
const FIRST = ["plugin-windows", "plugin-files", "plugin-maccy", "plugin-calculator", "plugin-snippets", "spoon-ScreenEffects"]
// After them so many Spoons with the most stars.
const STARRED = 6
const MOST = 6
const namesOf = (each) => [...each.actions, ...each.plugins.flatMap(({ commands }) => commands.map(({ title }) => title))]
/** The names of what a Spoon adds to the launcher, the first ones by name. */
const adds = (names) => names.length > MOST + 1 ? `${names.slice(0, MOST).join(", ")} and ${names.length - MOST} more` : names.join(", ")

/**
 * The plugins and the Spoons that add something to the launcher, as cards: with a page here, or else with the Spoon's own on GitHub.
 * @param {Awaited<ReturnType<typeof communitySpoons>>} community
 * @param {Record<string, { title: string }[]>} drawn From `drawExamples`
 */
function extensions(community, drawn) {
    const own = entries()
    const isOurs = (each) => each.url.startsWith("https://github.com/saemeon/")
    const listed = new Map(community.filter(isOurs).map((each) => [each.name, each]))
    const ownerOf = ({ url }) => url.split("/")[3]
    const topicOf = (each) => TOPICS[each?.topic] ?? OTHER
    const others = community.filter((each) => !isOurs(each))
    const joining = others.filter((each) => each.hasPlugin || each.actions.length)
    const all = [
        ...own.map((each) => ({
            ...each, href: pageOf(each.file),
            ...(each.isSpoon ? { categories: [topicOf(listed.get(each.title))], adds: adds(each.commands), stars: listed.get(each.title)?.stars, owner: listed.get(each.title) && ownerOf(listed.get(each.title)) } : {}),
        })),
        ...joining.map((each) => ({
            title: each.name, text: each.description, stars: each.stars, owner: ownerOf(each), version: each.version, by: `by ${each.author}`, isSpoon: true, isForeign: true, categories: [topicOf(each)],
            commands: namesOf(each), adds: adds(namesOf(each)) || "its own commands and lists", ...(each.hasPlugin ? { href: pageOf(communityFile(each)) } : { href: each.url, isOutside: true }),
        })),
    ].sort((a, b) => a.title.localeCompare(b.title, "en"))
    const first = FIRST.map((name) => all.find(({ href }) => href === `${name}.html`)).filter((each) => each !== undefined)
    // The Spoons of a collection share its stars, and some people wrote many, so each person has one place.
    const places = new Set()
    const starred = all.filter(({ stars }) => stars).sort((a, b) => b.stars - a.stars)
        .filter(({ owner }) => !places.has(owner) && places.add(owner)).slice(0, STARRED)
    const groups = { "Good to start with": first, "Spoons with the most stars": starred, "All others": all.filter((each) => !first.includes(each) && !starred.includes(each)) }
    const topics = [...Object.keys(CATEGORIES), OTHER].filter((name) => all.some(({ categories }) => categories.includes(name)))
    const pictures = all.flatMap((each) => {
        const name = each.href.replace(/^plugin-|\.html$/g, "")
        return (drawn[name] ?? []).map(({ title }, index) => ({ each, title, picture: pictureOf(name, index) }))
    })
    return cards({ topics, groups, pictures, rest: others.length - joining.length })
}

/** The home page: the extensions to start with, each with its first picture, and the chapters of the README. */
function homePage(readme, drawn, repository) {
    const own = entries()
    const cards = FIRST.flatMap((name) => {
        const each = own.find(({ file }) => pageOf(file) === `${name}.html`)
        const key = name.replace(/^plugin-/, "")
        return each ? [{ title: each.title, text: each.text, href: `${name}.html`, picture: drawn[key]?.length ? pictureOf(key, 0) : undefined }] : []
    })
    return home(readme, { cards, news: newest(3), links: [["Something does not work", "docs/start/problems.md"], ["Source on GitHub", repository]] })
}

// A card for each, with a search and a menu of the kinds and the topics. Without JavaScript every card is there.
function cards({ topics, groups, pictures, rest }) {
    // A number of commands is the sign of the command key and the number. A pointer on it shows the words.
    const short = (fact) => /^\d+ commands?$/.test(fact) ? `<abbr title="${fact}">⌘ ${parseInt(fact)}</abbr>` : /^changed /.test(fact) ? `<time>${escape(fact)}</time>` : escape(fact)
    // What the search and the menu look at.
    const found = (each, ...more) => `data-kind="${KINDS[each.isSpoon ? 1 : 0]}" data-topics="${escape(each.categories.join("|"))}" data-words="${escape([each.title, each.text, ...each.categories, ...each.commands, ...factsOf(each), ...more].join(" ").toLowerCase())}"`
    const card = (each) => {
        const { title, text, href, isOutside, categories, adds: added, stars } = each
        const facts = factsOf(each)
        return `<a class="card" href="${escape(href)}"${isOutside ? ' target="_blank" rel="noopener"' : ""} ${found(each)}><strong><i style="--hue: ${topics.indexOf(categories[0]) * 30}" aria-hidden="true">${escape(title[0].toUpperCase())}</i>${escape(title)}${stars ? `<em title="Stars of its repository on GitHub">★ ${stars}</em>` : ""}</strong><span>${escape(text)}</span>${added ? `<small class="adds"><b>Adds</b> ${escape(added)}</small>` : ""}<small>${facts.map(short).join(" · ")}</small></a>`
    }
    const shot = ({ each, title, picture }) => `<a class="shot" href="${escape(each.href)}" ${found(each, title)}><strong>${escape(each.title)}</strong><span>${escape(title)}</span><img src="${escape(picture)}" alt="" loading="lazy"></a>`
    const options = (group, names) => `<optgroup label="${group}">
${names.map((name) => `<option id="${escape(anchor(name))}">${escape(name)}</option>`).join("\n")}
</optgroup>`
    return `<h1>Extensions</h1>
<p>Everything in the launcher comes from an extension. A <strong>plugin</strong> is built in, and you switch it on or off. A <strong>Spoon</strong> is a program of its own for Hammerspoon: <a href="extensions-spoons.html#load-a-spoon">load it in your <code>init.js</code></a>, and the launcher shows what it adds.</p>
<p>The Spoons by others come from the list <a href="https://github.com/hugoh/awesome-hs2">awesome-hs2</a>${rest ? `, which has ${rest} more that add nothing to the launcher by themselves` : ""}. Nobody here has reviewed them, and a Spoon can do all that Hammerspoon can. So read its code first.</p>
<div class="find" hidden>
<input type="search" placeholder="Search extensions and their commands… (press /)" aria-label="Search extensions">
<select aria-label="Show">
<option>All extensions</option>
${options("Kind", KINDS)}
${options("Category", topics)}
</select>
<div class="view" role="group" aria-label="View">
<button type="button" data-view="cards" aria-pressed="true">Cards</button>
<button type="button" data-view="list" aria-pressed="false">List</button>
${pictures.length ? '<button type="button" data-view="pictures" aria-pressed="false">Pictures</button>\n' : ""}</div>
</div>
<p class="none" hidden>No extension matches. <a href="write-plugin.html">Write one</a>.</p>
${Object.entries(groups).filter(([, all]) => all.length).map(([title, all]) => `<section>
<h2>${title}</h2>
<div class="cards">
${all.map(card).join("\n")}
</div>
</section>`).join("\n")}
${pictures.length ? `<section id="pictures" hidden>
<h2>What it looks like</h2>
<div class="shots">
${pictures.map(shot).join("\n")}
</div>
</section>` : ""}
<script>
const find = document.querySelector(".find"), field = find.querySelector("input"), all = [...document.querySelectorAll(".card")]
const shots = [...document.querySelectorAll(".shot")], gallery = document.querySelector("#pictures")
let current = "cards"
// The first choice of the menu is all of them.
const menu = find.querySelector("select")
function show() {
    const words = field.value.toLowerCase().split(/\\s+/).filter(Boolean)
    for (const card of [...all, ...shots]) card.hidden = !((menu.selectedIndex === 0 || [card.dataset.kind, ...card.dataset.topics.split("|")].includes(menu.value)) && words.every((word) => card.dataset.words.includes(word)))
    for (const section of document.querySelectorAll("main section")) section.hidden = (section === gallery) !== (current === "pictures") || [...section.querySelectorAll(".card, .shot")].every((card) => card.hidden)
    document.querySelector(".none").hidden = (current === "pictures" ? shots : all).some((card) => !card.hidden)
}
// The list has every extension in one place, in the order of the names. The cards go back to their sections.
const homes = all.map((card) => card.parentElement), whole = document.createElement("section"), views = [...find.querySelectorAll("[data-view]")]
const titleOf = (card) => card.querySelector("strong i").nextSibling.data
const sorted = [...all].sort((a, b) => titleOf(a).localeCompare(titleOf(b), "en"))
whole.append(Object.assign(document.createElement("h2"), { textContent: "From A to Z" }), Object.assign(document.createElement("div"), { className: "cards" }))
document.querySelector("main section:last-of-type").after(whole)
function view(name) {
    current = name
    document.body.classList.toggle("as-list", name === "list")
    if (name === "list") whole.lastChild.append(...sorted)
    else all.forEach((card, index) => homes[index].append(card))
    views.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === name)))
    show()
}
views.forEach((button) => button.addEventListener("click", () => { view(button.dataset.view); try { localStorage.setItem("extensions.view", button.dataset.view) } catch {} }))
// A link to a kind, a topic or the pictures opens it. A topic has the name of its heading in the Markdown.
function open() { if (gallery && location.hash === "#pictures") view("pictures"); menu.selectedIndex = Math.max(0, [...menu.options].findIndex((option) => option.id && option.id === location.hash.slice(1))); show() }
menu.addEventListener("change", () => {
    const { id } = menu.selectedOptions[0]
    history.replaceState(null, "", id ? "#" + id : location.pathname)
    show()
})
field.addEventListener("input", show)
addEventListener("hashchange", open)
addEventListener("keydown", (event) => { if (document.activeElement !== field && event.key === "/") { event.preventDefault(); field.focus() } })
find.hidden = false
let last = null
try { last = localStorage.getItem("extensions.view") } catch {}
open()
if (current !== "pictures" && (last === "list" || gallery && last === "pictures")) view(last)
</script>`
}

// The chapters of a page. One with a few needs no list of them.
function chapters(body) {
    const found = [...body.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)]
    return found.length < 3 ? "" : `<aside class="chapters" aria-label="On this page">
  <h2>On this page</h2>
  <ul>
${found.map(([, level, id, text]) => `    <li class="level${level}"><a href="#${id}">${text.replace(/<[^>]+>/g, "")}</a></li>`).join("\n")}
  </ul>
</aside>`
}

// The page before and the page after, in the order of the sidebar.
function neighbours(current) {
    const at = ALL.findIndex(({ to }) => to === current)
    const link = (page, label) => page ? `<a href="${page.to}"><small>${label}</small>${escape(page.title)}</a>` : "<span></span>"
    return `<nav class="neighbours" aria-label="Previous and next page">${link(ALL[at - 1], "Previous")}${link(ALL[at + 1], "Next")}</nav>`
}

/** Where the text of a page is changed. Nothing for one that is made from the code of many files. */
function sourceOf(file, repository) {
    const [, kind, name] = /^docs\/(plugin|spoon)s\/(\w+)\.md$/.exec(file) ?? []
    if (kind === "spoon") return `https://github.com/saemeon/Spoons2/tree/main/${name}.spoon2`
    const at = kind && file !== INDEX ? `CommandLayer.spoon2/plugins/${name}.js` : file
    return fs.existsSync(path.join(ROOT, at)) ? `${repository}/edit/main/${at}` : undefined
}

/** The end of each page: the ways to change or report it, and which version it is about. */
function foot({ title, file, isMarkdown, repository }) {
    const edit = file && sourceOf(file, repository)
    const links = [
        edit && [edit, "Edit this page"], isMarkdown && [file, "This page as Markdown"],
        [`${repository}/issues/new?title=${encodeURIComponent(`${title}: `)}`, "Report a problem"],
    ].filter((each) => each)
    return `<footer>
<p>${links.map(([href, label]) => `<a href="${escape(href)}">${label}</a>`).join(" · ")}</p>
<p>This site describes version ${VERSION} of the launcher. The page About of the settings window says which one you have. <a href="start-install.html#update-or-remove">How to update</a></p>
</footer>`
}

const textIn = (markup) => markup.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()

/** What a page is about, for a link to it that is shared: its first paragraph. It is escaped already. */
function aboutIn(body) {
    const first = [...body.matchAll(/<p(?: class="lead")?>([\s\S]*?)<\/p>/g)].map(([, text]) => textIn(text)).find((text) => text.length > 30) ?? ""
    return (first.length > 200 ? `${first.slice(0, 200).replace(/\s\S*$/, "")}…` : first).replace(/"/g, "&quot;")
}

/**
 * What the search of the site finds: each page, its chapters, and each row of a table that begins with a name in
 * code, or is a command or a list. An entry is its name, the number of its page, the chapter and more words.
 * @param {{ to: string, title: string, body: string }[]} shown
 */
function searchIndex(shown) {
    const decoded = (text) => textIn(text).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    const entries = shown.flatMap(({ title, body }, page) => {
        let chapter = ""
        const inside = [...body.matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>|<tr[^>]*>([\s\S]*?)<\/tr>/g)].flatMap(([, , id, heading, row]) => {
            if (id) { chapter = id; return [[decoded(heading), page, id]] }
            const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(([, cell]) => cell.trim())
            if (!cells.length || !(cells[0].startsWith("<code>") || ["commands", "lists"].includes(chapter))) return []
            const id_ = cells.length > 1 && /^<code>[^<]*<\/code>$/.test(cells[cells.length - 1]) ? `${chapter === "lists" ? "list " : ""}${decoded(cells[cells.length - 1])}` : ""
            return [[decoded(cells[0]), page, chapter, ...(id_ ? [id_] : [])]]
        })
        const known = new Set()
        return [[title, page, "", decoded(aboutIn(body))], ...inside.filter((entry) => !known.has(entry.join()) && known.add(entry.join()))]
    })
    // A chapter that many pages have, such as Changelog, leads nowhere in particular.
    const times = Map.groupBy(entries, ([name]) => name)
    const found = entries.filter(([name, , chapter, more]) => !chapter || more || name.length < 80 && (times.get(name)?.length ?? 0) <= 5)
    return `globalThis.SEARCH = ${JSON.stringify({ pages: shown.map(({ to, title }) => [to, title]), entries: found })}\n`
}

/**
 * `current` is the page that the sidebar marks: for a page of a plugin, the one that lists them all. `file` is where
 * its text comes from, and `isMarkdown` whether the site has that as Markdown.
 * @param {{ title: string, to: string, current: string, body: string, repository: string, isPart?: boolean, file?: string, isMarkdown?: boolean }} page
 */
function layout({ title, to, current, body, repository, isPart = false, file, isMarkdown = false }) {
    const about = aboutIn(body)
    const name = escape(title === "Overview" ? NAME : `${title} · ${NAME}`)
    const item = (href, label) => `    <li><a href="${href}"${href === current ? ' aria-current="page"' : ""}>${escape(label)}</a></li>`
    // The topics of the extensions, only where someone looks at extensions: the sidebar is long enough.
    const topics = current === EXTENSIONS ? `\n    <li><ul class="topics">\n${Object.keys(CATEGORIES).map((name) => item(`${EXTENSIONS}#${anchor(name)}`, name)).join("\n")}\n    </ul></li>` : ""
    const aside = current === EXTENSIONS && !isPart ? "" : chapters(body)
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title>
<meta name="description" content="${about}">
<meta property="og:title" content="${name}">
<meta property="og:description" content="${about}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}${to === "index.html" ? "" : to}">
<meta property="og:image" content="${SITE}assets/settings.png">
<link rel="stylesheet" href="style.css">
${isMarkdown ? `<link rel="alternate" type="text/markdown" href="${file}">\n` : ""}<script src="site.js" defer></script>
</head>
<body class="page-${to.replace(/\.html$/, "")}">
<header class="site-header">
  <a class="site-title" href="index.html">${NAME}</a>
  <span class="site-subtitle">A keyboard launcher for macOS, built on Hammerspoon 2</span>
  <div class="search" role="search" hidden>
    <input type="search" placeholder="Search all pages… (⌘K)" aria-label="Search all pages" role="combobox" aria-expanded="false" aria-controls="found" aria-autocomplete="list" autocomplete="off" spellcheck="false">
    <ul id="found" role="listbox" aria-label="Results" hidden></ul>
    <p role="status" hidden></p>
  </div>
  <a class="to-pages" href="#pages">All pages</a>
</header>
<div class="layout">
<nav class="sidebar" id="pages" aria-label="Pages">
${Object.entries(GROUPS).map(([group, all]) => `  <h2>${group}</h2>\n  <ul>\n${all.map((page) => item(page.to, page.title) + (page.to === EXTENSIONS ? topics : "")).join("\n")}\n  </ul>`).join("\n")}
  <h2>Take part</h2>
  <ul>
${[
        [repository, "Source on GitHub"], [`${repository}/releases`, "Releases"],
        ["https://www.hammerspoon.org/2/main/js/", "Hammerspoon 2 API"],
    ].map(([href, label]) => item(href, label)).join("\n")}
  </ul>
</nav>
<main>
${body}
${isPart ? "" : neighbours(current)}
${foot({ title, file, isMarkdown, repository })}
</main>
${aside}
</div>
${body.includes('<pre class="mermaid">') ? CHARTS : ""}</body>
</html>
`
}

// A page that is no longer there leads to the one that has its chapter, and without one to the first, which can name a chapter itself.
function movedPage(files, [start, ...others]) {
    const [first] = start.split("#")
    const places = Object.fromEntries([...others].reverse().flatMap((to) => [...files[to].matchAll(/<h[1-3] id="([^"]+)"/g)].map(([, id]) => [id, to])))
    Object.assign(places, Object.fromEntries(Object.entries(ENDED).filter(([, to]) => others.includes(to))))
    for (const [, id] of files[first].matchAll(/<h[1-3] id="([^"]+)"/g)) delete places[id]
    return `<!doctype html>\n<meta charset="utf-8">\n<title>${NAME}</title>\n<meta http-equiv="refresh" content="1; url=${start}">\n<script>const places = ${JSON.stringify(places)}\nlocation.replace(location.hash ? (places[location.hash.slice(1)] ?? "${first}") + location.hash : "${start}")</script>\n<p>This page is now <a href="${start}">here</a>.</p>\n`
}

/** @param {Record<string, string>} texts The Markdown of the pages by file */
function agentText(texts, repository) {
    const words = (file) => Math.round(texts[file].split(/\s+/).length / 100) * 100
    const line = ({ file, about }) => `- [${file}](${SITE}${file}): ${about} (${words(file)} words)`
    // Who writes a plugin is the one who asks an agent most often.
    const groups = Object.entries(GROUPS).sort(([a], [b]) => Number(b === "Write your own") - Number(a === "Write your own"))
    const parts = groups.map(([title, all]) => `## ${title}\n\n${all.filter(({ file }) => file).map(line).join("\n")}\n`)
    const start = markdownOf(AGENTS, texts, repository, (at) => `${SITE}${at}`).replace(/^# .*\n\n/, "")
    return `# ${NAME}\n\n> A keyboard launcher for macOS, built on Hammerspoon 2. Everything is a command with an id. A user changes it with JSON files, as in VS Code, and a plugin is one JavaScript file.\n\nThis text is about version ${VERSION}.\n\n${start}\n# All pages\n\n${parts.join("\n")}`
}

/**
 * The files of the site.
 * @param {Record<string, { title: string, svg: string }[]>} [drawn] From `drawExamples`
 * @param {Awaited<ReturnType<typeof communitySpoons>>} [community] The Spoons of others
 * @param {Record<string, string>} [looks] From `drawLooks`
 * @param {Awaited<ReturnType<typeof releasesOf>>} [releases]
 * @returns {Record<string, any>} Each page's text by its name, and the bytes of a picture
 */
function site(drawn = {}, community = [], looks = {}, releases = []) {
    const slug = SLUG
    const repository = `https://github.com/${slug}`
    /** @type {Record<string, string>} */
    const files = { ".nojekyll": "", ...looks, "site.js": fs.readFileSync(path.join(__dirname, "site", "site.js"), "utf8"), "demo.js": bundle(), "style.css": `${stylesheet()}\nmain img { max-width: 100%; height: auto; border-radius: 8px; }\n${CARD_STYLE}\n${fs.readFileSync(path.join(__dirname, "site", "home.css"), "utf8")}` }
    const made = pages(releases)
    const written = PAGES.filter(({ file }) => fs.existsSync(path.join(ROOT, file))).map(({ file }) => [file, fs.readFileSync(path.join(ROOT, file), "utf8")])
    const texts = { ...Object.fromEntries(written), ...made }
    /** @type {{ to: string, title: string, body: string }[]} */
    const shown = []
    const add = (page) => { files[page.to] = layout({ ...page, repository }); shown.push(page) }
    for (const { file, to, title, from } of PAGES) {
        const body = to === EXTENSIONS ? extensions(community, drawn) : html(file, file === "README.md" ? homePage(texts[file], drawn, repository) : texts[file], repository)
        add({ title, to, current: from ?? to, isPart: Boolean(from), body, file, isMarkdown: true })
    }
    for (const [file, text] of Object.entries(made)) {
        const to = /** @type {string} */ (pageOf(file))
        if (to in files) continue
        const mine = drawn[drawnName(file)] ?? []
        mine.forEach(({ svg }, index) => { files[pictureOf(drawnName(file), index)] = svg })
        // The pictures that a Spoon of ours has in its folder.
        for (const [, name, picture] of text.matchAll(/\]\(https:\/\/[\w./-]+?\/spoon-(\w+)\/([\w./-]+)\)/g)) files[`spoon-${name}/${picture}`] = fs.readFileSync(path.join(FOLDER, `${name}.spoon2`, picture))
        add({ title: /^# (.+)$/m.exec(text)?.[1] ?? "", to, current: EXTENSIONS, isPart: true, body: html(file, text, repository, mine), file, isMarkdown: true })
    }
    for (const each of community.filter(({ hasPlugin, url }) => hasPlugin && !url.startsWith("https://github.com/saemeon/"))) {
        const file = communityFile(each)
        add({ title: each.name, to: pageOf(file), current: EXTENSIONS, isPart: true, body: html(file, communityPage(each), repository, [], each) })
    }
    for (const [old, now] of Object.entries(MOVED)) files[old] = movedPage(files, now)
    for (const [old, [title, now]] of Object.entries(MOVED_TEXTS)) files[old] = `# ${title}\n\nThis is now a chapter of [another page](${now}).\n`
    for (const file of Object.keys(texts)) files[file] = markdownOf(file, texts, repository)
    files[AGENT] = agentText(texts, repository)
    const spoons = findSpoons().map(readSpoon)
    const spoon = spoons[0]
    const page = spoonPage({ spoon, analysis: analyseSource(spoon.source), spoons, repoName: NAME, slug })
    add({ title: OPTIONS.title, to: OPTIONS.to, current: OPTIONS.to, body: /<main>\n([\s\S]*)\n<\/main>/.exec(page)?.[1] ?? "", file: "CommandLayer.spoon2/init.js" })
    files["search-index.js"] = searchIndex(shown)
    files["index.json"] = index(VERSION, community)
    return files
}

module.exports = { site, drawExamples, PAGES }

async function write() {
    const community = await communitySpoons().catch((error) => { console.warn(`Without the Spoons of others: ${error.message}`); return [] })
    const releases = await releasesOf(fromGitHub).catch((error) => { console.warn(`Without the releases: ${error.message}`); return [] })
    const files = site(await drawExamples(), community, writer() ? await drawLooks() : {}, releases)
    const out = path.resolve(process.argv[2] ?? path.join(ROOT, "_site"))
    fs.rmSync(out, { recursive: true, force: true })
    fs.cpSync(path.join(ROOT, "assets"), path.join(out, "assets"), { recursive: true })
    for (const [name, text] of Object.entries(files)) {
        fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true })
        fs.writeFileSync(path.join(out, name), text)
    }
    console.log(`Wrote the site to ${path.relative(process.cwd(), out) || "."}`)
}

if (require.main === module) write()
