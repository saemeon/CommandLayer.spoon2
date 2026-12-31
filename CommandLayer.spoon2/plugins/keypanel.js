// The Key Panel, drawn by the Spoon KeyPanel through `host/keypanel.js`.

"use strict"

module.exports = (cl) => {
    const presenter = cl.host.presenters.keyPanel
    // The colours are those of the list: one theme for both.
    const style = () => {
        const { theme, lightTheme } = cl.host.presenters.richChooser?.style?.() ?? {}
        return theme ? { theme, lightTheme } : {}
    }
    return {
        name: "keypanel", displayName: "Key Panel",
        description: "Draws a list as tiles, each with a key that runs it. The media controls use it, and keys that you press one after the other. It has the theme of RichChooser. Needs the Spoon KeyPanel, 0.5 or newer; without it the media controls are a list with a search field.",
        presenters: { keyPanel: presenter && Object.assign(presenter, { style }) },
    }
}
