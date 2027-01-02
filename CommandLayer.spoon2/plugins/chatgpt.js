/**
 * ```launcher
 * # A question that finds nothing in the launcher can go to ChatGPT
 * type why is the sky blue
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - `chatgpt.ask` with `{ query }`; both this and `claude` have it from `lib/ask.js`.
 */

// ChatGPT: a question opens in the browser. The conversation is there; nothing is shown here.

"use strict"

const { askCommand, askInBrowser } = require("../lib/ask.js")

const PAGE = "https://chatgpt.com/"

module.exports = (cl) => ({
    name: "chatgpt", displayName: "ChatGPT", version: "0.1.0",
    description: "Asks ChatGPT what you type, or what AI asks about a selected text. The question opens in the browser, and stays in the browser's history.",
    categories: ["AI"],
    privacy: "Your question goes to OpenAI, in the address of the page.",
    links: { ChatGPT: PAGE },
    commands: [askCommand({ name: "chatgpt", displayName: "ChatGPT", ask: askInBrowser(cl, { displayName: "ChatGPT", page: PAGE, address: `${PAGE}?q=` }) })],
})
