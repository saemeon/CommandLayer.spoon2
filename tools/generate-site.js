#!/usr/bin/env node
// Builds the documentation website from the README, the pages in docs/ and the comments in init.js.
// Nothing is written for the site alone: change those files. The pages of the plugins and Spoons are made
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
const { communityFile, communityPage, pages, entries, CATEGORIES, INDEX } = require("./generate-pages")
const { communitySpoons } = require("./lib/spoons")
const { shippedExamples, play, svgOf, writer } = require("./lib/examples")

const NAME = "Command Layer"
const SLUG = repositorySlug() ?? "saemeon/CommandLayer.spoon2"
const SITE = docsURL("saemeon/CommandLayer.spoon2") ?? ""
const EXTENSIONS = "extensions.html"
// The pages that became this one. A link to them leads on, also one to a topic.
const MOVED = ["plugins.html", "spoons.html"]
const PAGES = [
    { file: "README.md", to: "index.html", title: "Overview" },
    { file: "docs/how-it-works.md", to: "how-it-works.html", title: "How it works" },
    { file: "docs/using.md", to: "using.html", title: "Using the launcher" },
    { file: "docs/lists.md", to: "lists.html", title: "Lists and prefixes" },
    { file: INDEX, to: EXTENSIONS, title: "Extensions" },
    { file: "docs/configuration.md", to: "configuration.html", title: "Configuration" },
    { file: "docs/events.md", to: "events.html", title: "Using the launcher from outside" },
    { file: "docs/writing-plugins.md", to: "writing-plugins.html", title: "Writing a plugin" },
    { file: "docs/plugin-reference.md", to: "plugin-reference.html", title: "Plugin reference" },
    { file: "docs/reference.md", to: "reference.html", title: "Settings of the launcher" },
]
// The options of hs.spoons.use, from the comments in init.js. The name is the one the page always had.
const OPTIONS = { to: "CommandLayer.html", title: "Options in init.js" }

// An overview for a coding agent, in the form of https://llmstxt.org. The site has each page as Markdown too,
// under the name it has in the repository or would have there, so their links to each other work.
const AGENT = {
    to: "llms.txt",
    parts: {
        "To write a plugin": {
            "docs/writing-plugins.md": "start here: an example, then lists, commands, settings, forms, previews and themes",
            "docs/how-it-works.md": "the model: the parts, the way of a command, `when` and `requires`",
            "docs/plugin-reference.md": "the full contract: every field of a plugin and every member of `cl`. Search it for the one you need",
        },
        "To configure it": {
            "docs/configuration.md": "the settings and key files, with examples",
            "docs/plugins/README.md": "every plugin, by topic. Each has a page with what it needs, its commands and its settings",
            "docs/lists.md": "every list, with its prefix and its name in `pickers`",
            "docs/reference.md": "the settings of the launcher itself",
        },
        "To run its commands from outside": {
            "docs/events.md": "start here to run a command from the command line or as an agent, and for events, widgets and scripts",
        },
        "To use it": {
            "README.md": "what it does, and how to install it",
            "docs/using.md": "keys, lists, actions, voice and permissions",
        },
    },
}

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

/** The pictures of the examples, by plugin. None without RichChooser, and then the steps stay as text. */
async function drawExamples() {
    if (!writer()) { console.warn("No pictures of the examples: the repository Spoons2 is not beside this one, nor in SPOONS2."); return {} }
    /** @type {Record<string, { title: string, svg: string }[]>} */
    const drawn = {}
    for (const [name, examples] of Object.entries(shippedExamples())) {
        drawn[name] = []
        for (const example of examples) drawn[name].push({ title: example.title, svg: svgOf(await play(name, example), example.title) })
    }
    return drawn
}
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
            code({ text: code, lang }) {
                if (lang === "mermaid" && !foreign) return `<pre class="mermaid">${escape(code)}</pre>\n`
                const example = lang === "launcher" ? drawn[examples++] : undefined
                if (example) return `<figure class="example"><img src="${pictureOf(path.basename(file, ".md"), examples - 1)}" alt="${escape(example.title)}"><figcaption>${escape(example.title)}</figcaption></figure>\n`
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

// What is about the inside has a page of its own here.
const overview = (text) => {
    const from = text.indexOf("\n## Under the hood")
    const to = text.indexOf("\n## ", from + 1)
    return from === -1 ? text : text.slice(0, from) + (to === -1 ? "" : text.slice(to))
}

const CARD_STYLE = `
.find { display: flex; flex-wrap: wrap; gap: 8px; margin: 20px 0; }
.find input { flex: 1 1 100%; font: inherit; padding: 10px 14px; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 10px; background: transparent; color: inherit; }
.find button { font: inherit; font-size: .85em; padding: 4px 12px; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); border-radius: 99px; background: transparent; color: inherit; cursor: pointer; }
.find button[aria-pressed=true] { background: color-mix(in srgb, currentColor 16%, transparent); }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
.card { display: flex; flex-direction: column; gap: 8px; padding: 16px; border: 1px solid color-mix(in srgb, currentColor 16%, transparent); border-radius: 12px; color: inherit; text-decoration: none; }
.card:hover, .card:focus-visible { border-color: color-mix(in srgb, currentColor 45%, transparent); }
.card[hidden] { display: none; }
.card strong { display: flex; align-items: center; gap: 10px; font-size: 1.05em; }
.card i { display: grid; place-items: center; width: 30px; height: 30px; flex: none; border-radius: 8px; background: hsl(var(--hue) 55% 45%); color: white; font-style: normal; font-size: .9em; }
.card span { flex: 1; opacity: .8; font-size: .92em; line-height: 1.45; }
.card small { opacity: .65; }
.find div { display: flex; flex-wrap: wrap; gap: 8px; flex: 1 1 100%; }
.card em { margin-left: auto; order: 1; font-style: normal; font-weight: 400; font-size: .8em; opacity: .7; }
.card .adds { opacity: .9; }
.card[target] strong::after { content: "↗"; opacity: .5; font-weight: 400; }
.example { margin: 24px 0; }
.example img { border-radius: 0; filter: drop-shadow(0 8px 18px rgb(0 0 0 / .28)); }
.example figcaption { margin-top: 6px; font-size: .88em; opacity: .7; }
`

/** What is told of a plugin or a Spoon in a few words. */
const factsOf = (each) => [
    each.isSpoon ? "Spoon" : "Built in", each.by, each.isForeign ? "not reviewed" : "", each.version ? `version ${each.version}` : "", each.changed ? `changed ${each.changed}` : "",
    !each.isSpoon && each.commands.length ? `${each.commands.length} ${each.commands.length === 1 ? "command" : "commands"}` : "",
    each.isOff ? "off at first" : "", each.needs?.length ? `needs ${each.needs.join(", ")}` : "",
].filter(Boolean)

const KINDS = ["Built in", "Spoons"]
// The topic here of each topic of awesome-hs2. A new one of theirs is under OTHER until it is named here.
const OTHER = "Other"
const TOPICS = {
    "Windows & Displays": "Apps and Windows", "Launchers & Hotkeys": "Apps and Windows", "Clipboard & Text": "Text", "Audio & Meetings": "The Mac", "App Integrations": "Apps and Windows",
    "Screen & Pointer": "The Mac", "System & Monitoring": "The Mac", "Accessibility": "The Mac", "Building Blocks": "The Launcher",
}
// The plugins that a person should see first, in this order.
const FIRST = ["windows", "files", "browser", "maccy", "calendar", "calculator", "units", "snippets", "emoji", "rewrite", "translate", "git"]
// After them so many Spoons with the most stars.
const STARRED = 6
const MOST = 6
const namesOf = (each) => [...each.actions, ...each.plugins.flatMap(({ commands }) => commands.map(({ title }) => title))]
/** The names of what a Spoon adds to the launcher, the first ones by name. */
const adds = (names) => names.length > MOST + 1 ? `${names.slice(0, MOST).join(", ")} and ${names.length - MOST} more` : names.join(", ")

/**
 * The plugins and the Spoons that add something to the launcher, as cards: with a page here, or else with the Spoon's own on GitHub.
 * @param {Awaited<ReturnType<typeof communitySpoons>>} community
 */
function extensions(community) {
    const own = entries()
    const isOurs = (each) => each.url.startsWith("https://github.com/saemeon/")
    const listed = new Map(community.filter(isOurs).map((each) => [each.name, each]))
    const repositoryOf = ({ url }) => url.split("/").slice(3, 5).join("/")
    const topicOf = (each) => TOPICS[each?.topic] ?? OTHER
    const others = community.filter((each) => !isOurs(each))
    const joining = others.filter((each) => each.hasPlugin || each.actions.length)
    const all = [
        ...own.map((each) => ({
            ...each, href: pageOf(each.file),
            ...(each.isSpoon ? { categories: [topicOf(listed.get(each.title))], adds: adds(each.commands), stars: listed.get(each.title)?.stars, repository: listed.get(each.title) && repositoryOf(listed.get(each.title)) } : {}),
        })),
        ...joining.map((each) => ({
            title: each.name, text: each.description, stars: each.stars, repository: repositoryOf(each), version: each.version, by: `by ${each.author}`, isSpoon: true, isForeign: true, categories: [topicOf(each)],
            commands: namesOf(each), adds: adds(namesOf(each)) || "its own commands and lists", ...(each.hasPlugin ? { href: pageOf(communityFile(each)) } : { href: each.url, isOutside: true }),
        })),
    ].sort((a, b) => a.title.localeCompare(b.title, "en"))
    const first = FIRST.map((name) => all.find(({ href }) => href === `plugin-${name}.html`)).filter((each) => each !== undefined)
    // The Spoons of a collection share its stars, so each repository has one place.
    const places = new Set()
    const starred = all.filter(({ stars }) => stars).sort((a, b) => b.stars - a.stars)
        .filter(({ repository }) => !places.has(repository) && places.add(repository)).slice(0, STARRED)
    const groups = { "Good to start with": first, "Spoons with the most stars": starred, "All others": all.filter((each) => !first.includes(each) && !starred.includes(each)) }
    const topics = [...Object.keys(CATEGORIES), OTHER].filter((name) => all.some(({ categories }) => categories.includes(name)))
    return cards({ topics, groups, rest: others.length - joining.length })
}

// A card for each, with a search, a button for each kind and one for each topic. Without JavaScript every card is there.
function cards({ topics, groups, rest }) {
    const card = (each) => {
        const { title, text, href, isOutside, categories, commands, adds: added, stars } = each
        const facts = factsOf(each)
        const words = [title, text, ...categories, ...commands, ...facts].join(" ").toLowerCase()
        return `<a class="card" href="${escape(href)}"${isOutside ? ' target="_blank" rel="noopener"' : ""} data-kind="${KINDS[each.isSpoon ? 1 : 0]}" data-topics="${escape(categories.join("|"))}" data-words="${escape(words)}"><strong><i style="--hue: ${topics.indexOf(categories[0]) * 30}" aria-hidden="true">${escape(title[0].toUpperCase())}</i>${escape(title)}${stars ? `<em title="Stars of its repository on GitHub">★ ${stars}</em>` : ""}</strong><span>${escape(text)}</span>${added ? `<small class="adds"><b>Adds</b> ${escape(added)}</small>` : ""}<small>${escape(facts.join(" · "))}</small></a>`
    }
    const buttons = (group, names) => `<div role="group" aria-label="${group}" data-group="${group.toLowerCase()}">
${["All", ...names].map((name, index) => `<button type="button"${index ? ` id="${escape(anchor(name))}"` : ""} aria-pressed="${index === 0}">${escape(name)}</button>`).join("\n")}
</div>`
    return `<h1>Extensions</h1>
<p>Everything in the launcher comes from an extension. A <strong>plugin</strong> is built in, and you switch it on or off. A <strong>Spoon</strong> is a program of its own for Hammerspoon: <a href="configuration.html#other-spoons">load it in your <code>init.js</code></a>, and the launcher shows what it adds.</p>
<p>The Spoons by others come from the list <a href="https://github.com/hugoh/awesome-hs2">awesome-hs2</a>${rest ? `, which has ${rest} more that add nothing to the launcher by themselves` : ""}. Nobody here has reviewed them, and a Spoon can do all that Hammerspoon can. So read its code first.</p>
<div class="find" hidden>
<input type="search" placeholder="Search extensions and their commands… (press /)" aria-label="Search extensions">
${buttons("Kind", KINDS)}
${buttons("Topic", topics)}
</div>
<p class="none" hidden>No extension matches. <a href="writing-plugins.html">Write one</a>.</p>
${Object.entries(groups).filter(([, all]) => all.length).map(([title, all]) => `<section>
<h2>${title}</h2>
<div class="cards">
${all.map(card).join("\n")}
</div>
</section>`).join("\n")}
<script>
const find = document.querySelector(".find"), field = find.querySelector("input"), all = [...document.querySelectorAll(".card")]
const groups = [...find.querySelectorAll("[data-group]")].map((group) => [...group.querySelectorAll("button")])
// The button that is chosen in each group; the first one is All.
const chosen = groups.map(([first]) => first)
const fits = (index, values) => chosen[index] === groups[index][0] || values.includes(chosen[index].textContent)
function show() {
    const words = field.value.toLowerCase().split(/\\s+/).filter(Boolean)
    for (const card of all) card.hidden = !(fits(0, [card.dataset.kind]) && fits(1, card.dataset.topics.split("|")) && words.every((word) => card.dataset.words.includes(word)))
    for (const section of document.querySelectorAll("main section")) section.hidden = [...section.querySelectorAll(".card")].every((card) => card.hidden)
    groups.forEach((buttons, index) => buttons.forEach((button) => button.setAttribute("aria-pressed", String(button === chosen[index]))))
    document.querySelector(".none").hidden = all.some((card) => !card.hidden)
}
// A link to a kind or a topic opens it. A topic has the name of its heading in the Markdown.
function open() { groups.forEach((buttons, index) => { chosen[index] = buttons.find((button) => button.id && button.id === location.hash.slice(1)) ?? buttons[0] }); show() }
groups.forEach((buttons, index) => buttons.forEach((button) => button.addEventListener("click", () => {
    chosen[index] = button
    const named = chosen.filter((each) => each.id)
    history.replaceState(null, "", named.length === 1 ? "#" + named[0].id : location.pathname)
    show()
})))
field.addEventListener("input", show)
addEventListener("hashchange", open)
addEventListener("keydown", (event) => { if (document.activeElement !== field && (event.key === "/" || (event.key === "k" && event.metaKey))) { event.preventDefault(); field.focus() } })
find.hidden = false
open()
</script>`
}

function layout({ title, current, body, repository }) {
    const item = (href, label) => `    <li><a href="${href}"${href === current ? ' aria-current="page"' : ""}>${escape(label)}</a></li>`
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title === "Overview" ? NAME : `${title} · ${NAME}`)}</title>
<link rel="stylesheet" href="style.css">
</head>
<body>
<header class="site-header">
  <a class="site-title" href="index.html">${NAME}</a>
  <span class="site-subtitle">A keyboard launcher for macOS, built on Hammerspoon 2</span>
</header>
<div class="layout">
<nav class="sidebar" aria-label="Pages">
  <h2>Documentation</h2>
  <ul>
${[...PAGES, OPTIONS].map((page) => item(page.to, page.title)).join("\n")}
  </ul>
  <h2>Learn more</h2>
  <ul>
${[
        [repository, "Source on GitHub"], [`${repository}/releases`, "Releases"], [`${repository}#under-the-hood`, "How it works inside"],
        ["https://www.hammerspoon.org/2/main/js/spoons-guide.html", "Hammerspoon's Spoons guide"], ["https://www.hammerspoon.org/2/main/js/", "Hammerspoon 2 API"],
    ].map(([href, label]) => item(href, label)).join("\n")}
  </ul>
</nav>
<main>
${body}
</main>
</div>
${body.includes('<pre class="mermaid">') ? CHARTS : ""}</body>
</html>
`
}

/** @param {Record<string, string>} texts The Markdown of the pages by file */
function agentText(texts) {
    const words = (file) => Math.round(texts[file].split(/\s+/).length / 100) * 100
    const line = ([file, about]) => `- [${file}](${SITE}${file}): ${about} (${words(file)} words)`
    const parts = Object.entries(AGENT.parts).map(([title, pages]) => `## ${title}\n\n${Object.entries(pages).map(line).join("\n")}\n`)
    return `# ${NAME}\n\n> A keyboard launcher for macOS, built on Hammerspoon 2. A plugin is a JavaScript file that lists rows and commands.\n\nRead only the page that you need.\n\n${parts.join("\n")}`
}

/**
 * The files of the site.
 * @param {Record<string, { title: string, svg: string }[]>} [drawn] From `drawExamples`
 * @param {Awaited<ReturnType<typeof communitySpoons>>} [community] The Spoons of others
 * @returns {Record<string, string>} Each page's text by its name
 */
function site(drawn = {}, community = []) {
    const slug = SLUG
    const repository = `https://github.com/${slug}`
    /** @type {Record<string, string>} */
    const files = { ".nojekyll": "", "style.css": `${stylesheet()}\nmain img { max-width: 100%; height: auto; border-radius: 8px; }\n${CARD_STYLE}` }
    const made = pages()
    const written = PAGES.filter(({ file }) => fs.existsSync(path.join(ROOT, file))).map(({ file }) => [file, fs.readFileSync(path.join(ROOT, file), "utf8")])
    const texts = { ...Object.fromEntries(written), ...made }
    for (const { file, to, title } of PAGES) {
        const body = to === EXTENSIONS ? extensions(community) : html(file, file === "README.md" ? overview(texts[file]) : texts[file], repository)
        files[to] = layout({ title, current: to, repository, body })
    }
    for (const [file, text] of Object.entries(made)) {
        const to = /** @type {string} */ (pageOf(file))
        if (to in files) continue
        const mine = file.startsWith("docs/plugins/") ? drawn[path.basename(file, ".md")] ?? [] : []
        mine.forEach(({ svg }, index) => { files[pictureOf(path.basename(file, ".md"), index)] = svg })
        files[to] = layout({
            title: /^# (.+)$/m.exec(text)?.[1] ?? "", current: EXTENSIONS, repository,
            body: html(file, text, repository, mine),
        })
    }
    for (const each of community.filter(({ hasPlugin, url }) => hasPlugin && !url.startsWith("https://github.com/saemeon/"))) {
        const file = communityFile(each)
        files[/** @type {string} */ (pageOf(file))] = layout({ title: each.name, current: EXTENSIONS, repository, body: html(file, communityPage(each), repository, [], each) })
    }
    for (const old of MOVED) files[old] = `<!doctype html>\n<meta charset="utf-8">\n<title>Extensions · ${NAME}</title>\n<meta http-equiv="refresh" content="1; url=${EXTENSIONS}">\n<script>location.replace("${EXTENSIONS}" + location.hash)</script>\n<p>This page is now <a href="${EXTENSIONS}">Extensions</a>.</p>\n`
    Object.assign(files, texts)
    files[AGENT.to] = agentText(texts)
    const spoons = findSpoons().map(readSpoon)
    const spoon = spoons[0]
    const page = spoonPage({ spoon, analysis: analyseSource(spoon.source), spoons, repoName: NAME, slug })
    files[OPTIONS.to] = layout({ title: OPTIONS.title, current: OPTIONS.to, repository, body: /<main>\n([\s\S]*)\n<\/main>/.exec(page)?.[1] ?? "" })
    return files
}

module.exports = { site, drawExamples }

async function write() {
    const community = await communitySpoons().catch((error) => { console.warn(`Without the Spoons of others: ${error.message}`); return [] })
    const files = site(await drawExamples(), community)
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
