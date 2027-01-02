/**
 * ## For keys and plugins of your own
 *
 * - `perplexity.ask` and `gemini.ask`, as `chatgpt`; `askInBrowser` in `lib/ask.js` opens the page.
 */

// Gemini: its page opens in the browser with the question copied, as its address takes none.

"use strict"

const { askCommand, askInBrowser } = require("../lib/ask.js")

const PAGE = "https://gemini.google.com/app"

module.exports = (cl) => ({
    name: "gemini", displayName: "Gemini", version: "0.1.0",
    description: "Asks Gemini what you type, or what AI asks about a selected text. Gemini takes no question from another app, so the question is copied and Gemini's page opens in the browser. Paste it there.",
    categories: ["AI"],
    privacy: "Your question goes to Google once you paste and send it.",
    links: { Gemini: PAGE },
    commands: [askCommand({ name: "gemini", displayName: "Gemini", ask: askInBrowser(cl, { displayName: "Gemini", page: PAGE }) })],
})
