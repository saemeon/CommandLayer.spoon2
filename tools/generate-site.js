#!/usr/bin/env node
// Builds the documentation website from the README, the pages in docs/ and the comments in init.js.
// Nothing is written for the site alone: change those files.
//
// Usage: node tools/generate-site.js [output directory, default _site]

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { Marked } = require("marked")
const hljs = require("highlight.js")
const { ROOT, readSpoon, findSpoons, repositorySlug } = require("./lib/discover")
const { analyseSource } = require("./lib/extract")
const { spoonPage, stylesheet } = require("./generate-docs")
const { pages, entries, CATEGORIES, INDEX } = require("./generate-pages")
const { shippedExamples, play, svgOf, writer } = require("./lib/examples")

const NAME = "Command Layer"
const PAGES = [
    { file: "README.md", to: "index.html", title: "Overview" },
    { file: "docs/how-it-works.md", to: "how-it-works.html", title: "How it works" },
    { file: "docs/using.md", to: "using.html", title: "Using the launcher" },
    { file: "docs/lists.md", to: "lists.html", title: "Lists and prefixes" },
    { file: INDEX, to: "plugins.html", title: "Plugins" },
    { file: "docs/configuration.md", to: "configuration.html", title: "Configuration" },
    { file: "docs/events.md", to: "events.html", title: "Using the launcher from outside" },
    { file: "docs/writing-plugins.md", to: "writing-plugins.html", title: "Writing a plugin" },
    { file: "docs/plugin-reference.md", to: "plugin-reference.html", title: "Plugin reference" },
    { file: "docs/reference.md", to: "reference.html", title: "Settings of the launcher" },
]
// The options of hs.spoons.use, from the comments in init.js. The name is the one the page always had.
const OPTIONS = { to: "CommandLayer.html", title: "Options in init.js" }

// An overview for a coding agent, in the form of https://llmstxt.org. The pages stay where they are, on
// GitHub, so their links to each other work.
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

/** @param {{ title: string, svg: string }[]} [drawn] The pictures of the examples in the text, in their order */
function html(file, text, repository, drawn = []) {
    let examples = 0
    const markdown = new Marked({
        renderer: {
            heading({ tokens, depth, text: title }) { return `<h${depth} id="${anchor(title)}">${this.parser.parseInline(tokens)}</h${depth}>\n` },
            link({ href, tokens }) { return `<a href="${escape(linkFrom(file, href, repository))}">${this.parser.parseInline(tokens)}</a>` },
            image({ href, text: alt }) { return `<img src="${escape(linkFrom(file, href, repository))}" alt="${escape(alt)}">` },
            code({ text: code, lang }) {
                if (lang === "mermaid") return `<pre class="mermaid">${escape(code)}</pre>\n`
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
.example { margin: 24px 0; }
.example img { border-radius: 0; filter: drop-shadow(0 8px 18px rgb(0 0 0 / .28)); }
.example figcaption { margin-top: 6px; font-size: .88em; opacity: .7; }
`

/** What is told of a plugin in a few words. */
const factsOf = (each) => [
    each.isSpoon ? "Spoon" : "", each.by, each.version ? `version ${each.version}` : "", each.changed ? `changed ${each.changed}` : "",
    each.commands.length ? `${each.commands.length} ${each.commands.length === 1 ? "command" : "commands"}` : "",
    each.isOff ? "off at first" : "", each.needs.length ? `needs ${each.needs.join(", ")}` : "",
].filter(Boolean)

// The overview of the plugins: a card for each, with a search and a button for each category. Without
// JavaScript every card is there.
function cards() {
    const names = Object.keys(CATEGORIES)
    const all = entries()
    const card = (each) => {
        const facts = factsOf(each)
        const words = [each.title, each.text, ...each.categories, ...each.commands, ...facts].join(" ").toLowerCase()
        return `<a class="card" href="${pageOf(each.file)}" data-categories="${escape([...each.categories, ...(each.isSpoon ? ["Spoons"] : [])].join("|"))}" data-words="${escape(words)}"><strong><i style="--hue: ${names.indexOf(each.categories[0]) * 30}" aria-hidden="true">${escape(each.title[0].toUpperCase())}</i>${escape(each.title)}</strong><span>${escape(each.text)}</span><small>${escape(facts.join(" · "))}</small></a>`
    }
    return `<h1>Plugins</h1>
<p>Everything in the launcher comes from a plugin. They all come with it, and you can switch each one on or off. A <a href="configuration.html#other-spoons">Spoon</a> is loaded by itself.</p>
<div class="find" hidden>
<input type="search" placeholder="Search plugins and their commands… (press /)" aria-label="Search plugins">
${["All", ...names, "Spoons"].map((name, index) => `<button type="button" id="${anchor(name)}" aria-pressed="${index === 0}">${escape(name)}</button>`).join("\n")}
</div>
<p class="none" hidden>No plugin matches. <a href="writing-plugins.html">Write one</a>.</p>
<div class="cards">
${all.map(card).join("\n")}
</div>
<script>
const find = document.querySelector(".find"), field = find.querySelector("input"), buttons = [...find.querySelectorAll("button")], all = [...document.querySelectorAll(".card")]
// A link to a category opens it, and its name is the one of the heading in the repository.
let chosen = buttons[0]
function show() {
    const words = field.value.toLowerCase().split(/\\s+/).filter(Boolean)
    for (const card of all) card.hidden = !((chosen === buttons[0] || card.dataset.categories.split("|").includes(chosen.textContent)) && words.every((word) => card.dataset.words.includes(word)))
    for (const button of buttons) button.setAttribute("aria-pressed", String(button === chosen))
    document.querySelector(".none").hidden = all.some((card) => !card.hidden)
}
function open() { chosen = buttons.find((button) => button.id === location.hash.slice(1)) ?? buttons[0]; show() }
for (const button of buttons) button.addEventListener("click", () => { chosen = button; history.replaceState(null, "", button === buttons[0] ? location.pathname : "#" + button.id); show() })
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

function agentText(slug) {
    const words = (file) => Math.round(fs.readFileSync(path.join(ROOT, file), "utf8").split(/\s+/).length / 100) * 100
    const line = ([file, about]) => `- [${file}](https://raw.githubusercontent.com/${slug}/main/${file}): ${about} (${words(file)} words)`
    const parts = Object.entries(AGENT.parts).map(([title, pages]) => `## ${title}\n\n${Object.entries(pages).map(line).join("\n")}\n`)
    return `# ${NAME}\n\n> A keyboard launcher for macOS, built on Hammerspoon 2. A plugin is a JavaScript file that lists rows and commands.\n\nRead only the page that you need.\n\n${parts.join("\n")}`
}

/**
 * The files of the site.
 * @param {Record<string, { title: string, svg: string }[]>} [drawn] From `drawExamples`
 * @returns {Record<string, string>} Each page's text by its name
 */
function site(drawn = {}) {
    const slug = repositorySlug() ?? "saemeon/CommandLayer.spoon2"
    const repository = `https://github.com/${slug}`
    /** @type {Record<string, string>} */
    const files = { ".nojekyll": "", "style.css": `${stylesheet()}\nmain img { max-width: 100%; height: auto; border-radius: 8px; }\n${CARD_STYLE}` }
    for (const { file, to, title } of PAGES) {
        if (file === INDEX) { files[to] = layout({ title, current: to, repository, body: cards() }); continue }
        const text = fs.readFileSync(path.join(ROOT, file), "utf8")
        files[to] = layout({ title, current: to, repository, body: html(file, file === "README.md" ? overview(text) : text, repository) })
    }
    for (const [file, text] of Object.entries(pages())) {
        const to = /** @type {string} */ (pageOf(file))
        if (file === INDEX) continue
        const mine = file.startsWith("docs/plugins/") ? drawn[path.basename(file, ".md")] ?? [] : []
        mine.forEach(({ svg }, index) => { files[pictureOf(path.basename(file, ".md"), index)] = svg })
        files[to] = layout({
            title: /^# (.+)$/m.exec(text)?.[1] ?? "", current: "plugins.html", repository,
            body: html(file, text, repository, mine),
        })
    }
    files[AGENT.to] = agentText(slug)
    const spoons = findSpoons().map(readSpoon)
    const spoon = spoons[0]
    const page = spoonPage({ spoon, analysis: analyseSource(spoon.source), spoons, repoName: NAME, slug })
    files[OPTIONS.to] = layout({ title: OPTIONS.title, current: OPTIONS.to, repository, body: /<main>\n([\s\S]*)\n<\/main>/.exec(page)?.[1] ?? "" })
    return files
}

module.exports = { site, drawExamples }

async function write() {
    const files = site(await drawExamples())
    const out = path.resolve(process.argv[2] ?? path.join(ROOT, "_site"))
    fs.rmSync(out, { recursive: true, force: true })
    fs.cpSync(path.join(ROOT, "assets"), path.join(out, "assets"), { recursive: true })
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(out, name), text)
    console.log(`Wrote the site to ${path.relative(process.cwd(), out) || "."}`)
}

if (require.main === module) write()
