// What a shipped plugin says in the comment at the top of its file, and what its code is, without the comments.
// The comment is Markdown: how to use the plugin, then `## Changes` with its versions, then what
// others can use of it. Links are those of a page in docs/plugins/.

"use strict"

const crypto = require("node:crypto")
const fs = require("node:fs")
const path = require("node:path")
const espree = require("espree")

const FOLDER = path.join(__dirname, "..", "..", "CommandLayer.spoon2", "plugins")
const CHANGES = "## Changes"
const OTHERS = "## For keys and plugins of your own"

/**
 * The comment at the top of a file as Markdown, in its parts.
 * @param {string} source
 * @returns {{ use: string, changes: { version: string, date: string, text: string }[], others: string }}
 */
function textOf(source) {
    const comment = /^\/\*\*\n([\s\S]*?)\n \*\/\n/.exec(source)?.[1] ?? ""
    const lines = comment.split("\n").map((line) => line.replace(/^ \* ?/, ""))
    /** @type {Record<string, string[]>} */
    const parts = { use: [], [CHANGES]: [], [OTHERS]: [] }
    let part = "use"
    let isCode = false
    for (const line of lines) {
        if (line.startsWith("```")) isCode = !isCode
        if (!isCode && line.startsWith("## ")) part = [CHANGES, OTHERS].includes(line) ? line : "use"
        if (line !== part) parts[part].push(line)
    }
    const changes = parts[CHANGES].filter((line) => line.trim()).map((line) => {
        const [, version, date, text] = /^- (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\): (.+)$/.exec(line) ?? []
        if (!version) throw new Error(`"${line}" under ${CHANGES} must have the form "- 0.2.0 (2027-01-31): What changed."`)
        return { version, date, text }
    })
    return { use: parts.use.join("\n").trim(), changes, others: parts[OTHERS].join("\n").trim() }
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
        else if (latest && latest.version !== version) mistakes.push(`plugins/${name}.js has the version ${version}, and the first line under "${CHANGES}" has ${latest.version}`)
        else if (old && old.code !== code && old.version === version) mistakes.push(`plugins/${name}.js has changed since ${version}: raise its version, and say what changed in the first line under "${CHANGES}"`)
        else if (old && old.version !== version && !latest) mistakes.push(`plugins/${name}.js has a new version: say what changed under "${CHANGES}"`)
        return [name, { version, changed: old?.version === version ? old.changed : latest?.date ?? today, code }]
    }))
    return { versions, mistakes }
}

module.exports = { textOf, sumOf, sourceOf, versionsOf }
