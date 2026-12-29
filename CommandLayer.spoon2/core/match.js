// Matching and ranking. Matching is the vendored fzf port, synchronous; ranking is the
// match score with frecency. Neither is a plug point.

"use strict"

// @ts-ignore The vendored file is not type-checked.
const { Fzf, extendedMatch } = require("../lib/fzf.umd.js")

// How much a row's picks count beside its match: a weight of 0.3 lets a row picked often
// climb over a slightly better match, and never over a much better one.
const FRECENCY_WEIGHT = 0.3
// A row picked for this very text before goes above a match that is about as good.
const LEARNED_WEIGHT = 1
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
 * Keeps the rows a query matches, best first.
 * @param {any[]} rows
 * @param {string} query
 * @param {(row: any) => number} [frecency] A row's frecency score, 0 for a row never picked
 * @param {(row: any) => number} [learned] The frecency of picking the row for this text, 0 for never
 * @param {Map<any, number[]>} [positions] Filled with the places of the matched letters in each kept row's label
 * @param {"fuzzy" | "contiguous"} [type] Whether other letters may stand between the typed ones
 * @returns {any[]} The rows kept; with an empty query, every row, picked ones first
 */
function rank(rows, query, frecency = () => 0, learned = () => 0, positions = undefined, type = "fuzzy") {
    const weight = (row) => { const f = frecency(row); return f / (f + 8) }
    // One pick today is most of the weight, and one of last month a fifth of it.
    const share = (score) => score / (score + 1)
    const trimmed = query.trim()
    if (trimmed === "") {
        const scored = rows.map((row, index) => ({ row, index, score: weight(row) }))
        scored.sort((a, b) => b.score - a.score || a.index - b.index)
        return scored.map((entry) => entry.row)
    }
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
    const scored = found.map((entry, index) => ({
        row: entry.item,
        index,
        score: entry.score / top + FRECENCY_WEIGHT * weight(entry.item) + LEARNED_WEIGHT * share(learned(entry.item)),
    }))
    scored.sort((a, b) => b.score - a.score || a.index - b.index)
    return scored.map((entry) => entry.row)
}

module.exports = { rank, textOf }
