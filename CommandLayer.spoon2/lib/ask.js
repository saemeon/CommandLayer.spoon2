// What the plugins share that pass a question to an AI app: one typed, and one about a selected text.

"use strict"

const OTHER = "Other question…"

const prompts = {
    type: "array", items: { type: "string" },
    default: ["Explain this", "Summarise this in three sentences", "Correct the spelling and grammar, and give only the corrected text", "Translate this into English"],
    description: "The questions that are offered for a selected text.",
}

/**
 * The commands `<name>.askAboutText` and `<name>.ask`. The plugin has the setting `prompts`.
 * @param {any} cl
 * @param {{ name: string, displayName: string, ask: (prompt: string) => any }} app
 */
function askCommands(cl, { name, displayName, ask }) {
    async function askAboutText({ item, prompt }) {
        const text = item?.text ?? (typeof item === "string" ? item : "")
        if (!text.trim()) { cl.alert("No text selected"); return undefined }
        const question = prompt === OTHER ? await cl.executeCommand("quickOpen.input", { placeholder: "What about this text" }) : prompt
        return question ? ask(`${question}\n\n<text>\n${text}\n</text>`) : undefined
    }
    return [
        {
            id: `${name}.askAboutText`, title: "Ask about Selected Text…", category: displayName, icon: { symbol: "sparkles" },
            args: {
                item: { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true },
                prompt: { options: () => [...cl.setting("prompts"), OTHER], placeholder: "What about this text" },
            },
            run: askAboutText,
        },
        {
            id: `${name}.ask`, title: "Ask ${query}", category: displayName, icon: { symbol: "sparkles" }, prefix: `${name} `,
            args: { query: { text: true, placeholder: `Ask ${displayName}` } }, run: ({ query }) => ask(query),
        },
    ]
}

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

module.exports = { askCommands, askInBrowser, prompts }
