// Matching: the vendored fzf port, synchronous. The order is a ranker's (`rankers` of a plugin);
// without one, the better match comes first.

"use strict"

// @ts-ignore The vendored file is not type-checked.
const { Fzf, extendedMatch } = require("../lib/fzf.umd.js")

const KEYWORDS_LENGTH = 160
const KEYWORDS_WEIGHT = 0.6
// A mistake in a shorter word would find too much.
const TYPO_LENGTH = 4

/**
 * One finder per list of rows and way of matching, since a list stays while you type.
 * @type {Map<string, WeakMap<any[], any>>}
 */
const finders = new Map()

// The letters that Unicode does not take apart into a letter and an accent.
const PLAIN = { ł: "l", Ł: "L", ø: "o", Ø: "O", đ: "d", Đ: "D", ı: "i", ß: "s" }

/**
 * The text without accents, and in lower case unless `keepCase`. Each letter keeps its place.
 * @param {string} text
 * @param {boolean} [keepCase]
 * @returns {string}
 */
function fold(text, keepCase = false) {
    if (!/[^ -~]/.test(text)) return keepCase ? text : text.toLowerCase()
    return text.split("").map((letter) => {
        const plain = PLAIN[letter] ?? letter.normalize("NFD")[0]
        return keepCase ? plain : plain.toLowerCase()[0]
    }).join("")
}

/**
 * The text a row is matched by: its label, then its keywords.
 * @param {{ label: string, keywords?: string[] }} row
 * @returns {string}
 */
function textOf(row) {
    const keywords = row.keywords?.length ? " " + row.keywords.join(" ").slice(0, KEYWORDS_LENGTH) : ""
    return row.label + keywords
}

const isLetter = (letter) => letter !== undefined && /[\p{L}\p{N}]/u.test(letter)
// Whether a word starts here; in `openFile` two do.
const startsWord = (label, at) => isLetter(label[at]) && (!isLetter(label[at - 1]) || (/\p{Lu}/u.test(label[at]) && /\p{Ll}/u.test(label[at - 1])))
const run = (start, length) => Array.from({ length }, (_, index) => start + index)

/**
 * Matches as VS Code's command palette does: the text as it is, or the starts of words in their order,
 * so that `gp` and `git pu` find "Git: Pull". Words in another order match less well.
 * @param {string} label
 * @param {string} text The label, folded
 * @param {string} query Folded as the label is
 * @returns {{ score: number, at: number[] } | null}
 */
function matchWords(label, text, query) {
    const together = text.indexOf(query)
    if (together === 0) return { score: query.length === text.length ? 1 : 0.9, at: run(0, query.length) }
    if (together > 0 && startsWord(label, together)) return { score: 0.8, at: run(together, query.length) }
    const letters = query.replace(/\s+/g, "")
    // From a letter of the query and a place in the text on; the longest part of a word first.
    const walk = (done, from) => {
        if (done === letters.length) return []
        for (let start = from; start < text.length; start++) {
            if (text[start] !== letters[done] || !startsWord(label, start)) continue
            let length = 1
            while (done + length < letters.length && text[start + length] === letters[done + length]) length++
            for (; length > 0; length--) {
                const rest = walk(done + length, start + length)
                if (rest) return [...run(start, length), ...rest]
            }
        }
        return null
    }
    const inOrder = walk(0, 0)
    if (inOrder) return { score: 0.7, at: inOrder }
    if (together > 0) return { score: 0.6, at: run(together, query.length) }
    const parts = query.split(/\s+/)
    if (parts.length === 1) return null
    const found = parts.map((part) => matchWords(label, text, part))
    return found.every(Boolean) ? { score: 0.5, at: [...new Set(found.flatMap((each) => each?.at ?? []))].sort((a, b) => a - b) } : null
}

/**
 * Whether a text starts with a word that has at most one letter wrong, missing, too many or
 * swapped with the next. The first letter has to be right.
 * @param {string} text
 * @param {string} word
 * @returns {boolean}
 */
function startsNearly(text, word) {
    let at = 0
    while (at < word.length && text[at] === word[at]) at++
    if (at === word.length) return true
    if (at === 0) return false
    const rest = (typed, from) => text.startsWith(word.slice(typed), from)
    return rest(at + 1, at + 1) || rest(at, at + 1) || rest(at + 1, at)
        || (word[at] === text[at + 1] && word[at + 1] === text[at] && rest(at + 2, at + 2))
}

/**
 * Finds rows for a text with a typing mistake: each word of it starts a word of the row, with
 * one mistake at most in a word of four letters or more. For when `find` finds nothing.
 * @param {any[]} rows
 * @param {string} query
 * @returns {{ row: any, score: number }[]} All with the score 1, in the order of the rows
 */
function guess(rows, query) {
    const words = fold(query.trim().normalize("NFC")).split(/\s+/)
    if (!words.some((word) => word.length >= TYPO_LENGTH)) return []
    return rows.filter((row) => {
        const all = textOf(row)
        const text = fold(all)
        const starts = run(0, all.length).filter((at) => startsWord(all, at)).map((at) => text.slice(at))
        return words.every((word) => starts.some((start) => word.length < TYPO_LENGTH ? start.startsWith(word) : startsNearly(start, word)))
    }).map((row) => ({ row, score: 1 }))
}

/**
 * Finds the rows a query matches, the best match first. Accents do not count.
 * @param {any[]} rows
 * @param {string} query
 * @param {Map<any, number[]>} [positions] Filled with the places of the matched letters in each found row's label
 * @param {"fuzzy" | "contiguous" | "words"} [type] Whether other letters may stand between the typed ones
 * @param {boolean} [smartCase] Whether a capital in the query finds only capitals
 * @returns {{ row: any, score: number }[]} `score` is 1 for the best match, and 0 for every row with an empty query
 */
function find(rows, query, positions = undefined, type = "fuzzy", smartCase = false) {
    const trimmed = query.trim().normalize("NFC")
    if (trimmed === "") return rows.map((row) => ({ row, score: 0 }))
    const keepCase = smartCase && /\p{Lu}/u.test(trimmed)
    const typed = fold(trimmed, keepCase)
    const name = `${type} ${keepCase}`
    let known = finders.get(name)
    if (!known) finders.set(name, known = new WeakMap())
    let finder = known.get(rows)
    if (type === "words") {
        if (!finder) known.set(rows, finder = rows.map((row) => ({ row, label: fold(row.label, keepCase), all: textOf(row), folded: fold(textOf(row), keepCase) })))
        const matched = finder.flatMap(({ row, label, all, folded }, index) => {
            const inLabel = matchWords(row.label, label, typed)
            if (inLabel && positions) positions.set(row, inLabel.at)
            const score = inLabel ? inLabel.score : matchWords(all, folded, typed) ? 0.4 : 0
            return score ? [{ row, index, score }] : []
        })
        return best(matched)
    }
    if (!finder) {
        finder = new Fzf(rows, { selector: textOf, match: extendedMatch, casing: keepCase ? "case-sensitive" : "case-insensitive", ...(type === "fuzzy" ? {} : { fuzzy: false }) })
        known.set(rows, finder)
    }
    const found = finder.find(typed)
    if (positions) {
        for (const entry of found) {
            const length = entry.item.label.length
            positions.set(entry.item, [...entry.positions].filter((at) => at < length).sort((a, b) => a - b))
        }
    }
    // The keywords are not on the screen, so a match there counts less, and its letters are not
    // scattered over them. A text with fzf's signs is left to fzf.
    const hasSigns = /(^|\s)['^!|]|\$(\s|$)/.test(typed)
    const inKeywords = ({ item, positions: at }) => Boolean(item.keywords?.length) && [...at].some((place) => place >= item.label.length)
    return best(found.flatMap((entry, index) => {
        if (!inKeywords(entry)) return [{ row: entry.item, index, score: entry.score }]
        const all = textOf(entry.item)
        return hasSigns || matchWords(all, fold(all, keepCase), typed) ? [{ row: entry.item, index, score: entry.score * KEYWORDS_WEIGHT }] : []
    }))
}

// The best match first and as 1, equal ones in their order.
function best(found) {
    const top = found.reduce((max, entry) => Math.max(max, entry.score), 0) || 1
    return found.sort((a, b) => b.score - a.score || a.index - b.index).map(({ row, score }) => ({ row, score: score / top }))
}

module.exports = { find, guess, textOf }
