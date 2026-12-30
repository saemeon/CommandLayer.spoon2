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
 * @param {(id: string, args: Record<string, any>) => Promise<string>} using.run What went wrong, or nothing
 * @param {(seconds: number, fn: () => void) => any} using.after
 * @param {() => number} using.now
 * @param {(text: string) => void} using.alert
 */
function create({ entryOf, read, run, after, now, alert }) {
    /** @type {Map<string, any>} What each key said last */
    const values = new Map()
    /** @type {Map<string, Promise<string>>} The last change of each key, so that two wait for each other */
    const changing = new Map()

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
        const hint = when.keys(clause).map((key) => entryOf(key)?.hint).find(Boolean)
        return `This needs ${nameOf(clause)}${hint ? `: ${hint}` : ""}`
    }

    // What went wrong, or nothing once the condition holds.
    async function meet(clause) {
        const target = when.target(clause)
        if (!target || !entryOf(target.key)?.command) return await holds(clause) ? "" : refusal(clause)
        const before = changing.get(target.key) ?? Promise.resolve("")
        const mine = before.then(async () => await holds(clause) ? "" : change(clause, target))
        changing.set(target.key, mine)
        try { return await mine } finally { if (changing.get(target.key) === mine) changing.delete(target.key) }
    }

    /**
     * @param {string} clause
     * @param {{ key: string, value?: any }} target
     */
    async function change(clause, { key, value }) {
        const { command = "", args } = entryOf(key) ?? {}
        alert(value === undefined ? `Starting ${titleOf(key)}…` : `${titleOf(key)}: ${value}…`)
        let failed = ""
        // Not waited for: what the command started may keep it from ending.
        run(command, { ...args, ...(value === undefined ? {} : { value }) }).then((wrong) => { failed = wrong })
        const end = now() + FIX_SECONDS * 1000
        while (now() < end) {
            await pause(EVERY)
            if (await holds(clause)) return ""
            if (failed) return `${titleOf(key)}: ${failed}`
        }
        return refusal(clause)
    }

    /**
     * Makes conditions true, one after the other, and tells the person about the first that cannot be.
     * @param {string[]} clauses
     * @returns {Promise<boolean>}
     */
    async function ensure(clauses) {
        for (const clause of clauses) {
            const wrong = await meet(clause)
            if (wrong) { alert(wrong); return false }
        }
        return true
    }

    return { ensure, nameOf, refusal, read: valueOf, last: (key) => values.get(key), isChanging: (key) => changing.has(key) }
}

module.exports = { create }
