// `requires` of a command: conditions over context keys that are made true before a command runs. A context
// key can name the command that changes what it reports. That command runs when the condition does
// not hold, and the key is read again until it does. Nothing is watched meanwhile.

"use strict"

const when = require("./when.js")

const EVERY = 1
// A key that gives no value for this long has none.
const READ_SECONDS = 5
const FIX_SECONDS = 30

/**
 * @typedef {object} Entry What a context key says about itself
 * @property {string} [title]
 * @property {string} [command] The command that changes what the key reports
 * @property {Record<string, any>} [args]
 * @property {string} [hint] What the person can do when no command can
 */

/**
 * @param {object} using
 * @param {(key: string) => Entry | undefined} using.entryOf
 * @param {(key: string) => Promise<any>} using.read The value now, not one that was kept
 * @param {(id: string, args: Record<string, any>, changing: Set<string>) => Promise<string>} using.run What went wrong, or nothing. `changing`: the keys that are being changed
 * @param {(seconds: number, fn: () => void) => any} using.after
 * @param {() => number} using.now
 * @param {(text: string) => void} using.alert
 */
function create({ entryOf, read, run, after, now, alert }) {
    /** @type {Map<string, any>} What each key said last */
    const values = new Map()
    /** @type {Map<string, { clause: string, ended: Promise<string> }>} The last change of each key, so that two wait for each other */
    const changes = new Map()

    const pause = (seconds) => new Promise((resolve) => { after(seconds, () => resolve(undefined)) })
    const titleOf = (key) => entryOf(key)?.title ?? key

    async function valueOf(key) {
        const value = await Promise.race([read(key), pause(READ_SECONDS)])
        values.set(key, value)
        return value
    }

    // Not known is not met, also where the condition asks for the opposite.
    async function holds(clause) {
        const keys = when.keys(clause)
        const now = new Map(await Promise.all(keys.map(async (key) => /** @type {[string, any]} */ ([key, await valueOf(key)]))))
        return keys.every((key) => now.get(key) !== undefined) && when.evaluate(clause, (key) => now.get(key))
    }

    /** What a person reads for a condition, such as "Tailscale" or "WiiM Source: HDMI". */
    function nameOf(clause) {
        const target = when.target(clause)
        if (!target) return clause
        return target.value === undefined ? titleOf(target.key) : `${titleOf(target.key)}: ${target.value}`
    }

    function refusal(clause) {
        // A hint says how to make the key true, which `!key` does not ask for.
        const hint = entryOf(when.target(clause)?.key ?? "")?.hint
        return `This needs ${nameOf(clause)}${hint ? `: ${hint}` : ""}`
    }

    // What went wrong, or nothing once the condition holds.
    async function meet(clause, changing) {
        const target = when.target(clause)
        if (!target || !entryOf(target.key)?.command) return await holds(clause) ? "" : refusal(clause)
        const before = changes.get(target.key)
        // One that waited for the same change takes its answer, and does not try it again.
        const next = async (wrong = "") => await holds(clause) ? "" : wrong && before?.clause === clause ? wrong : change(clause, target, changing)
        const mine = { clause, ended: before ? before.ended.then(next) : next() }
        changes.set(target.key, mine)
        try { return await mine.ended } finally { if (changes.get(target.key) === mine) changes.delete(target.key) }
    }

    /**
     * @param {string} clause
     * @param {{ key: string, value?: any }} target
     * @param {Set<string>} changing
     */
    async function change(clause, { key, value }, changing) {
        const { command = "", args } = entryOf(key) ?? {}
        alert(value === undefined ? `Starting ${titleOf(key)}…` : `${titleOf(key)}: ${value}…`)
        let failed = ""
        // Not waited for: what the command started may keep it from ending.
        run(command, { ...args, ...(value === undefined ? {} : { value }) }, new Set([...changing, key])).then((wrong) => { failed = wrong }, (error) => { failed = error.message })
        const end = now() + FIX_SECONDS * 1000
        while (now() < end) {
            await pause(EVERY)
            if (await holds(clause)) return ""
            if (failed) return `${titleOf(key)}: ${failed}`
        }
        return refusal(clause)
    }

    /**
     * Makes conditions true, one after the other.
     * @param {string[]} clauses
     * @param {Set<string>} [changing] The keys whose commands led here
     * @returns {Promise<string>} Why the first cannot be, or nothing
     */
    async function meetAll(clauses, changing = new Set()) {
        const start = now()
        for (const clause of clauses) {
            const wrong = await meet(clause, changing)
            if (wrong) return wrong
        }
        // While one was waited for, an earlier one may have changed back.
        if (clauses.length > 1 && now() - start >= EVERY * 1000) for (const clause of clauses) if (!await holds(clause)) return refusal(clause)
        return ""
    }

    /** The same, and tells the person. */
    async function ensure(clauses) {
        const wrong = await meetAll(clauses.flatMap(when.parts))
        if (wrong) alert(wrong)
        return !wrong
    }

    return { ensure, meetAll, nameOf, refusal, read: valueOf, last: (key) => values.get(key), isChanging: (key) => changes.has(key) }
}

module.exports = { create }
