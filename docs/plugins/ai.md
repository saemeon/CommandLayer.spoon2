<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# AI

Asks an AI about the selected text, or what you type. You choose the service: Claude, ChatGPT, Gemini or Perplexity.

[AI](../plugins/README.md#ai) · [Source](../../CommandLayer.spoon2/plugins/ai.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=AI%3A%20)

## Before you start

- Allow [Control of Other Apps](../using.md#permissions) to read the selected text.

<!-- Written by hand from here on. -->

"AI: Ask" asks for a question and passes it on. "Ask about Selected Text…" asks about the selected text, with one of the questions on a list or your own. Typed text that finds nothing can go to an AI too. Both ask Claude, until you [choose another service](#the-service-and-the-questions) or change the list of questions. "Claude: Ask", "ChatGPT: Ask", "Gemini: Ask" and "Perplexity: Ask" each ask that one.

- **Claude** opens in its app with the question filled in, and you send it. Without the app, or with `"claude.openIn": "terminal"`, Claude Code answers in your terminal. **Claude Sessions** lists the sessions of Claude Code that run.
- **ChatGPT** and **Perplexity** open in the browser. The question is part of the address, so the browser's history keeps it, and the page decides whether it waits for you to send it. A question too long for an address is copied, and you paste it.
- **Gemini** takes no question in its address: the question is copied, and you paste it into the page.

## The service and the questions

```json
"ai.service": "chatgpt",
"ai.prompts": ["Explain this", "Find the weak point of this argument"]
```

- `ai.service` is the service that "AI: Ask" and "Ask about Selected Text…" ask: `claude` (default), `chatgpt`, `gemini` or `perplexity`.
- `ai.prompts` are the questions offered for a selected text. Yours replace the shipped ones.
- A key can ask another service: `"command": "ai.askAboutText", "args": { "service": "gemini", "prompt": "Explain this" }`. Without `prompt` it offers the questions. `service` can also be a plugin of your own with a command `<name>.ask`.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Ask about Selected Text… | Asks about the selected text, with one of your questions or a new one. | `ai.askAboutText` |
| Ask… | Asks the service that you chose. | `ai.ask` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `ai.prompts` | a list | The questions that are offered for a selected text. |
| `ai.service` | `"claude"` | The service that gets your questions. Each has its own way to take one, which its plugin describes. |

## What leaves this Mac

Your question and the selected text go to the service that you choose.

## More like this

[ChatGPT](chatgpt.md) · [Claude](claude.md) · [Do What I Say](fm.md) · [Gemini](gemini.md) · [Perplexity](perplexity.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `ai.ask` with `{ query, service }`, `ai.askAboutText` with `{ item, prompt, service }`. It runs `<service>.ask` with `{ query }`, so a plugin with such a command is a service; `service` is that of `ai.service` when it is left out.

<!-- Written by hand up to here. -->
