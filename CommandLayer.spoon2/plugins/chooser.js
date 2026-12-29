// The Hammerspoon Chooser: the searchable list. The kernel falls back on it, so it is also the host's own presenter.

"use strict"

const { CHOOSER } = require("../core/style.js")

module.exports = (cl) => ({
    name: "chooser", displayName: "Hammerspoon Chooser",
    description: "Draws a list with a search field. The launcher uses it unless a list or a setting names another presenter.",
    configuration: CHOOSER,
    presenters: {
        chooser: Object.assign(cl.host.presenter, {
            style: () => Object.fromEntries(Object.keys(CHOOSER).map((name) => [name, cl.setting(name)]).filter(([, value]) => value !== undefined)),
        }),
    },
})
