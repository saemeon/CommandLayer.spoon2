/**
 * ## For keys and plugins of your own
 *
 * - `perplexity.ask` and `gemini.ask`, as `chatgpt`; `askInBrowser` in `lib/ask.js` opens the page.
 */

// Perplexity: a question opens in the browser. The answer is there; nothing is shown here.

"use strict"

const { askCommand, askInBrowser } = require("../lib/ask.js")

const PAGE = "https://www.perplexity.ai/"

module.exports = (cl) => ({
    name: "perplexity", displayName: "Perplexity", version: "0.1.0",
    description: "Asks Perplexity what you type, or what AI asks about a selected text. The question opens in the browser, and stays in the browser's history.",
    categories: ["AI"],
    privacy: "Your question goes to Perplexity, in the address of the page.",
    links: { Perplexity: PAGE },
    commands: [askCommand({ name: "perplexity", displayName: "Perplexity", ask: askInBrowser(cl, { displayName: "Perplexity", page: PAGE, address: `${PAGE}search?q=` }) })],
})
