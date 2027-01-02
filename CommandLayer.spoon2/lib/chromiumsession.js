// The file in which a Chromium browser notes its open tabs, `Sessions/Session_*` in the folder of a profile.
// The browser adds a record for each change, a few seconds after it. Its format is Chromium's own
// (components/sessions), so a record that is not known here is skipped.

"use strict"

// 2 and 4 have the same records, but encrypted. A newer one may be laid out differently.
const VERSIONS = [1, 3]
const TAB_WINDOW = 0, TAB_INDEX = 2, PAGE = 6, CURRENT_PAGE = 7, CURRENT_TAB = 8, TAB_CLOSED = 16, WINDOW_CLOSED = 17, ACTIVE_WINDOW = 20

/**
 * @param {Uint8Array} bytes
 * @returns {{ version: number, tabs: { window: number, index: number, active: boolean, url: string, title: string }[] | null }}
 *   The tabs as the browser has them, window and index from 1, the window used last first; null for a file that is not known here
 */
function parseSession(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const isSession = bytes.length >= 8 && String.fromCharCode(...bytes.subarray(0, 4)) === "SNSS"
    const version = isSession ? view.getInt32(4, true) : 0
    if (!VERSIONS.includes(version)) return { version, tabs: null }

    /** @type {Map<number, { window?: number, index?: number, current?: number, pages: Map<number, { url: string, title: string }> }>} */
    const tabs = new Map()
    const currentTabs = new Map()
    const closed = new Set()
    let front
    const tabOf = (id) => tabs.get(id) ?? tabs.set(id, { pages: new Map() }).get(id)
    const text = (at, length, size) => {
        let all = ""
        for (let i = 0; i < length; i++) all += String.fromCharCode(size === 1 ? view.getUint8(at + i) : view.getUint16(at + 2 * i, true))
        return all
    }

    // Each record is its size, its kind and its numbers.
    for (let at = 8; at + 3 <= bytes.length;) {
        const size = view.getUint16(at, true)
        const kind = view.getUint8(at + 2)
        const body = at + 3
        const end = at + 2 + size
        // The browser may be writing the last one now.
        if (!size || end > bytes.length) break
        at = end
        const number = (index) => view.getInt32(body + 4 * index, true)
        if (kind === PAGE) {
            // Its own size comes first. A text has its length before it and fills up to four bytes.
            const length = number(3)
            const title = body + 16 + Math.ceil(length / 4) * 4
            if (length < 0 || title + 4 > end) continue
            const titleLength = view.getInt32(title, true)
            if (titleLength < 0 || title + 4 + 2 * titleLength > end) continue
            tabOf(number(1)).pages.set(number(2), { url: text(body + 16, length, 1), title: text(title + 4, titleLength, 2) })
        } else if (size < (kind === TAB_CLOSED || kind === WINDOW_CLOSED || kind === ACTIVE_WINDOW ? 5 : 9)) continue
        else if (kind === TAB_WINDOW) tabOf(number(1)).window = number(0)
        else if (kind === TAB_INDEX) tabOf(number(0)).index = number(1)
        else if (kind === CURRENT_PAGE) tabOf(number(0)).current = number(1)
        else if (kind === CURRENT_TAB) currentTabs.set(number(0), number(1))
        else if (kind === TAB_CLOSED) tabs.delete(number(0))
        else if (kind === WINDOW_CLOSED) closed.add(number(0))
        else if (kind === ACTIVE_WINDOW) front = number(0)
    }

    const open = [...tabs.values()].flatMap(({ window, index = 0, current, pages }) => {
        const page = pages.get(current ?? -1) ?? pages.get(Math.max(...pages.keys()))
        return page?.url && window !== undefined && !closed.has(window) ? [{ window, index, active: currentTabs.get(window) === index, ...page }] : []
    })
    const windows = [...new Set(open.map(({ window }) => window))].sort((a, b) => Number(b === front) - Number(a === front) || a - b)
    return {
        version,
        tabs: open.map((tab) => ({ ...tab, window: windows.indexOf(tab.window) + 1, index: tab.index + 1 })).sort((a, b) => a.window - b.window || a.index - b.index),
    }
}

module.exports = { parseSession }
