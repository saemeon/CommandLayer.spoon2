// The way from a sentence to what runs: the matchers are asked in their order until one finds rows. One row
// that is certain runs at once; anything else is a list, answered by hand or by voice. Where the text
// came from, and how a matcher finds its rows, is not known here.

"use strict"

const spoken = require("./spoken.js")

/**
 * @typedef {{ text: string, guesses?: string[] }} Said What was said, and what else it may have been, best first
 * @typedef {{ rows: any[], certain?: boolean } | null | undefined} Found The best row first. `certain`: a single row may run unseen
 * @typedef {{ answer: () => Promise<Said | null>, stop: () => void }} Hear Hears one answer while a list is shown
 */

const YES = new Set(["go", "go ahead", "yes", "yeah", "yep", "ok", "okay", "do it", "run", "run it", "correct", "sure", "ja"])
// Yes, and the next command follows.
const CONTINUE = new Set(["continue", "yes continue", "yes and continue", "okay continue", "go on", "keep going"])
const STOP = new Set(["stop", "stop it", "cancel", "never mind", "nevermind", "wrong"])
// A lone "go" is often heard as "no" or "oh", so they are neither: the question stays.
const UNCLEAR = new Set(["no", "nope", "know", "oh"])
// The numbers of the rows, also as a lone word is often heard.
const NUMBERS = ["1 one won first eins", "2 two to too second zwei", "3 three tree third drei", "4 four for fourth vier", "5 five fifth funf", "6 six sixth sechs", "7 seven seventh sieben", "8 eight ate eighth acht", "9 nine ninth neun"].map((group) => group.split(" "))
const AROUND_NUMBER = new Set(["number", "row", "option", "take", "pick", "the", "please"])

/** The number of a row in "two", "number two" or "the second one", or null. */
function numberOf(said) {
    const [first, ...rest] = said.filter((word) => !AROUND_NUMBER.has(word))
    const index = NUMBERS.findIndex((group) => group.includes(first))
    return index >= 0 && (!rest.length || (rest.join(" ") === "one" && /(st|nd|rd|th)$/.test(first))) ? index + 1 : null
}

/**
 * What a spoken answer means. The first guess that is an answer counts.
 * @param {string[]} guesses Best first
 * @returns {"go" | "continue" | "stop" | "unclear" | number | null} The number of a row from 1, or null for another sentence
 */
function answerOf(guesses) {
    for (const guess of guesses) {
        const all = spoken.words(guess).filter((word) => word !== "please")
        const said = all.join(" ")
        if (YES.has(said)) return "go"
        if (CONTINUE.has(said)) return "continue"
        if (STOP.has(said)) return "stop"
        if (UNCLEAR.has(said)) return "unclear"
        const number = numberOf(all)
        if (number) return number
    }
    return null
}

// "Continue" at the end of a sentence, with at least one word before it.
const AT_END = /^(.*?[\p{L}\p{N}].*?)[\s,.;]+(?:and[\s,]+)?continue[\s.,!?]*$/iu

/**
 * A sentence without a "continue" at its end, and whether it had one. One of the first two guesses
 * must have it, one of each recogniser.
 * @param {Said} heard
 * @returns {{ text: string, guesses: string[], next: boolean }}
 */
function withoutContinue({ text, guesses = [text] }) {
    const next = [text, ...guesses.slice(0, 2)].some((guess) => AT_END.test(guess))
    const cut = (guess) => next ? guess.replace(AT_END, "$1") : guess
    return { text: cut(text), guesses: guesses.map(cut), next }
}

/** Closes the launcher, says what runs, and runs it. A command that asks first still does. */
async function run(cl, row) {
    await cl.executeCommand("quickOpen.hide")
    cl.alert(row.label)
    // The row of an app or a project is itself what its command opens.
    const [name] = Object.entries(cl.getCommands().find(({ id }) => id === row.command)?.args ?? {}).find(([, spec]) => row.kind && [spec.kind].flat().includes(row.kind)) ?? []
    return cl.executeCommand(row.command, name ? { [name]: row, ...row.args } : row.args)
}

/**
 * Hears which row of the open list is meant and picks it, until something was picked or nothing more is said.
 * @param {any} cl
 * @param {Hear} hear
 * @returns {Promise<{ said?: Said, next?: boolean }>} `said`: another sentence, for which the list was closed
 */
async function hearPick(cl, hear) {
    for (;;) {
        const said = await hear.answer()
        if (!said) return {}
        const answer = answerOf(said.guesses ?? [said.text])
        if (answer === "unclear") continue
        if (answer === "stop" || answer === null) {
            await cl.executeCommand("quickOpen.hide")
            return answer === null ? { said } : {}
        }
        // Without a number it is the highlighted row. A number that no row has is heard again.
        const picked = await cl.executeCommand("quickOpen.accept", typeof answer === "number" ? { index: answer - 1 } : {})
        if (picked) return { next: answer === "continue" }
    }
}

/**
 * Does what a sentence says.
 * @param {any} cl
 * @param {Said} heard
 * @param {object} how
 * @param {((said: Said) => Promise<Found> | Found)[]} how.matchers Asked in this order. Each gets the sentence as it was said
 * @param {Hear} [how.hear] Without it a list is answered by hand only
 * @returns {Promise<{ said?: Said, next?: boolean }>} Another sentence that was said instead, or whether one is to follow
 */
async function follow(cl, heard, { matchers, hear }) {
    const { text, guesses, next } = withoutContinue(heard)
    for (const matcher of matchers) {
        const found = await matcher({ text, guesses })
        const rows = (found?.rows ?? []).filter((row) => row?.label && row.command)
        if (!rows.length) continue
        if (found?.certain && rows.length === 1) {
            await run(cl, rows[0])
            return { next }
        }
        const shown = cl.executeCommand("quickOpen.input", {
            placeholder: hear ? `“${text}”: say yes, a number, continue or stop` : `“${text}”`,
            options: [...rows.map((row, value) => ({ label: row.label, value, icon: row.icon, description: row.description })), { label: "Search for it instead", value: -1 }],
        })
        const heardPick = hear ? hearPick(cl, hear) : null
        const value = await shown
        hear?.stop()
        const answer = await heardPick ?? {}
        if (value === undefined) return { said: answer.said }
        if (value < 0) break
        await run(cl, rows[value])
        return { next: next || answer.next }
    }
    // The list shows what the search finds, and the text can be changed there.
    await cl.executeCommand("quickOpen", { query: hear ? spoken.withoutSmall(text) : text })
    return hear ? hearPick(cl, hear) : {}
}

module.exports = { follow, answerOf, withoutContinue }
