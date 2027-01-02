/**
 * Without the Spoon RichChooser, this plugin draws the list. It has settings of its own:
 *
 * ```json
 * "chooser.width": 0.5,
 * "chooser.visibleRows": 12,
 * "chooser.textSize": 15
 * ```
 *
 * - `chooser.width` is a share of the screen (0.4). The others are `chooser.subTextSize`, `chooser.querySize`, `chooser.queryColor` and `chooser.placeholderColor`.
 *
 * ## For keys and plugins of your own
 *
 * - The presenters `chooser`; `richChooser` and `grid`; `keyPanel`. Each of the last two plugins needs its Spoon.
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
