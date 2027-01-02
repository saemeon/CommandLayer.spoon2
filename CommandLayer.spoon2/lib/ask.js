// What the plugins share that pass a question to an AI app.

"use strict"

/**
 * The command `<name>.ask`, which the plugin `ai` runs for the service that the person chose.
 * @param {{ name: string, displayName: string, ask: (prompt: string) => any }} app
 */
const askCommand = ({ name, displayName, ask }) => ({
    id: `${name}.ask`, title: "Ask ${query}", category: displayName, icon: { symbol: "sparkles" },
    args: { query: { text: true, placeholder: `Ask ${displayName}` } }, run: ({ query }) => ask(query),
})

// A server refuses an address that is much longer. No service names a limit.
const URL_MAX = 8000

/**
 * An `ask` that opens the page of an AI app in the browser, with the question in its address. A question that
 * the address cannot take is copied, and the person is told to paste it.
 * @param {any} cl
 * @param {{ displayName: string, page: string, address?: string }} app `address`: what the encoded question is
 *   added to; without one the page takes no question
 * @returns {(prompt: string) => Promise<any>}
 */
function askInBrowser(cl, { displayName, page, address }) {
    const open = (url) => cl.executeCommand("browser.open", { page: { kind: "url", id: url, url, label: displayName } })
    return async (prompt) => {
        const url = address && `${address}${encodeURIComponent(prompt)}`
        if (url && url.length <= URL_MAX) return open(url)
        await cl.executeCommand("system.copy", { text: prompt })
        cl.alert(`${address ? "The question is too long for a link, so it is copied" : "The question is copied"}. Paste it into ${displayName}`)
        return open(page)
    }
}

module.exports = { askCommand, askInBrowser }
