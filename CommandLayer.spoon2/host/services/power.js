// Keeping the Mac awake through Hammerspoon itself, so nothing goes on when it quits or crashes.

"use strict"

const KEPT = "CommandLayer.keepAwake"
const TYPES = ["systemIdle", "display"]

module.exports = () => ({
    power: {
        /**
         * Holds the Mac awake until `allow`.
         * @param {boolean} display Whether the display stays awake too
         * @returns {boolean} False when macOS refused
         */
        prevent: (display) => TYPES.slice(0, display ? 2 : 1).every((type) => hs.power.preventSleep(type)),
        allow() { for (const type of TYPES) if (hs.power.isSleepPrevented(type)) hs.power.allowSleep(type) },
        // What a reload of the config must not end. It counts for this run of the app only: after a
        // quit or a restart of the Mac nobody expects it to be held awake.
        remember: (until) => hs.userdefaults.set(KEPT, JSON.stringify({ until, pid: hs.appinfo.pid })),
        forget: () => { hs.userdefaults.clear(KEPT) },
        /** @returns {{ until: number | null } | null} */
        remembered() {
            const kept = JSON.parse(hs.userdefaults.get(KEPT) ?? "null")
            return kept?.pid === hs.appinfo.pid ? { until: kept.until } : null
        },
    },
})
