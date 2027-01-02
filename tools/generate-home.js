// Makes the home page of the website. Its chapters are those of the README, each up to its first heading of the third
// level, and between them stands what the code and other pages have: extensions, recipes, other tools and news.

"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { TOOLS } = require("../CommandLayer.spoon2/lib/liketools.js")

const ROOT = path.join(__dirname, "..")
const RECIPES = "docs/use/recipes.md"
const COMING = "docs/start/coming-from.md"
const MOST_RECIPES = 6

const anchor = (text) => text.trim().toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-")
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;")
const headings = (file) => [...fs.readFileSync(path.join(ROOT, file), "utf8").matchAll(/^## (.+)$/gm)].map(([, title]) => title)

/**
 * The page as Markdown with some HTML, named as if it was the README.
 * @param {string} readme
 * @param {{ cards: { title: string, text: string, href: string, picture?: string }[], news: string, links: [string, string][] }} made `news` is a list as in `docs/`
 */
function home(readme, { cards, news, links }) {
    const [start, ...chapters] = readme.split(/^(?=## )/m)
    const chapter = (title) => {
        const found = chapters.find((each) => each.startsWith(`## ${title}\n`))
        if (!found) throw new Error(`the README has no chapter "${title}", which the home page shows`)
        return found.split(/^### /m)[0].trim()
    }
    const [title, what, picture] = start.split("\n\n")
    const does = chapter("What it does").split("\n\n")
    const card = ({ title: name, text, href, picture: drawn }) => `<a class="shot" href="${escape(href)}"><strong>${escape(name)}</strong><span>${escape(text)}</span>${drawn ? `<img src="${escape(drawn)}" alt="" loading="lazy">` : ""}</a>`
    return [
        title, what,
        `<p class="buttons"><a href="#quick-start">Install</a><a href="extensions.html${cards.some(({ picture: drawn }) => drawn) ? "#pictures" : ""}">See what it can do</a></p>`,
        // The button is shown by `site.js`, which also starts the launcher in the place of the picture.
        `<p id="try" hidden><button type="button">Try it here</button> A demo: the real launcher in this page, with made-up apps and files. It changes nothing on your Mac. Type <code>saf</code> or <code>12*7</code>, and press <code>cmd+k</code> on a row.</p>\n\n<div id="demo">\n\n${picture}\n\n</div>`,
        does.slice(0, 2).join("\n\n"),
        `<div class="shots">\n${cards.map(card).join("\n")}\n</div>`,
        "[All extensions](https://saemeon.github.io/CommandLayer.spoon2/extensions.html)",
        "## What do you want to do?",
        headings(RECIPES).slice(0, MOST_RECIPES).map((name) => `- [${name}](${RECIPES}#${anchor(name)})`).join("\n"),
        `[All recipes](${RECIPES})`,
        chapter("Quick start"), chapter("Make it yours"), chapter("How it works"),
        "## Coming from another tool",
        headings(COMING).filter((name) => name in TOOLS).map((name) => `- [${name}](${COMING}#${anchor(name)})`).join("\n"),
        "## What's new",
        news.replaceAll("](plugins/", "](docs/plugins/").replace(/\]\((?!docs\/|[a-z]+:|#)/g, "](docs/"),
        "[All changes](https://saemeon.github.io/CommandLayer.spoon2/news.html)",
        chapter("About"),
        links.map(([label, target]) => `[${label}](${target})`).join(" · "),
    ].join("\n\n")
}

module.exports = { home }
