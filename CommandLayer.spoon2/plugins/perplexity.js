// Perplexity: a question opens in the browser. The answer is there; nothing is shown here.

"use strict"

const { askCommands, askInBrowser, prompts } = require("../lib/ask.js")

const PAGE = "https://www.perplexity.ai/"

module.exports = (cl) => ({
    name: "perplexity", displayName: "Perplexity",
    description: "Asks Perplexity about the selected text, or what you type. The question opens in the browser, and stays in the browser's history.",
    links: { Perplexity: PAGE },
    configuration: { prompts },
    commands: askCommands(cl, { name: "perplexity", displayName: "Perplexity", ask: askInBrowser(cl, { displayName: "Perplexity", page: PAGE, address: `${PAGE}search?q=` }) }),
})
