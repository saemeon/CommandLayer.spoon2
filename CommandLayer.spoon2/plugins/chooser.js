/**
 * Without the Spoon RichChooser, this plugin draws the list. It has settings of its own:
 *
 * ```json
 * "chooser.width": 0.5,
 * "chooser.visibleRows": 12,
 * "chooser.textSize": 15
 * ```
 *
 * - `chooser.width` is a share of the width of the screen, from 0 to 1 (default `0.4`). The other settings are `chooser.subTextSize`, `chooser.querySize`, `chooser.queryColor` and `chooser.placeholderColor`.
 *
 * ## For keys and plugins of your own
 *
 * - The presenter `chooser`.
 */

// The Hammerspoon Chooser: the searchable list. The kernel falls back on it, so it is also the host's own presenter.

"use strict"

const { CHOOSER } = require("../core/style.js")

module.exports = (cl) => ({
    name: "chooser", displayName: "Hammerspoon Chooser", version: "0.1.0",
    description: "The plain list with a search field. The launcher uses it when you choose it, and while the Spoon RichChooser is not loaded.",
    categories: ["The Launcher"],
    configuration: CHOOSER, configurationDefaults: { "quickOpen.presenter": "chooser" },
    presenters: {
        chooser: Object.assign(cl.host.presenter, {
            style: () => Object.fromEntries(Object.keys(CHOOSER).map((name) => [name, cl.setting(name)]).filter(([, value]) => value !== undefined)),
        }),
    },
})
