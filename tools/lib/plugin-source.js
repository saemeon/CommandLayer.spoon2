// What a shipped plugin says in the comment at the top of its file, and what its code is, without the comments.
// Links in the comment are those of a page in docs/plugins/.

"use strict"

const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")
const espree = require("espree")
const { SUPPORTED, sectionsOf, supported, isSupported } = require("../../CommandLayer.spoon2/lib/plugintext.js")

const FOLDER = path.join(__dirname, "..", "..", "CommandLayer.spoon2", "plugins")
const CHANGELOG = `## ${SUPPORTED.changelog}`

/**
 * The comment at the top of a file as Markdown: the supported sections, and the others in their order as `use`.
 * @param {string} source
 * @returns {{ use: string, setup: string, changes: { version: string, date: string, text: string }[], others: string }}
 */
function textOf(source) {
    const sections = sectionsOf(source)
    const changes = supported(sections, "changelog").split("\n").filter((line) => line.trim()).map((line) => {
        const [, version, date, text] = /^- (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\): (.+)$/.exec(line) ?? []
        if (!version) throw new Error(`"${line}" under ${CHANGELOG} must have the form "- 0.2.0 (2027-01-31): What changed."`)
        return { version, date, text }
    })
    const use = sections.filter((each) => !isSupported(each)).map(({ title, text }) => [title && `## ${title}`, text].filter(Boolean).join("\n\n")).join("\n\n")
    return { use, setup: supported(sections, "setup"), changes, others: supported(sections, "others") }
}

/** A short sum of the code, which a change to a comment or to the spaces leaves as it is. */
function sumOf(source) {
    const tokens = espree.tokenize(source, { ecmaVersion: "latest" })
    return crypto.createHash("sha256").update(tokens.map(({ value }) => value).join("\n")).digest("hex").slice(0, 12)
}

/** @param {string} name */
function sourceOf(name) {
    const source = fs.readFileSync(path.join(FOLDER, `${name}.js`), "utf8")
    try { return { ...textOf(source), code: sumOf(source) } } catch (error) { throw new Error(`plugins/${name}.js: ${error.message}`, { cause: error }) }
}

/**
 * The versions of the plugins as they are now, and what is wrong with them. Code that is not that of the
 * last commit needs a version that is not that of the last commit, with a line that says what changed.
 * @param {{ name: string, version: string, code: string, changes: { version: string, date: string }[] }[]} plugins
 * @param {Record<string, { version: string, changed: string, code: string }>} before Of the last commit
 * @param {string} today
 * @returns {{ versions: Record<string, { version: string, changed: string, code: string }>, mistakes: string[] }}
 */
function versionsOf(plugins, before, today) {
    const mistakes = []
    const versions = Object.fromEntries(plugins.map(({ name, version, code, changes }) => {
        const [latest] = changes
        const old = before[name]
        if (!version) mistakes.push(`plugins/${name}.js has no version`)
        else if (latest && latest.version !== version) mistakes.push(`plugins/${name}.js has the version ${version}, and the first line under "${CHANGELOG}" has ${latest.version}`)
        else if (old && old.code !== code && old.version === version) mistakes.push(`plugins/${name}.js has changed since ${version}: raise its version, and say what changed in the first line under "${CHANGELOG}"`)
        else if (old && old.version !== version && !latest) mistakes.push(`plugins/${name}.js has a new version: say what changed under "${CHANGELOG}"`)
        return [name, { version, changed: old?.version === version ? old.changed : latest?.date ?? today, code }]
    }))
    return { versions, mistakes }
}

module.exports = { textOf, sumOf, sourceOf, versionsOf }
