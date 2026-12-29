// A short text of the person's own for a command: typed as it is, the command is the first row.

"use strict"

module.exports = (cl) => {
    const told = new Set()
    const problemOnce = (message) => { if (!told.has(message)) { told.add(message); cl.problem(message) } }

    function rows(query) {
        const typed = query.trim().toLowerCase()
        return cl.setting("commands").filter(({ alias }) => alias.trim().toLowerCase() === typed).flatMap(({ alias, command: id, args }) => {
            const command = cl.getCommands().find((each) => each.id === id)
            if (!command) { problemOnce(`aliases.commands: "${alias}": there is no command "${id}"`); return [] }
            const title = (command.title ?? id).replace("${query}", "…")
            return [{
                // The same row as in the list of commands, so it is there once.
                kind: "command", id, ...(args ? { key: `alias:${alias}` } : {}), first: true, command: id, args, when: command.when, icon: command.icon,
                label: command.category ? `${command.category}: ${title}` : title, description: `Alias ${alias}`,
            }]
        })
    }

    return {
        name: "aliases", displayName: "Aliases",
        description: "Gives a command a short text of your own. Typed as it is, the text puts the command first.",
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
