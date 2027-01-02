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
// Where fzf reads a sign as more than a letter.
const OPERATORS = /(^|\s)['^!|]|\$(\s|$)/

// Signs that a keyboard has in a plain form only: Apple writes Don’t Allow and Wi‑Fi with these.
const SIGNS = { "\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2010": "-", "\u2011": "-", "\u2013": "-", "\u2014": "-", "\u00a0": " " }
// The letters that Unicode does not take apart into a letter and an accent.
const PLAIN = { ...SIGNS, ł: "l", Ł: "L", ø: "o", Ø: "O", đ: "d", Đ: "D", ı: "i", ß: "ss", ẞ: "SS", æ: "ae", Æ: "Ae", œ: "oe", Œ: "Oe" }
// A letter with its accents, or a Korean syllable in its parts, as some file names have them.
const LETTERS = /[\u1100-\u115f][\u1160-\u11a7][\u11a8-\u11ff]?|[^]\p{M}*/gu
// In other scripts a mark makes another letter, as in Japanese.
const HAS_ACCENTS = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u

/**
 * The text as it is matched: without accents, with plain signs, and with ß, æ and œ as two letters.
 * @param {string} text
 * @returns {{ text: string, places: number[] | null }} `places` has the place of each letter in the given text, and is null where none moved
 */
function plainOf(text) {
    if (!/[^ -~]/.test(text)) return { text, places: null }
    let plain = ""
    let start = 0
    const places = []
    for (const given of text.match(LETTERS) ?? []) {
        const whole = given.normalize("NFC")
        // й is a letter of its own, not an и with an accent.
        const letter = HAS_ACCENTS.test(whole) && whole.toLowerCase() !== "й" ? String.fromCodePoint(whole.normalize("NFD").codePointAt(0) ?? 0) : whole
        const written = PLAIN[letter] ?? letter
        for (let index = 0; index < written.length; index++) places.push(start + Math.min(index, given.length - 1))
        plain += written
        start += given.length
    }
    return { text: plain, places }
}

/**
 * The text as it is matched, in lower case unless `keepCase`.
 * @param {string} text
 * @param {boolean} [keepCase]
 * @returns {string}
 */
function fold(text, keepCase = false) {
    const plain = plainOf(text).text
    return keepCase ? plain : plain.toLowerCase()
}

// fzf's signs as letters that no text has, for when they are meant as they are typed.
const withoutOperators = (text) => text.replace(/['^!|$]/g, (sign) => String.fromCharCode(0xe000 + sign.charCodeAt(0)))

const isLetter = (letter) => letter !== undefined && /[\p{L}\p{N}]/u.test(letter)
// Whether a word starts here; in `openFile` two do.
const startsWord = (label, at) => isLetter(label[at]) && (!isLetter(label[at - 1]) || (/\p{Lu}/u.test(label[at]) && /\p{Ll}/u.test(label[at - 1])))
const run = (start, length) => Array.from({ length }, (_, index) => start + index)

/**
 * Matches as VS Code's command palette does: the text as it is, or the starts of words in their order,
 * so that `gp` and `git pu` find "Git: Pull". Words in another order match less well.
 * @param {string} label As it is matched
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
    /** @type {WeakMap<object, { label: string, places: number[] | null, all: string }>} */
    const texts = new WeakMap()
    // One finder per list of rows, since a list stays while you type; for no capitals and for capitals.
    const finders = { false: new WeakMap(), true: new WeakMap() }
    // The same with fzf's signs as plain letters.
    const plainFinders = { false: new WeakMap(), true: new WeakMap() }

    // What a row is matched by: its label, and `all`, with its keywords and the words that mean the same.
    function textsOf(row) {
        let found = texts.get(row)
        if (!found) {
            const keywords = row.keywords?.length ? " " + row.keywords.join(" ").slice(0, KEYWORDS_LENGTH) : ""
            const { text: label, places } = plainOf(row.label)
            found = { label, places, all: label + plainOf([keywords, ...synonymsIn(row.label)].join(" ")).text }
            texts.set(row, found)
        }
        return found
    }

    // The places in the label as it is drawn, for those in the text that is matched.
    const drawn = ({ places }, at) => places ? [...new Set(at.map((place) => places[place]))] : at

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
        const words = fold(query.trim()).split(/\s+/)
        if (!words.some(mistakesIn)) return []
        return rows.filter((row) => {
            const { all } = textsOf(row)
            const text = all.toLowerCase()
            const starts = run(0, all.length).filter((at) => startsWord(all, at)).map((at) => text.slice(at, at + 40))
            return words.every((word) => starts.some((start) => start[0] === word[0] && startsNearly(start, word, mistakesIn(word))))
        }).map((row) => ({ row, score: 1 }))
    }

    /**
     * Finds the rows a query matches, the best match first. Accents do not count.
     * @param {any[]} rows
     * @param {string} query
     * @param {Map<any, number[]>} [positions] Filled with the places of the matched letters in each found row's label
     * @param {boolean} [isOrdered] Whether the order of the rows decides between equal matches, and not their labels
     * @returns {{ row: any, score: number }[]} `score` is 1 for the best match, and 0 for every row with an empty query
     */
    function find(rows, query, positions = undefined, isOrdered = false) {
        const trimmed = query.trim()
        const found = search(rows, trimmed, positions, isOrdered, false)
        return found.length || type === "words" || !OPERATORS.test(fold(trimmed)) ? found : search(rows, trimmed, positions, isOrdered, true)
    }

    // As `find`. With `isPlain`, the signs of fzf are letters like any other.
    function search(rows, trimmed, positions, isOrdered, isPlain) {
        if (trimmed === "") return rows.map((row) => ({ row, score: 0 }))
        const keepCase = smartCase && /\p{Lu}/u.test(trimmed)
        const typed = fold(trimmed, keepCase)
        const cased = (text) => keepCase ? text : text.toLowerCase()
        const known = (isPlain ? plainFinders : finders)[`${keepCase}`]
        let finder = known.get(rows)
        // A found row, and what decides between equal scores: where the match starts in the label, and
        // how long that is. Neither says anything where only the keywords match.
        const foundRow = (row, index, score, at) => {
            if (at) positions?.set(row, drawn(textsOf(row), at))
            const isByLabel = Boolean(at?.length) && !isOrdered
            return { row, index, score, start: isByLabel ? at[0] : Infinity, length: isByLabel ? row.label.length : 0 }
        }
        if (type === "words") {
            if (!finder) known.set(rows, finder = rows.map((row) => ({ row, label: cased(textsOf(row).label), folded: cased(textsOf(row).all) })))
            const matched = finder.flatMap(({ row, label, folded }, index) => {
                const own = textsOf(row)
                const inLabel = matchWords(own.label, label, typed)
                const score = inLabel ? inLabel.score : isInKeywords(own.all, folded, typed) ? 0.4 : 0
                return score ? [foundRow(row, index, label === typed ? score * WHOLE_WEIGHT : score, inLabel?.at)] : []
            })
            return best(matched)
        }
        if (!finder) {
            const finderOf = (textIn) => new Fzf(rows, { selector: (row) => isPlain ? withoutOperators(textIn(row)) : textIn(row), match: extendedMatch, casing: keepCase ? "case-sensitive" : "case-insensitive", ...(type === "fuzzy" ? {} : { fuzzy: false }) })
            known.set(rows, finder = { all: finderOf((row) => textsOf(row).all), label: finderOf((row) => textsOf(row).label), order: new Map(rows.map((row, index) => [row, index])) })
        }
        const { order } = finder
        // A text with fzf's signs is left to fzf.
        const hasSigns = !isPlain && OPERATORS.test(typed)
        const pattern = isPlain ? withoutOperators(typed) : typed
        const isTooLoose = (label, text, places) => !hasSigns && type === "fuzzy" && strictness !== "low" && isScattered(label, text, typed, places)
        const placesOf = (entry) => [...entry.positions].sort((a, b) => a - b)
        // fzf gives only the best place in a text. Where that is in the keywords, the label is asked by itself.
        /** @type {Map<any, any> | null} */
        let byLabel = null
        const inLabelOf = (row) => (byLabel ??= new Map(finder.label.find(pattern).map((entry) => [entry.item, entry]))).get(row)
        return best(finder.all.find(pattern).flatMap((entry) => {
            const row = entry.item
            const own = textsOf(row)
            const label = cased(own.label)
            const places = placesOf(entry)
            const inLabel = places.filter((at) => at < own.label.length)
            const weight = label === typed ? WHOLE_WEIGHT : 1
            if (inLabel.length === places.length) {
                if (isTooLoose(own.label, label, places)) return []
                return [foundRow(row, order.get(row), entry.score * weight, places)]
            }
            const alone = inLabelOf(row)
            const title = alone && !isTooLoose(own.label, label, placesOf(alone)) ? alone : null
            // The keywords are not on the screen, so a match there counts less, and its letters are
            // not scattered over them.
            const isInHidden = hasSigns || isInKeywords(own.all, cased(own.all), typed)
            if (!title && !isInHidden) return []
            return [foundRow(row, order.get(row), Math.max(title ? title.score * weight : 0, isInHidden ? entry.score * KEYWORDS_WEIGHT : 0), title ? placesOf(title) : inLabel)]
        }))
    }

    return { find, guess }
}

// The best match first and as 1. Of equal ones the one that matches earlier in its label, then the
// one with the shorter label, then the one given first.
function best(found) {
    const top = found.reduce((max, entry) => Math.max(max, entry.score), 0) || 1
    return found.sort((a, b) => b.score - a.score || (a.start === b.start ? 0 : a.start - b.start) || a.length - b.length || a.index - b.index).map(({ row, score }) => ({ row, score: score / top }))
}

module.exports = { create }
