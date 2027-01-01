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

const NAME = "Command Layer"
const PAGES = [
    { file: "README.md", to: "index.html", title: "Overview" },
    { file: "docs/how-it-works.md", to: "how-it-works.html", title: "How it works" },
    { file: "docs/using.md", to: "using.html", title: "Using the launcher" },
    { file: "docs/configuration.md", to: "configuration.html", title: "Configuration" },
    { file: "docs/events.md", to: "events.html", title: "Using the launcher from outside" },
    { file: "docs/plugins.md", to: "plugins.html", title: "Writing a plugin" },
    { file: "docs/reference.md", to: "reference.html", title: "Reference" },
]
// The options of hs.spoons.use, from the comments in init.js. The name is the one the page always had.
const OPTIONS = { to: "CommandLayer.html", title: "Options in init.js" }

// An overview for a coding agent, in the form of https://llmstxt.org. The pages stay where they are, on
// GitHub, so their links to each other work.
const AGENT = {
    to: "llms.txt",
    parts: {
        "To write a plugin": {
            "docs/plugins.md": "start here: an example, then lists, commands, settings, forms, previews and themes",
            "docs/how-it-works.md": "the model: the parts, the way of a command, `when` and `requires`",
            "devdocs/design.md": "the full contract: every field of a plugin and every member of `cl`. Search it for the one you need",
        },
        "To configure it": {
            "docs/configuration.md": "the settings and key files, with examples",
            "docs/reference.md": "every plugin with what it needs and its settings, and every list and prefix",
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

/** Where a link of a Markdown file leads on the site: a page of the site, a picture, or the repository on GitHub. */
function linkFrom(file, target, repository) {
    if (/^([a-z]+:|#)/i.test(target)) return target
    const [place, hash] = target.split("#")
    const at = path.posix.normalize(path.posix.join(path.posix.dirname(file), place))
    if (at.startsWith("assets/")) return at
    const page = PAGES.find((each) => each.file === at)
    return `${page ? page.to : `${repository}/blob/main/${at}`}${hash ? `#${hash}` : ""}`
}

function html(file, text, repository) {
    const markdown = new Marked({
        renderer: {
            heading({ tokens, depth, text: title }) { return `<h${depth} id="${anchor(title)}">${this.parser.parseInline(tokens)}</h${depth}>\n` },
            link({ href, tokens }) { return `<a href="${escape(linkFrom(file, href, repository))}">${this.parser.parseInline(tokens)}</a>` },
            image({ href, text: alt }) { return `<img src="${escape(linkFrom(file, href, repository))}" alt="${escape(alt)}">` },
            code({ text: code, lang }) {
                if (lang === "mermaid") return `<pre class="mermaid">${escape(code)}</pre>\n`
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
 * @returns {Record<string, string>} Each page's text by its name
 */
function site() {
    const slug = repositorySlug() ?? "saemeon/CommandLayer.spoon2"
    const repository = `https://github.com/${slug}`
    /** @type {Record<string, string>} */
    const files = { ".nojekyll": "", "style.css": `${stylesheet()}\nmain img { max-width: 100%; height: auto; border-radius: 8px; }\n` }
    for (const { file, to, title } of PAGES) {
        const text = fs.readFileSync(path.join(ROOT, file), "utf8")
        files[to] = layout({ title, current: to, repository, body: html(file, file === "README.md" ? overview(text) : text, repository) })
    }
    files[AGENT.to] = agentText(slug)
    const spoons = findSpoons().map(readSpoon)
    const spoon = spoons[0]
    const page = spoonPage({ spoon, analysis: analyseSource(spoon.source), spoons, repoName: NAME, slug })
    files[OPTIONS.to] = layout({ title: OPTIONS.title, current: OPTIONS.to, repository, body: /<main>\n([\s\S]*)\n<\/main>/.exec(page)?.[1] ?? "" })
    return files
}

module.exports = { site }

if (require.main === module) {
    const out = path.resolve(process.argv[2] ?? path.join(ROOT, "_site"))
    fs.rmSync(out, { recursive: true, force: true })
    fs.cpSync(path.join(ROOT, "assets"), path.join(out, "assets"), { recursive: true })
    for (const [name, text] of Object.entries(site())) fs.writeFileSync(path.join(out, name), text)
    console.log(`Wrote the site to ${path.relative(process.cwd(), out) || "."}`)
}
