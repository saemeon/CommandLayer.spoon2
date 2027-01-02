/**
 * - Tiles need version 0.5 of the Spoon or newer. A list of commands becomes tiles with `"presenter": "keyPanel"`: see [Lists of commands](../configure/lists.md#lists-of-commands).
 * - They have the theme of [the list](richchooser.md): `richchooser.theme` and `richchooser.lightTheme`. The display of [Voice](voice.md) has it too, with VoiceInput 0.2 or newer.
 *
 * ## For keys and plugins of your own
 *
 * - The presenters `chooser`; `richChooser` and `grid`; `keyPanel`. Each of the last two plugins needs its Spoon.
 */

// The Key Panel, drawn by the Spoon KeyPanel through `host/keypanel.js`.

"use strict"

module.exports = (cl) => ({
    name: "keypanel", displayName: "Key Panel", version: "0.1.0",
    description: "Shows a list as tiles, each with a key that runs it, such as the media controls and the next keys of a key sequence. Without the Spoon KeyPanel, the media controls are an ordinary list.",
    categories: ["The Launcher"],
    configurationDefaults: { "quickOpen.guidePresenter": "keyPanel" },
    links: { KeyPanel: "https://github.com/saemeon/Spoons2#keypanel" },
    context: {
        keyPanelLoaded: {
            title: "Spoon KeyPanel", instant: true, get: () => Boolean(cl.host.presenters.keyPanel?.isAvailable?.()),
            hint: 'Load it in your init.js: hs.spoons.use("KeyPanel", { source: "saemeon/Spoons2" }). It has to be 0.5 or newer.',
        },
    },
    presenters: { keyPanel: cl.host.presenters.keyPanel },
})
