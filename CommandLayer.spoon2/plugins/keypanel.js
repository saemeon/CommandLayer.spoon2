// The Key Panel, drawn by `host/keypanel.js`.

"use strict"

module.exports = (cl) => ({
    name: "keypanel", displayName: "Key Panel",
    description: "Draws a list as tiles, each on one key.",
    presenters: { keyPanel: cl.host.presenters.keyPanel },
})
