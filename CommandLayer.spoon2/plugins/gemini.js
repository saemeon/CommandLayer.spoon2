// Gemini: its page opens in the browser with the question copied, as its address takes none.

"use strict"

const { askCommands, askInBrowser, prompts } = require("../lib/ask.js")

const PAGE = "https://gemini.google.com/app"

module.exports = (cl) => ({
    name: "gemini", displayName: "Gemini",
    description: "Asks Gemini about the selected text, or what you type. Gemini takes no question from another app, so the question is copied and Gemini's page opens in the browser. Paste it there.",
    links: { Gemini: PAGE },
    configuration: { prompts },
    commands: askCommands(cl, { name: "gemini", displayName: "Gemini", ask: askInBrowser(cl, { displayName: "Gemini", page: PAGE }) }),
})
