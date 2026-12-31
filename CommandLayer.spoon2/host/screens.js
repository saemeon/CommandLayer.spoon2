// Which screen the launcher is drawn on.

"use strict"

/**
 * @param {string} [which] The setting `quickOpen.screen`; without one, the screen with the focused window
 */
function screenOf(which) {
    if (which === "primary") return hs.screen.primary()
    if (which === "mouse") {
        const at = hs.mouse.absolutePosition()
        const under = hs.screen.all().find(({ fullFrame: { x, y, w, h } }) => at.x >= x && at.x < x + w && at.y >= y && at.y < y + h)
        if (under) return under
    }
    return hs.screen.main()
}

/** The part of that screen that the menu bar and the Dock leave free. */
const frameOf = (which) => screenOf(which)?.frame

module.exports = { screenOf, frameOf }
