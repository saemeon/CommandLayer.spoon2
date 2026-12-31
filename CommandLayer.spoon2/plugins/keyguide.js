// The Key Guide, drawn by the Spoon KeyPanel through `host/keypanel.js`.

"use strict"

module.exports = (cl) => ({
    name: "keyguide", displayName: "Key Guide",
    description: "Shows which keys can follow, after the first key of a sequence. Draws them as small tiles at the lower edge of the screen. Needs the Spoon KeyPanel; without it they are a list with a search field.",
    presenters: { keyGuide: cl.host.presenters.keyGuide },
})
