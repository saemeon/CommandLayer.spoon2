// Matching: the vendored fzf port, synchronous. The order is a ranker's (`rankers` of a plugin);
// without one, the better match comes first.

"use strict"

// @ts-ignore The vendored file is not type-checked.
const { Fzf, extendedMatch } = require("../lib/fzf.umd.js")

const KEYWORDS_LENGTH = 160

/** One finder per list of rows, since a list stays while you type: for letters with gaps between them, and for letters together. */
const finders = { fuzzy: new WeakMap(), contiguous: new WeakMap() }

/**
 * The text a row is matched by: its label, then its keywords.
 * @param {{ label: string, keywords?: string[] }} row
 * @returns {string}
 */
function textOf(row) {
    const keywords = row.keywords?.length ? " " + row.keywords.join(" ").slice(0, KEYWORDS_LENGTH) : ""
    return row.label + keywords
}

/**
 * Finds the rows a query matches, the best match first.
 * @param {any[]} rows
 * @param {string} query
 * @param {Map<any, number[]>} [positions] Filled with the places of the matched letters in each found row's label
 * @param {"fuzzy" | "contiguous"} [type] Whether other letters may stand between the typed ones
 * @returns {{ row: any, score: number }[]} `score` is 1 for the best match, and 0 for every row with an empty query
 */
function find(rows, query, positions = undefined, type = "fuzzy") {
    const trimmed = query.trim()
    if (trimmed === "") return rows.map((row) => ({ row, score: 0 }))
    let finder = finders[type].get(rows)
    if (!finder) {
        finder = new Fzf(rows, { selector: textOf, match: extendedMatch, casing: "smart-case", ...(type === "fuzzy" ? {} : { fuzzy: false }) })
        finders[type].set(rows, finder)
    }
    const found = finder.find(trimmed)
    if (positions) {
        for (const entry of found) {
            const length = entry.item.label.length
            positions.set(entry.item, [...entry.positions].filter((at) => at < length).sort((a, b) => a - b))
        }
    }
    const top = found.reduce((max, entry) => Math.max(max, entry.score), 1)
    const scored = found.map((entry, index) => ({ row: entry.item, index, score: entry.score / top }))
    scored.sort((a, b) => b.score - a.score || a.index - b.index)
    return scored.map(({ row, score }) => ({ row, score }))
}

module.exports = { find, textOf }
