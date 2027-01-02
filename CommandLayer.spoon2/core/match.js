// Matching: the vendored fzf port, synchronous. The order is a ranker's (`rankers` of a plugin);
// without one, the better match comes first.

"use strict"

// @ts-ignore The vendored file is not type-checked.
const { Fzf, extendedMatch } = require("../lib/fzf.umd.js")

const KEYWORDS_LENGTH = 400
// How much more a match counts that is the whole label, so that the name of a list opens it.
const WHOLE_WEIGHT = 1.1
const KEYWORDS_WEIGHT = 0.6
// One typing mistake for so many letters: more in a short word would find too much.
const LETTERS_PER_TYPO = 4
// A strict fuzzy match may have one gap into the inside of a word for so many letters.
const LETTERS_PER_GAP = 3
// The score of a text in the middle of a word.
const INSIDE = 0.6
const SHORT_LENGTH = 4

// Signs that a keyboard has in a plain form only: Apple writes Don’t Allow and Wi‑Fi with these.
const SIGNS = { "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2010": "-", "\u2011": "-", "\u2013": "-", "\u2014": "-", "\u00a0": " " }
const withPlainSigns = (text) => text.replace(/[\u2018\u2019\u201c\u201d\u2010\u2011\u2013\u2014\u00a0]/g, (sign) => SIGNS[sign])
// The letters that Unicode does not take apart into a letter and an accent.
const PLAIN = { ...SIGNS, ł: "l", Ł: "L", ø: "o", Ø: "O", đ: "d", Đ: "D", ı: "i", ß: "s" }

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
    // A place that led nowhere leads nowhere the next time too; without this a long text takes seconds.
    const dead = new Set()
    const walk = (done, from) => {
        if (done === letters.length) return []
        const place = done * (text.length + 1) + from
        if (dead.has(place)) return null
        for (let start = from; start < text.length; start++) {
            if (text[start] !== letters[done] || !startsWord(label, start)) continue
            let length = 1
            while (done + length < letters.length && text[start + length] === letters[done + length]) length++
            for (; length > 0; length--) {
                const rest = walk(done + length, start + length)
                if (rest) return [...run(start, length), ...rest]
            }
        }
        dead.add(place)
        return null
    }
    const inOrder = walk(0, 0)
    if (inOrder) return { score: 0.7, at: inOrder }
    if (together > 0) return { score: INSIDE, at: run(together, query.length) }
    const parts = query.split(/\s+/)
    if (parts.length === 1) return null
    const found = parts.map((part) => matchWords(label, text, part))
    return found.every(Boolean) ? { score: 0.5, at: [...new Set(found.flatMap((each) => each?.at ?? []))].sort((a, b) => a - b) } : null
}

/**
 * Whether a text starts with a word but for a few mistakes: a letter wrong, missing, too many or
 * swapped with the next.
 * @param {string} text
 * @param {string} word
 * @param {number} mistakes At most so many
 * @returns {boolean}
 */
function startsNearly(text, word, mistakes) {
    let at = 0
    while (at < word.length && text[at] === word[at]) at++
    if (at === word.length) return true
    if (mistakes === 0) return false
    const rest = (typed, from) => startsNearly(text.slice(from), word.slice(typed), mistakes - 1)
    return rest(at + 1, at + 1) || rest(at, at + 1) || rest(at + 1, at)
        || (word[at] === text[at + 1] && word[at + 1] === text[at] && rest(at + 2, at + 2))
}

/**
 * The fewest bits of a word that start inside a word of the text, however its letters are found.
 * @param {string} label
 * @param {string} text The label, folded
 * @param {string} word
 * @returns {number}
 */
function gapsOf(label, text, word) {
    let before = null
    for (const letter of word) {
        const now = []
        let least = before ? Infinity : 0
        for (let at = 0; at < text.length; at++) {
            const jump = least + (startsWord(label, at) ? 0 : 1)
            now[at] = text[at] === letter ? Math.min(jump, before?.[at - 1] ?? Infinity) : Infinity
            if (before) least = Math.min(least, before[at])
        }
        before = now
    }
    return Math.min(...before ?? [0])
}

/**
 * Reads the groups of words that mean the same.
 * @param {string[]} groups Each `restart, reboot`
 * @returns {(label: string) => string[]} The words that stand for one in a label
 */
function synonymsOf(groups) {
    /** @type {Map<string, Set<string>>} */
    const others = new Map()
    // "&" and "+" are words too, as people type "and" and "plus" for them.
    const wordsOf = (text) => fold(text).match(/[\p{L}\p{N}]+|[&+]/gu) ?? []
    const all = groups.map((group) => group.split(",").map((word) => wordsOf(word).join(" ")).filter(Boolean))
    for (const words of all) for (const word of words) {
        const known = others.get(word) ?? new Set()
        for (const other of words) if (other !== word) known.add(other)
        others.set(word, known)
    }
    const phrases = [...others.keys()].filter((word) => word.includes(" "))
    return (label) => {
        const words = wordsOf(label)
        const line = ` ${words.join(" ")} `
        const found = [...words, ...words.map((word) => word.replace(/s$/, "")), ...phrases.filter((phrase) => line.includes(` ${phrase} `))]
        return [...new Set(found.flatMap((word) => [...others.get(word) ?? []]))].filter((word) => !line.includes(` ${word} `))
    }
}

/**
 * Makes what finds rows, as the settings say.
 * @param {object} [options]
 * @param {"fuzzy" | "contiguous" | "words"} [options.type] Whether other letters may stand between the typed ones
 * @param {boolean} [options.smartCase] Whether a capital in the query finds only capitals
 * @param {"low" | "medium"} [options.strictness] Whether a fuzzy match needs most of its letters together or at the start of words
 * @param {string[]} [options.synonyms] Groups of words that mean the same
 * @param {number} [options.typos] The most mistakes in one word that `guess` allows
 */
function create({ type = "fuzzy", smartCase = false, strictness = "low", synonyms = [], typos = 1 } = {}) {
    const synonymsIn = synonymsOf(synonyms)
    /** @type {WeakMap<object, string>} */
    const texts = new WeakMap()
    // One finder per list of rows, since a list stays while you type; for no capitals and for capitals.
    const finders = { false: new WeakMap(), true: new WeakMap() }

    // The text a row is matched by: its label, its keywords, and the words that mean the same.
    function textOf(row) {
        let text = texts.get(row)
        if (text === undefined) {
            const keywords = row.keywords?.length ? " " + row.keywords.join(" ").slice(0, KEYWORDS_LENGTH) : ""
            text = withPlainSigns([row.label + keywords, ...synonymsIn(row.label)].join(" "))
            texts.set(row, text)
        }
        return text
    }

    // In the keywords, a short text counts only at the start of a word: `end` is not in "agenda".
    const isInKeywords = (all, folded, typed) => { const found = matchWords(all, folded, typed); return Boolean(found) && (typed.length >= SHORT_LENGTH || !/^\w/.test(typed) || found?.score !== INSIDE) }

    const mistakesIn = (word) => Math.min(typos, Math.floor(word.length / LETTERS_PER_TYPO))

    // Too many bits of a typed word are inside words: `dspl` in "Command: Show Problems".
    // The places fzf chose are not always the best, but good enough in most rows.
    const isScattered = (label, text, typed, places) => places.filter((place, index) => place !== places[index - 1] + 1 && !startsWord(label, place)).length > 1 && typed.split(/\s+/).some((word) => gapsOf(label, text, word) > Math.max(1, Math.floor(word.length / LETTERS_PER_GAP)))

    /**
     * Finds rows for a text with typing mistakes: each word of it starts a word of the row, with
     * one mistake for every four letters, up to `typos`. The first letter has to be right. For
     * when `find` finds nothing.
     * @param {any[]} rows
     * @param {string} query
     * @returns {{ row: any, score: number }[]} All with the score 1, in the order of the rows
     */
    function guess(rows, query) {
        const words = fold(query.trim().normalize("NFC")).split(/\s+/)
        if (!words.some(mistakesIn)) return []
        return rows.filter((row) => {
            const all = textOf(row)
            const text = fold(all)
            const starts = run(0, all.length).filter((at) => startsWord(all, at)).map((at) => text.slice(at, at + 40))
            return words.every((word) => starts.some((start) => start[0] === word[0] && startsNearly(start, word, mistakesIn(word))))
        }).map((row) => ({ row, score: 1 }))
    }

    /**
     * Finds the rows a query matches, the best match first. Accents do not count.
     * @param {any[]} rows
     * @param {string} query
     * @param {Map<any, number[]>} [positions] Filled with the places of the matched letters in each found row's label
     * @returns {{ row: any, score: number }[]} `score` is 1 for the best match, and 0 for every row with an empty query
     */
    function find(rows, query, positions = undefined) {
        const trimmed = query.trim().normalize("NFC")
        if (trimmed === "") return rows.map((row) => ({ row, score: 0 }))
        const keepCase = smartCase && /\p{Lu}/u.test(trimmed)
        const typed = fold(trimmed, keepCase)
        const known = finders[`${keepCase}`]
        let finder = known.get(rows)
        if (type === "words") {
            if (!finder) known.set(rows, finder = rows.map((row) => ({ row, label: fold(row.label, keepCase), all: textOf(row), folded: fold(textOf(row), keepCase) })))
            const matched = finder.flatMap(({ row, label, all, folded }, index) => {
                const inLabel = matchWords(row.label, label, typed)
                if (inLabel && positions) positions.set(row, inLabel.at)
                const score = inLabel ? inLabel.score : isInKeywords(all, folded, typed) ? 0.4 : 0
                return score ? [{ row, index, score: label === typed ? score * WHOLE_WEIGHT : score }] : []
            })
            return best(matched)
        }
        if (!finder) {
            finder = new Fzf(rows, { selector: textOf, match: extendedMatch, casing: keepCase ? "case-sensitive" : "case-insensitive", ...(type === "fuzzy" ? {} : { fuzzy: false }) })
            known.set(rows, finder)
        }
        // A text with fzf's signs is left to fzf.
        const hasSigns = /(^|\s)['^!|]|\$(\s|$)/.test(typed)
        return best(finder.find(typed).flatMap((entry, index) => {
            const row = entry.item
            const places = [...entry.positions].sort((a, b) => a - b)
            const inLabel = places.filter((at) => at < row.label.length)
            // The keywords are not on the screen, so a match there counts less, and its letters are
            // not scattered over them.
            const isHidden = inLabel.length < places.length
            if (isHidden && !hasSigns && !isInKeywords(textOf(row), fold(textOf(row), keepCase), typed)) return []
            if (!isHidden && !hasSigns && type === "fuzzy" && strictness !== "low" && isScattered(row.label, fold(row.label, keepCase), typed, places)) return []
            positions?.set(row, inLabel)
            return [{ row, index, score: entry.score * (isHidden ? KEYWORDS_WEIGHT : fold(row.label, keepCase) === typed ? WHOLE_WEIGHT : 1) }]
        }))
    }

    return { find, guess }
}

// The best match first and as 1, equal ones in their order.
function best(found) {
    const top = found.reduce((max, entry) => Math.max(max, entry.score), 0) || 1
    return found.sort((a, b) => b.score - a.score || a.index - b.index).map(({ row, score }) => ({ row, score: score / top }))
}

module.exports = { create }
