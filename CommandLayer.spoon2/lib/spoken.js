// Finds what a spoken sentence names: the commands and apps as a person says them. Strict, as its row runs
// unseen: exactly one row, or none.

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
const SAID = ["Left Half, window left", "Right Half, window right", "Maximize, maximize window, window maximised, window maximum",
    "Center, window centre, window center, window middle, centre window, center window", "Toggle Full Screen, window full screen, window fullscreen",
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
 * words. With a word such as "open" an app comes before a command. When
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

    // One app, unless a command has the words in its title too: "screen" is Lock Screen as well as
    // Screen Sharing. In a category, as in "VS Code: New Terminal", they are the app's.
    function alone(said) {
        const title = ({ label }) => words(titlesOf(label)[1])
        return rows.some((row) => row.kind !== "app" && said.every((word) => title(row).includes(word))) ? null : fits(said, apps)
    }

    function matchOf(said) {
        const name = OPEN.has(said[0]) ? said.slice(1) : OPEN.has(said[said.length - 1]) ? said.slice(0, -1) : []
        const found = same(said, rows) ?? (name.length ? same(name, apps) ?? fits(name, apps) ?? same(name, rows) : null)
        // "Open" by itself names nothing.
        return found ?? (said.length > 1 || !OPEN.has(said[0]) ? fits(said, rows) ?? alone(said) ?? near(name, apps) : null)
    }
}

// What the person named in the settings.
const OWN = ["share.mails"]
// The commands that take a sentence themselves.
const WITHOUT = ["fm.", "voice."]
// The rows that can be told apart by a number.
const MOST = 9

/**
 * The commands that can run now, the person's own ones, and the apps.
 * An app has the other names that the search knows too; a command only the person's own, since a
 * word such as "close" stands for too many of them.
 * @param {any} cl
 * @returns {Promise<any[]>}
 */
async function rowsToSay(cl) {
    const own = cl.setting("quickOpen.synonyms")
    const rows = await Promise.all(["commands", "apps", ...OWN.filter((id) => cl.getSources().some((source) => source.name === id))].map((source) => cl.getRows(source)))
    const off = cl.setting("quickOpen.without")
    return rows.flat().filter((row) => row.command && !(row.kind === "command" && off.includes(row.command)) && !WITHOUT.some((start) => row.command.startsWith(start)))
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

// The argument of a command that is an app, such as the one to quit.
const appArgument = (command) => Object.entries(command?.args ?? {}).find(([, spec]) => [spec.kind].flat().includes("app"))

/** The app with the longest name in a sentence, and the words beside it, or null. */
function appIn(text, rows) {
    const said = words(text)
    let best = null
    for (const app of rows.filter(({ kind }) => kind === "app")) {
        for (const name of [app.label, ...app.names ?? []].map(words)) {
            const at = said.findIndex((_, index) => name.length && name.every((word, i) => said[index + i] === word))
            if (at >= 0 && name.length > (best?.length ?? 0)) best = { app, length: name.length, rest: [...said.slice(0, at), ...said.slice(at + name.length)] }
        }
    }
    return best
}

/** The row of a command with its app, which its label names. */
const withApp = (row, name, app) => ({ ...row, label: `${row.label} ${app.label}`, args: { ...row.args, [name]: app } })

/**
 * A command and the app it is for, such as "close Spotify". Here "close" can be a command's other name, since only few take an app.
 * @param {any} cl
 * @param {string} text
 * @param {any[]} rows
 */
function appCommand(cl, text, rows) {
    const found = appIn(text, rows)
    if (!found) return null
    const plain = (all) => all.filter((word) => !SMALL.has(word)).join(" ")
    const said = plain(found.rest)
    const fits = said ? cl.getCommands().filter((command) => appArgument(command) && [command.title, ...otherNames(command.title, synonyms)].some((name) => plain(words(name)) === said)) : []
    const row = fits.length === 1 && rows.find((each) => each.kind === "command" && each.command === fits[0].id)
    return row ? withApp(row, appArgument(fits[0])[0], found.app) : null
}

/**
 * A row that takes an app, with the one that the sentence names or else the one it would take by itself, so that a person sees which.
 * @param {any} cl
 * @param {string} text
 * @param {any} row
 * @param {any[]} rows
 * @param {any} ctx What the matcher's command got
 */
async function nameApp(cl, text, row, rows, ctx) {
    const [name, spec] = row.kind === "command" && appArgument(cl.getCommands().find(({ id }) => id === row.command)) || []
    const app = name && (appIn(text, rows)?.app ?? (spec.current && await cl.contextValue(ctx, spec.current)))
    return app ? withApp(row, name, app) : row
}

// What says nothing about the row. More than for a name, as a person sees what the search finds.
const NOT_SEARCHED = new Set([...SMALL, ...OPEN, ...PUT, ...AROUND, ...IT])

/**
 * A sentence without its small words, for the search.
 * @param {string} text
 * @returns {string} The whole text when nothing else is left
 */
function withoutSmall(text) {
    const kept = text.split(/\s+/).filter((part) => words(part).some((word) => !NOT_SEARCHED.has(word)))
    return (kept.join(" ") || text).replace(/[\s.,!?]+$/, "")
}

// The rows that have all the words of a text in their names.
const havingAll = (text, rows) => { const said = words(withoutSmall(text)); return rows.filter(({ label }) => said.every((word) => words(label).includes(word))) }
/** Whether the search has several rows for a text. */
const namesSeveral = (text, rows) => havingAll(text, rows).length > 1

/**
 * The matcher for names: one row that is certain, or none.
 * @param {any} cl
 * @param {{ text: string, guesses?: string[] }} said
 * @param {any} ctx
 */
async function matchName(cl, { text, guesses = [text] }, ctx) {
    const rows = await rowsToSay(cl)
    const named = firstMatch(guesses, rows)
    const row = named ? await nameApp(cl, text, named, rows, ctx) : guesses.map((guess) => appCommand(cl, guess, rows)).find(Boolean)
    return row && { rows: [row], certain: true }
}

// "CommandLayer.spoon2" is said "command layer spoon two".
const partsOf = (label) => words(label.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2"))

/**
 * The rows of a list with a name as it was said, in any pieces: "command layer" is CommandLayer.
 * @param {string[]} said
 * @param {any[]} rows
 * @param {boolean} [fromStart] A part counts only at the start of the name
 * @returns {{ rows: any[], how: "whole" | "part" | "near" }} The whole name, else what begins a name or a word in it, else what sounds like one
 */
function piecesIn(said, rows, fromStart = false) {
    const key = said.join("")
    const named = rows.filter((row) => row.command).map((row) => ({ row, parts: partsOf(row.label) }))
    const those = (fits) => named.filter(({ parts }) => fits(parts)).map(({ row }) => row)
    const whole = those((parts) => parts.join("") === key)
    if (whole.length) return { rows: whole, how: "whole" }
    const part = key.length < 3 ? [] : those((parts) => parts.join("").startsWith(key) || (!fromStart && (parts.some((_, index) => parts.slice(index).join("").startsWith(key)) || said.every((word) => parts.includes(word)))))
    if (part.length) return { rows: part, how: "part" }
    return { rows: key.length > 4 ? those((parts) => distance(key, parts.join("")) <= 0.3 * key.length) : [], how: "near" }
}

/**
 * The matcher for the rows of lists. A word at the start or the end says which list, such as "project command layer".
 * Without it, only the lists in the first picker are asked, and the start of a name counts only when no command has it.
 * @param {any} cl
 * @param {{ text: string, guesses?: string[] }} said
 * @param {Record<string, string>} lists The source for each word
 */
async function matchList(cl, { text, guesses = [text] }, lists) {
    const sources = cl.getSources().filter(({ name, mode }) => mode === "list" && Object.values(lists).includes(name))
    const rowsOf = new Map(await Promise.all(sources.map(async ({ name }) => [name, await cl.getRows(name)])))
    // "App" is a small word too, but here it can be the one for a list.
    const plain = (guess) => { const said = words(guess).filter((word) => !SMALL.has(word) || lists[word]); return said.length > 1 && OPEN.has(said[0]) ? said.slice(1) : said }
    for (const guess of guesses) {
        const said = plain(guess)
        for (const [word, name] of Object.entries(lists)) {
            const isWord = (each) => each === word || each === `${word}s`
            const rest = isWord(said[0]) ? said.slice(1) : isWord(said[said.length - 1]) ? said.slice(0, -1) : []
            const found = rest.length ? piecesIn(rest, rowsOf.get(name) ?? []) : null
            if (found?.rows.length) return { rows: found.rows.slice(0, MOST), certain: found.how !== "near" }
        }
    }
    const said = plain(text)
    const found = said.length ? piecesIn(said, sources.filter(({ pickers }) => [pickers].flat().includes("root")).flatMap(({ name }) => rowsOf.get(name)), true) : null
    if (!found?.rows.length || found.how === "near" || (found.how === "part" && havingAll(text, await rowsToSay(cl)).length)) return null
    return { rows: found.rows.slice(0, MOST), certain: found.how === "whole" }
}

/**
 * The matcher for a prefix and a text, such as "watch House": the command that has the prefix, with the rest as its text.
 * @param {any} cl
 * @param {{ text: string, guesses?: string[] }} said
 * @param {string[]} prefixes The words that may be said so, such as "watch"
 */
function matchPrefix(cl, { text, guesses = [text] }, prefixes) {
    for (const guess of guesses) {
        const [, first, rest] = /^\W*(\w+)[\s,:]+(.*?)(?:[\s,]+please)?[\s.,!?]*$/iu.exec(guess) ?? []
        const word = first?.toLowerCase()
        if (!rest || !prefixes.includes(word)) continue
        const command = cl.getCommands().find(({ id, prefix }) => prefix === `${word} ` && !cl.setting("quickOpen.without").includes(id))
        const name = Object.entries(command?.args ?? {}).find(([, spec]) => spec.text)?.[0]
        if (name) return { rows: [{ label: `${first} ${rest}`, command: command.id, args: { [name]: rest }, icon: command.icon }], certain: true }
    }
    return null
}

module.exports = { distance, words, clearMatch, rowsToSay, withoutSmall, matchName, matchList, matchPrefix, nameApp, namesSeveral }
