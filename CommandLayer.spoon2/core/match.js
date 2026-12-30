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
 * Matches as VS Code's command palette does: the text as it is, or the starts of words in their order,
 * so that `gp` and `git pu` find "Git: Pull".
 * @param {string} label
 * @param {string} query In lower case
 * @returns {{ score: number, at: number[] } | null}
 */
function matchWords(label, query) {
    const text = label.toLowerCase()
    const isStart = (at) => /[\p{L}\p{N}]/u.test(label[at]) && (at === 0 || !/[\p{L}\p{N}]/u.test(label[at - 1]) || (/\p{Lu}/u.test(label[at]) && /\p{Ll}/u.test(label[at - 1])))
    const together = text.indexOf(query)
    if (together === 0) return { score: query.length === text.length ? 1 : 0.9, at: [...query].map((_, index) => index) }
    const letters = query.replace(/\s+/g, "")
    // From a letter of the query and a place in the text on; the longest part of a word first.
    const walk = (done, from) => {
        if (done === letters.length) return []
        for (let start = from; start < text.length; start++) {
            if (text[start] !== letters[done] || !isStart(start)) continue
            let length = 1
            while (done + length < letters.length && text[start + length] === letters[done + length]) length++
            for (; length > 0; length--) {
                const rest = walk(done + length, start + length)
                if (rest) return [...Array.from({ length }, (_, index) => start + index), ...rest]
            }
        }
        return null
    }
    if (together > 0 && isStart(together)) return { score: 0.8, at: [...query].map((_, index) => together + index) }
    const words = walk(0, 0)
    if (words) return { score: 0.7, at: words }
    return together > 0 ? { score: 0.6, at: [...query].map((_, index) => together + index) } : null
}

/**
 * Finds the rows a query matches, the best match first.
 * @param {any[]} rows
 * @param {string} query
 * @param {Map<any, number[]>} [positions] Filled with the places of the matched letters in each found row's label
 * @param {"fuzzy" | "contiguous" | "words"} [type] Whether other letters may stand between the typed ones
 * @returns {{ row: any, score: number }[]} `score` is 1 for the best match, and 0 for every row with an empty query
 */
function find(rows, query, positions = undefined, type = "fuzzy") {
    const trimmed = query.trim()
    if (trimmed === "") return rows.map((row) => ({ row, score: 0 }))
    if (type === "words") {
        const query = trimmed.toLowerCase()
        const matched = rows.flatMap((row, index) => {
            const inLabel = matchWords(row.label, query)
            if (inLabel && positions) positions.set(row, inLabel.at)
            const score = inLabel ? inLabel.score : matchWords(textOf(row), query) ? 0.5 : 0
            return score ? [{ row, index, score }] : []
        })
        return best(matched)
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
    return best(found.map((entry, index) => ({ row: entry.item, index, score: entry.score })))
}

// The best match first and as 1, equal ones in their order.
function best(found) {
    const top = found.reduce((max, entry) => Math.max(max, entry.score), 0) || 1
    return found.sort((a, b) => b.score - a.score || a.index - b.index).map(({ row, score }) => ({ row, score: score / top }))
}

module.exports = { find, textOf }
