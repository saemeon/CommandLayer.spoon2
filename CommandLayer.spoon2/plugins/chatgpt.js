// ChatGPT: a question opens in the browser. The conversation is there; nothing is shown here.

"use strict"

const { askCommands, askInBrowser, prompts } = require("../lib/ask.js")

const PAGE = "https://chatgpt.com/"

module.exports = (cl) => ({
    name: "chatgpt", displayName: "ChatGPT",
    description: "Asks ChatGPT about the selected text, or what you type. The question opens in the browser, where you are signed in or not. It is part of the page's address, so the browser's history keeps it.",
    links: { ChatGPT: PAGE },
    configuration: { prompts },
    commands: askCommands(cl, { name: "chatgpt", displayName: "ChatGPT", ask: askInBrowser(cl, { displayName: "ChatGPT", page: PAGE, address: `${PAGE}?q=` }) }),
})
