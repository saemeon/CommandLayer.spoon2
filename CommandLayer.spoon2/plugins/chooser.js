// The Hammerspoon Chooser: the searchable list. The kernel falls back on it, so it is also the host's own presenter.

"use strict"

const { CHOOSER } = require("../core/style.js")

module.exports = (cl) => ({
    name: "chooser", displayName: "Hammerspoon Chooser",
    description: "The plain list with a search field. The launcher uses it when you choose it, and while the Spoon RichChooser is not loaded.",
    categories: ["The Launcher"],
    configuration: CHOOSER, configurationDefaults: { "quickOpen.presenter": "chooser" },
    presenters: {
        chooser: Object.assign(cl.host.presenter, {
            style: () => Object.fromEntries(Object.keys(CHOOSER).map((name) => [name, cl.setting(name)]).filter(([, value]) => value !== undefined)),
        }),
    },
})
