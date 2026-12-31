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

module.exports = { askCommands, prompts }
