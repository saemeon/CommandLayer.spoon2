// What a spoken text means: the commands and apps as a person says their names.

"use strict"

const synonyms = require("../core/synonyms.js")

// "Maximize" and "maximise" are one word.
const words = (text) => (text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) ?? []).map((word) => word.replace(/iz(e|es|ed|ing)$/, "is$1"))
// Said before or after the name of an app, in English and German. "Oben" is what is heard for an
// "open" with a German accent.
const OPEN = new Set("open oben launch start switch go show offne offnen starte starten wechsle gehe geh zeige zeig".split(" "))
// What a sentence has beside the name, as `words` gives it.
const SMALL = new Set(["please can could would will you i want need like to in up the a an my me for now hey just app application",
    "bitte kannst konntest wurdest du ich mochte will mir mal doch jetzt einmal der die das den dem ein eine einen mein meine meinen zu zum zur auf programm"].join(" ").split(" "))

// Said before what to do with a window: "put it in the top right corner".
const PUT = new Set("put move bring place make send snap".split(" "))
const AROUND = new Set("on at into of onto corner side position".split(" "))
const IT = new Set(["it", "this", "that"])
// What some commands are called in such a sentence, after the title they have.
const SAID = ["Left Half, window left", "Right Half, window right", "Maximise, maximise window, window maximised, window maximum",
    "Centre, window centre, window center, window middle, centre window, center window", "Toggle Full Screen, window full screen, window fullscreen",
    "Move to Next Screen, window next screen, window next display, window next monitor, window other screen, window other display, window other monitor"]

/** The words after "put" and its like without the small ones, or nothing when too few are left. */
function placed(names) {
    if (!PUT.has(names[0])) return []
    const rest = names.slice(1).filter((word) => !AROUND.has(word) && !IT.has(word))
    const said = names.some((word) => IT.has(word)) && !rest.includes("window") ? ["window", ...rest] : rest
    // One word fits too much.
    return said.length > 1 ? said : []
}

/** How many letters differ between two words. */
function distance(one, other) {
    let row = [...other].map((_, index) => index + 1)
    for (let i = 0; i < one.length; i++) {
        let [corner, left] = [i, i + 1]
        row = row.map((above, j) => {
            left = Math.min(above + 1, left + 1, corner + (one[i] === other[j] ? 0 : 1))
            corner = above
            return left
        })
    }
    return row[row.length - 1] ?? one.length
}

// "Breathe" and "brief" are what is heard for "Brave". `share` is how many of the letters may differ.
const soundsLike = (heard, word, share) => heard.length > 4 && heard.slice(0, 2) === word.slice(0, 2) && distance(heard, word) <= share * Math.max(heard.length, word.length)

const titlesOf = (label) => [label, label.replace(/^[^:]*: /, "")]

/** The other names of a title, from groups of words that mean the same. */
function otherNames(label, groups) {
    const titles = titlesOf(label).map((title) => words(title).join(" "))
    return groups.map((group) => group.split(",")).filter((group) => group.some((name) => titles.includes(words(name).join(" ")))).flat()
}

/**
 * The one row that was clearly meant: the only one with this name, or the only one with all these
 * words. With a word such as "open", and when several fit, an app comes before a command. When
 * nothing fits, it looks again without the small words of a sentence, such as "could you please".
 * After "put" or "move", "it" is the window. After "open" an app may also sound a little different.
 * @param {string} text What was said
 * @param {{ label: string, kind?: string, names?: string[] }[]} rows `names` are its other names
 * @returns {any} The row, or null when none or several fit
 */
function clearMatch(text, rows) {
    const only = (found) => found.length === 1 ? found[0] : null
    const named = (said, among, namesOf) => only(among.filter((row) => namesOf(row).some((name) => words(name).join(" ") === said.join(" "))))
    const same = (said, among) => named(said, among, ({ label }) => titlesOf(label)) ?? named(said, among, ({ names = [] }) => names)
    const fits = (said, among) => said.length ? only(among.filter(({ label }) => said.every((word) => words(label).includes(word)))) : null
    const near = (said, among) => said.length ? only(among.filter(({ label }) => {
        const [first, ...rest] = words(label)
        // The rest of the name leaves more room for the mistake.
        return said.slice(1).every((word) => rest.includes(word)) && soundsLike(said[0], first, said.length > 1 ? 0.6 : 0.5)
    })) : null
    const apps = rows.filter(({ kind }) => kind === "app")
    const all = words(text)
    const names = all.filter((word) => !SMALL.has(word))
    const put = placed(names)
    const plain = names.filter((word) => !IT.has(word))
    for (const said of [all, names, plain, put]) {
        const row = said.length && (said === all || said.length < all.length) ? matchOf(said) : null
        if (row) return row
    }
    return null

    function matchOf(said) {
        const name = OPEN.has(said[0]) ? said.slice(1) : OPEN.has(said[said.length - 1]) ? said.slice(0, -1) : []
        const found = same(said, rows) ?? (name.length ? same(name, apps) ?? fits(name, apps) ?? same(name, rows) : null)
        // "Open" by itself names nothing.
        return found ?? (said.length > 1 || !OPEN.has(said[0]) ? fits(said, rows) ?? fits(said, apps) ?? near(name, apps) : null)
    }
}

// What the person named in the settings.
const OWN = ["share.mails"]

/**
 * The commands that can run now, the person's own ones, and the apps, without those that begin with one of `without`.
 * An app has the other names that the search knows too; a command only the person's own, since a
 * word such as "close" stands for too many of them.
 * @param {any} cl
 * @param {string[]} without
 * @returns {Promise<any[]>}
 */
async function rowsToSay(cl, without) {
    const own = cl.setting("quickOpen.synonyms")
    const rows = await Promise.all(["commands", "apps", ...OWN.filter((id) => cl.getSources().some((source) => source.name === id))].map((source) => cl.getRows(source)))
    return rows.flat().filter((row) => row.command && !without.some((start) => row.command.startsWith(start)))
        .map((row) => ({ ...row, names: otherNames(row.label, row.kind === "app" ? [...synonyms, ...own] : [...SAID, ...own]) }))
}

/**
 * The row for the first guess that names one. After the first two, one of each recogniser, a guess
 * needs more than one word: a loose word fits too much.
 * @param {string[]} guesses Best first
 * @param {any[]} rows
 */
function firstMatch(guesses, rows) {
    for (const [index, guess] of guesses.entries()) {
        const row = index < 2 || words(guess).length > 1 ? clearMatch(guess, rows) : null
        if (row) return row
    }
    return null
}

const YES = new Set(["go", "go ahead", "yes", "yeah", "yep", "ok", "okay", "do it", "run", "run it", "correct", "sure", "ja"])
// Yes, and the next command follows.
const CONTINUE = new Set(["continue", "yes continue", "yes and continue", "okay continue", "go on", "keep going"])
const STOP = new Set(["stop", "stop it", "cancel", "never mind", "nevermind", "wrong"])
// A lone "go" is often heard as "no" or "oh", so they are neither: the question stays.
const UNCLEAR = new Set(["no", "nope", "know", "oh"])

/**
 * What a spoken answer means. The first guess that is an answer counts.
 * @param {string[]} guesses Best first
 * @returns {"go" | "continue" | "stop" | "unclear" | null} null for another sentence
 */
function answerOf(guesses) {
    for (const guess of guesses) {
        const said = words(guess).filter((word) => word !== "please").join(" ")
        if (YES.has(said)) return "go"
        if (CONTINUE.has(said)) return "continue"
        if (STOP.has(said)) return "stop"
        if (UNCLEAR.has(said)) return "unclear"
    }
    return null
}

// "Continue" at the end of a sentence, with at least one word before it.
const AT_END = /^(.*?[\p{L}\p{N}].*?)[\s,.;]+(?:and[\s,]+)?continue[\s.,!?]*$/iu

/**
 * A sentence without a "continue" at its end, and whether it had one. One of the first two guesses
 * must have it, one of each recogniser.
 * @param {{ text: string, guesses?: string[] }} heard
 * @returns {{ text: string, guesses: string[], next: boolean }}
 */
function withoutContinue({ text, guesses = [text] }) {
    const next = [text, ...guesses.slice(0, 2)].some((guess) => AT_END.test(guess))
    const cut = (guess) => next ? guess.replace(AT_END, "$1") : guess
    return { text: cut(text), guesses: guesses.map(cut), next }
}

/**
 * The command whose prefix a sentence begins with, and the rest as its text: "watch House".
 * @param {string[]} guesses Best first
 * @param {string[]} prefixes The words that may be said so, such as "watch"
 * @param {any[]} commands
 * @returns {{ id: string, args: Record<string, string> } | null}
 */
function withPrefix(guesses, prefixes, commands) {
    for (const guess of guesses) {
        const [, first, rest] = /^\W*(\w+)[\s,:]+(.*?)(?:[\s,]+please)?[\s.,!?]*$/iu.exec(guess) ?? []
        const word = first?.toLowerCase()
        if (!rest || !prefixes.includes(word)) continue
        const command = commands.find(({ prefix }) => prefix === `${word} `)
        const name = Object.entries(command?.args ?? {}).find(([, spec]) => spec.text)?.[0]
        if (name) return { id: command.id, args: { [name]: rest } }
    }
    return null
}

/** Closes the launcher, says what runs, and runs it. A command that asks first still does. */
async function run(cl, row) {
    await cl.executeCommand("quickOpen.hide")
    cl.alert(row.label)
    // The row of an app is itself what its command opens.
    return cl.executeCommand(row.command, row.kind === "app" ? { app: row } : row.args)
}

module.exports = { clearMatch, firstMatch, answerOf, withoutContinue, withPrefix, rowsToSay, run }
