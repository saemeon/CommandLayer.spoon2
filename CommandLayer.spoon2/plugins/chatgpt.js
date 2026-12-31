// ChatGPT: a question opens in the browser. The conversation is there; nothing is shown here.

"use strict"

const { askCommands, prompts } = require("../lib/ask.js")

const PAGE = "https://chatgpt.com/"
// A server refuses an address that is much longer. OpenAI names no limit.
const URL_MAX = 8000

module.exports = (cl) => {
    const open = (url) => cl.executeCommand("browser.open", { page: { kind: "url", id: url, url, label: "ChatGPT" } })

    async function ask(prompt) {
        const url = `${PAGE}?q=${encodeURIComponent(prompt)}`
        if (url.length <= URL_MAX) return open(url)
        await cl.executeCommand("system.copy", { text: prompt })
        cl.alert("The question is too long for a link, so it is copied. Paste it into ChatGPT")
        return open(PAGE)
    }

    return {
        name: "chatgpt", displayName: "ChatGPT",
        description: "Asks ChatGPT about the selected text, or what you type. The question opens in the browser, where you are signed in or not. It is part of the page's address, so the browser's history keeps it.",
        links: { ChatGPT: PAGE },
        configuration: { prompts },
        commands: askCommands(cl, { name: "chatgpt", displayName: "ChatGPT", ask }),
    }
}
