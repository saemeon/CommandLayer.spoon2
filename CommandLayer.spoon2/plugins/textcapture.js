// The text in an area of the screen, copied. The Spoon TextCapture does all of it and says how it went.

"use strict"

const SPOON = "TextCapture"

module.exports = (cl) => ({
    name: "textcapture", displayName: "TextCapture",
    description: "Copies the text in an area of the screen that you select, also from a picture or a video. The Spoon TextCapture reads it, on this Mac.",
    links: { TextCapture: "https://github.com/hugoh/TextCapture.spoon2" },
    requires: ["textCaptureLoaded"],
    context: {
        textCaptureLoaded: {
            title: "The Spoon TextCapture", instant: true, get: () => Boolean(cl.host.spoons?.list().some(({ name }) => name === SPOON)),
            hint: 'Load it in your init.js: hs.spoons.use("TextCapture", { source: "https://github.com/hugoh/TextCapture.spoon2/releases/latest/download/TextCapture.spoon2.zip" }).',
        },
    },
    commands: [{
        id: "textcapture.capture", title: "Copy Text from Screen", category: "Text", keywords: ["ocr", "capture", "recognise", "screenshot"], icon: { symbol: "text.viewfinder" },
        run: async () => { await cl.host.spoons.call(SPOON, "capture", []).value },
    }],
})
