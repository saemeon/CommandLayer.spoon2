// Frecency, zoxide's algorithm: a pick adds 1 to a row's rank, and the score is the rank
// weighted by how long ago the last pick was.

"use strict"

const HOUR = 3600_000
const DAY = 24 * HOUR
const WEEK = 7 * DAY

/**
 * Creates a store of picks.
 * @param {{ entries?: Record<string, { rank: number, last: number }>, maxAge?: number }} [state]
 *   What `toJSON()` returned earlier; `maxAge` is the sum of ranks above which all ranks shrink
 * @returns {{ add: (key: string, now: number) => void, score: (key: string, now: number) => number,
 *   last: (key: string) => number, remove: (key: string) => void, toJSON: () => object }}
 */
function create(state = {}) {
    const entries = { ...(state.entries ?? {}) }
    const maxAge = state.maxAge ?? 10_000

    function add(key, now) {
        const entry = entries[key] ?? { rank: 0, last: 0 }
        entries[key] = { rank: entry.rank + 1, last: now }
        const total = Object.values(entries).reduce((sum, e) => sum + e.rank, 0)
        if (total > maxAge) {
            // zoxide's ageing: scale every rank so the sum is 90% of maxAge, forget below 1.
            const factor = 0.9 * maxAge / total
            for (const [k, e] of Object.entries(entries)) {
                e.rank *= factor
                if (e.rank < 1) delete entries[k]
            }
        }
    }

    function score(key, now) {
        const entry = entries[key]
        if (!entry) return 0
        const age = now - entry.last
        if (age < HOUR) return entry.rank * 4
        if (age < DAY) return entry.rank * 2
        if (age < WEEK) return entry.rank * 0.5
        return entry.rank * 0.25
    }

    const last = (key) => entries[key]?.last ?? 0
    const remove = (key) => { delete entries[key] }
    const toJSON = () => ({ entries, maxAge })

    return { add, score, last, remove, toJSON }
}

module.exports = { create }
