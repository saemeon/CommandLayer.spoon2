// The Key Panel, drawn by the Spoon KeyPanel through `host/keypanel.js`.

"use strict"

module.exports = (cl) => ({
    name: "keypanel", displayName: "Key Panel",
    description: "Draws a list as tiles, each with a key that runs it. Home, the media controls and the window controls use it. Needs the Spoon KeyPanel; without it they are lists with a search field.",
    presenters: { keyPanel: cl.host.presenters.keyPanel },
})
