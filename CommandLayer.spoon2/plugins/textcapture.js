/**
 * With `Copy Text from Screen` you draw an area, or press space for a window, and its text is copied, also from a picture or a video.
 *
 * ## Before you start
 *
 * Load the Spoon [TextCapture](https://github.com/hugoh/TextCapture.spoon2), by hugoh, in your `init.js`:
 *
 * ```js
 * hs.spoons.use("TextCapture", { source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip" })
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - `textcapture.capture`.
 */

// The text in an area of the screen, copied. The Spoon TextCapture does all of it and says how it went.

"use strict"

const SPOON = "TextCapture"

module.exports = (cl) => ({
    name: "textcapture", displayName: "Text from Screen", version: "0.1.0",
    description: "Copies the text in an area of the screen that you select, also from a picture or a video. It is read on this Mac. Needs the Spoon TextCapture and the permission Screen Recording.",
    categories: ["Text", "The Mac"],
    permissions: { "Screen Recording": "to read the area that you select" },
    privacy: "Nothing. The text is read on this Mac.",
    links: { TextCapture: "https://github.com/hugoh/TextCapture.spoon2" },
    requires: ["textCaptureLoaded"],
    context: {
        textCaptureLoaded: {
            title: "Spoon TextCapture", instant: true, get: () => Boolean(cl.host.spoons?.list().some(({ name }) => name === SPOON)),
            hint: 'Load it in your init.js: hs.spoons.use("TextCapture", { source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip" }).',
        },
    },
    commands: [{
        id: "textcapture.capture", title: "Copy Text from Screen", description: "Copies the text in an area that you draw.", category: "Text", keywords: ["ocr", "capture", "recognise", "screenshot"], icon: { symbol: "text.viewfinder" },
        run: async () => { await cl.host.spoons.call(SPOON, "capture", []).value },
    }],
})
