// The Key Panel, drawn by the Spoon KeyPanel through `host/keypanel.js`.

"use strict"

module.exports = (cl) => ({
    name: "keypanel", displayName: "Key Panel",
    description: "Draws a list as tiles, each with a key that runs it. The media controls use it, and keys that you press one after the other. It has the theme of the list. Needs the Spoon KeyPanel, 0.5 or newer; without it the media controls are a list with a search field.",
    presenters: { keyPanel: cl.host.presenters.keyPanel },
})
