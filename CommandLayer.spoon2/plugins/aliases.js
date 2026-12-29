// A short text of the person's own for a command or an app: typed as it is, that is the first row.

"use strict"

const { rowFor } = require("../lib/whatruns.js")

module.exports = (cl) => {
    const told = new Set()
    const problemOnce = (message) => { if (!told.has(message)) { told.add(message); cl.problem(message) } }

    function rows(query) {
        const typed = query.trim().toLowerCase()
        return cl.setting("commands").filter(({ alias }) => alias.trim().toLowerCase() === typed).flatMap(({ alias, command, args }) => {
            // The same row as in its own list, so it is there once.
            const row = rowFor(cl, { command, args }, `alias:${alias}`)
            if (!row) problemOnce(`aliases.commands: "${alias}": there is no command "${command}"`)
            return row ? [{ ...row, first: true, description: `Alias ${alias}` }] : []
        })
    }

    return {
        name: "aliases", displayName: "Aliases",
        description: "Gives a command or an app a short text of your own. Typed as it is, the text puts it first.",
        configuration: {
            commands: {
                category: "Search", type: "array", default: [], description: "Your aliases, such as lh for Left Half.",
                items: {
                    type: "object", additionalProperties: false, required: ["alias", "command"],
                    properties: {
                        alias: { type: "string", description: "What you type." },
                        command: { type: "string", format: "command", description: "The command it finds." },
                        args: { type: "object", description: "Arguments for the command." },
                    },
                },
            },
        },
        sources: { aliases: { mode: "search", pickers: ["root", "commands"], rows } },
    }
}
