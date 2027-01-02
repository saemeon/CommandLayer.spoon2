// Makes the page What's new, docs/news.md, from the changelogs of the plugins and the releases on GitHub.
// Nobody writes it: a line under `## Changelog` of a plugin, or a release, is enough.

"use strict"

const path = require("node:path")
const { prose } = require("./lib/plugin-facts.js")

const REPOSITORY = "saemeon/CommandLayer.spoon2"
// How far back it goes: no new day begins once so many changes are shown, and none is older than so many days.
const CHANGES = 100
const DAYS = 90
// A change of the code alone is in the changelog of its plugin, and would only hide the others here.
const FOR_NOBODY = /^No change for you\b/
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const dayName = (date) => { const [year, month, day] = date.split("-").map(Number); return `${day} ${MONTHS[month - 1]} ${year}` }

// The links in the comment of a plugin are those of a page in docs/plugins/.
const fromHere = (text) => text.replace(/\]\((?![a-z]+:|#)([^)]+)\)/g, (_, target) => `](${path.posix.normalize(path.posix.join("plugins", target))})`)
/** The first paragraph of the text of a release, without its marks. */
const firstOf = (body) => prose(body.trim().split(/\r?\n\s*\r?\n/)[0].replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^#+ /, ""))

/**
 * @param {{ name: string, displayName: string, source: { changes: { version: string, date: string, text: string }[] } }[]} plugins
 * @param {{ version: string, date: string, url: string, body: string }[]} [releases]
 */
function news(plugins, releases = []) {
    const changes = plugins.flatMap((each) => each.source.changes.filter(({ text }) => !FOR_NOBODY.test(text)).map((change) => ({ ...change, each })))
    const days = [...new Set([...changes, ...releases].map(({ date }) => date))].sort().reverse()
    const oldest = days.length ? new Date(Date.parse(days[0]) - DAYS * 86_400_000).toISOString().slice(0, 10) : ""
    const shown = []
    let count = 0
    for (const date of days) {
        if (count >= CHANGES || date < oldest) break
        const own = changes.filter((change) => change.date === date)
        count += own.length
        // A plugin with several versions on a day has one entry.
        const entries = [...Map.groupBy(own, ({ each }) => each)].sort(([a], [b]) => a.displayName.localeCompare(b.displayName, "en"))
            .map(([each, all]) => `- **[${prose(each.displayName)}](plugins/${each.name}.md)**${all.length === 1 ? ` ${all[0].version}: ${fromHere(all[0].text)}` : `\n${all.map(({ version, text }) => `    - ${version}: ${fromHere(text)}`).join("\n")}`}`)
        const released = releases.filter((release) => release.date === date).map(({ version, url, body }) => `### Version ${version} of the launcher\n\n${firstOf(body)} [All of this release](${url})`)
        shown.push([`## ${dayName(date)}`, ...released, released.length && entries.length && "### Extensions", entries.join("\n")].filter(Boolean).join("\n\n"))
    }
    return `# What's new

The latest changes to the extensions and the releases of the launcher, the newest first. Each extension has all of its own under "Changelog" on [its page](plugins/README.md), and GitHub has [all releases](https://github.com/${REPOSITORY}/releases). [How to update](start/install.md#update-or-remove).

${shown.join("\n\n")}
`
}

/**
 * The newest changes to the plugins as a list, for the home page. Of one day, those that bring something new are first:
 * a version such as 1.3.0.
 * @param {Parameters<typeof news>[0]} plugins
 * @param {number} count
 */
function latest(plugins, count) {
    const isNew = ({ version }) => Number(version.endsWith(".0"))
    return plugins.flatMap((each) => each.source.changes.map((change) => ({ ...change, each })))
        .sort((a, b) => b.date.localeCompare(a.date) || isNew(b) - isNew(a) || a.each.displayName.localeCompare(b.each.displayName, "en")).slice(0, count)
        .map(({ date, text, each }) => `- **[${prose(each.displayName)}](plugins/${each.name}.md)**, ${dayName(date)}: ${fromHere(text)}`).join("\n")
}

/**
 * The releases on GitHub, the newest first.
 * @param {(url: string) => Promise<string>} get
 */
async function releasesOf(get) {
    return JSON.parse(await get(`https://api.github.com/repos/${REPOSITORY}/releases?per_page=10`)).filter(({ draft }) => !draft)
        .map(({ tag_name, published_at, html_url, body }) => ({ version: tag_name.replace(/^v/, ""), date: published_at.slice(0, 10), url: html_url, body: body ?? "" }))
}

module.exports = { news, latest, releasesOf, CHANGES, DAYS }
