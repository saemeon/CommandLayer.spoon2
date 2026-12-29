// The Key Guide, drawn by `host/keypanel.js`.

"use strict"

module.exports = (cl) => ({
    name: "keyguide", displayName: "Key Guide",
    description: "Draws small tiles at the lower edge of the screen, for the keys that can follow a key.",
    presenters: { keyGuide: cl.host.presenters.keyGuide },
})
