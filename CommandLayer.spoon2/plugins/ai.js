/**
 * `AI: Ask` asks for a question and passes it on to an AI. `Ask about Selected Text…` asks about the selected text, with a question from a list or one of your own. A text that finds nothing in the launcher can go to the AI too. All three ask Claude by default. You can [choose another service and other questions](#the-service-and-the-questions). `Claude: Ask`, `ChatGPT: Ask`, `Gemini: Ask` and `Perplexity: Ask` always ask their own service.
 *
 * ```launcher
 * # A question about the selected text is picked from a list
 * type ask about
 * press return
 * press down
 * ```
 *
 * - **Claude** opens in its app with the question filled in, and you send it. Without the app, or with `"claude.openIn": "terminal"`, Claude Code answers in your terminal. **Claude Sessions** lists the sessions of Claude Code that run.
 * - **ChatGPT** and **Perplexity** open in the browser. The question is part of the address, so the browser's history keeps it, and the page decides whether it waits for you to send it. A question too long for an address is copied, and you paste it.
 * - **Gemini** takes no question in its address: the question is copied, and you paste it into the page.
 *
 * ## The service and the questions
 *
 * ```json
 * "ai.service": "chatgpt",
 * "ai.prompts": ["Explain this", "Find the weak point of this argument"]
 * ```
 *
 * - `ai.service` is the service that `AI: Ask` and `Ask about Selected Text…` ask: `claude` (default), `chatgpt`, `gemini` or `perplexity`.
 * - `ai.prompts` are the questions offered for a selected text. Yours replace the shipped ones.
 * - A key can ask another service: `"command": "ai.askAboutText", "args": { "service": "gemini", "prompt": "Explain this" }`. Without `prompt` it offers the questions. `service` can also be a plugin of your own with a command `<name>.ask`.
 *
 * ## For keys and plugins of your own
 *
 * - `ai.ask` with `{ query, service }`, `ai.askAboutText` with `{ item, prompt, service }`. It runs `<service>.ask` with `{ query }`, so a plugin with such a command is a service; `service` is that of `ai.service` when it is left out.
 */

// AI: a question, typed or about a selected text, goes to the service that the person chose. Each
// service is a plugin of its own, whose command `<name>.ask` takes the question.

"use strict"

const OTHER = "Other question…"
const SERVICES = { claude: "Claude", chatgpt: "ChatGPT", gemini: "Gemini", perplexity: "Perplexity" }

module.exports = (cl) => {
    // `service` is given by a key that asks another service than the one in the settings.
    function ask(question, service = cl.setting("service")) {
        const command = `${service}.ask`
        if (!cl.getCommands().some(({ id }) => id === command)) { cl.alert(`${SERVICES[service] ?? service} cannot be asked: its plugin is switched off or not there`); return undefined }
        return cl.executeCommand(command, { query: question })
    }

    async function askAboutText({ item, prompt, service }) {
        const text = item?.text ?? (typeof item === "string" ? item : "")
        if (!text.trim()) { cl.alert("No text selected"); return undefined }
        const question = prompt === OTHER ? await cl.executeCommand("quickOpen.input", { placeholder: "What about this text" }) : prompt
        return question ? ask(`${question}\n\n<text>\n${text}\n</text>`, service) : undefined
    }

    return {
        name: "ai", displayName: "AI", version: "0.1.0",
        description: "Asks an AI about the selected text, or what you type. You choose the service: Claude, ChatGPT, Gemini or Perplexity.",
        categories: ["AI"],
        permissions: { "Control of Other Apps": "to read the selected text" },
        privacy: "Your question and the selected text go to the service that you choose.",
        configuration: {
            service: {
                type: "string", default: "claude", enum: Object.keys(SERVICES), enumItemLabels: Object.values(SERVICES),
                description: "The service that gets your questions. Each has its own way to take one, which its plugin describes.",
            },
            prompts: {
                type: "array", items: { type: "string" },
                default: ["Explain this", "Summarize this in three sentences", "Correct the spelling and grammar, and give only the corrected text", "Translate this into English"],
                description: "The questions that are offered for a selected text.",
            },
        },
        commands: [
            {
                id: "ai.askAboutText", title: "Ask about Selected Text…", description: "Asks about the selected text, with one of your questions or a new one.", category: "AI", icon: { symbol: "sparkles" },
                args: {
                    item: { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true },
                    prompt: { options: () => [...cl.setting("prompts"), OTHER], placeholder: "What about this text" },
                },
                run: askAboutText,
            },
            {
                id: "ai.ask", title: "Ask ${query}", description: "Asks the service that you chose.", category: "AI", icon: { symbol: "sparkles" },
                args: { query: { text: true, placeholder: "Ask an AI" } }, run: ({ query, service }) => ask(query, service),
            },
        ],
    }
}
