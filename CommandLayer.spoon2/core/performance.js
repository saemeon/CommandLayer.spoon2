// How long the sources and the context keys take, for a person who looks for what is slow.

"use strict"

// The median and the 90th percentile are of the latest times only.
const KEPT = 100

/**
 * @typedef {object} Timing Times in milliseconds
 * @property {string} name
 * @property {number} count
 * @property {number} total
 * @property {number} max
 * @property {number} last
 * @property {number} median
 * @property {number} p90
 */

function create() {
    /** @type {Map<string, { count: number, total: number, max: number, latest: number[] }>} */
    const entries = new Map()

    /**
     * Adds one time.
     * @param {string} name
     * @param {number} milliseconds
     */
    function add(name, milliseconds) {
        const entry = entries.get(name) ?? { count: 0, total: 0, max: 0, latest: [] }
        entry.count++
        entry.total += milliseconds
        entry.max = Math.max(entry.max, milliseconds)
        entry.latest.push(milliseconds)
        if (entry.latest.length > KEPT) entry.latest.shift()
        entries.set(name, entry)
    }

    /**
     * Lists the times, the longest single one first.
     * @returns {Timing[]}
     */
    function timings() {
        const rows = [...entries].map(([name, { count, total, max, latest }]) => {
            const sorted = [...latest].sort((a, b) => a - b)
            const at = (part) => sorted[Math.ceil(part * sorted.length) - 1]
            return { name, count, total, max, last: latest[latest.length - 1], median: at(0.5), p90: at(0.9) }
        })
        return rows.sort((a, b) => b.max - a.max || a.name.localeCompare(b.name))
    }

    return { add, timings, reset: () => entries.clear() }
}

module.exports = { create }
