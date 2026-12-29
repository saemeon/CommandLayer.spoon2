// Which screen the launcher is drawn on.

"use strict"

/**
 * @param {string} [which] The setting `quickOpen.screen`; without one, the screen with the focused window
 * @returns {HSRect | undefined} The part of the screen that the menu bar and the Dock leave free
 */
function frameOf(which) {
    if (which === "primary") return hs.screen.primary()?.frame
    if (which === "mouse") {
        const at = hs.mouse.absolutePosition()
        const under = hs.screen.all().find(({ fullFrame: { x, y, w, h } }) => at.x >= x && at.x < x + w && at.y >= y && at.y < y + h)
        if (under) return under.frame
    }
    return hs.screen.main()?.frame
}

module.exports = { frameOf }
