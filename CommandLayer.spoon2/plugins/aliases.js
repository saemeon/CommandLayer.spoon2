/**
 * Press `cmd+k` on a command and pick `Configure Command`. The settings window opens at the command: type the alias in its row. An app has its alias on the page Applications. `Add Search Words…`, also under `cmd+k`, adds more words that find a row.
 *
 * ```launcher
 * # The alias ff stands for Firefox, so Firefox comes first
 * type ff
 * ```
 *
 * - Type the beginning of an alias, and its row is among those found.
 * - Type a text after the alias, and the command gets it. If `tr` stands for `Translate…`, `tr hello` translates "hello". With the alias of a list, the text searches the list. A command that takes no text is not found this way.
 * - If an alias is also the [prefix](../configure/lists.md) of a list, the prefix counts.
 *
 * ## Changelog
 *
 * - 0.2.0 (2027-01-02): Text after an alias goes to its command. The beginning of an alias finds its row too.
 * - 0.1.1 (2027-01-02): `Add Search Words…` is no longer offered for a text that finds nothing.
 *
 * ## For keys and plugins of your own
 *
 * - The setting `aliases.commands`, `[{ alias, command, args }]`.
 */

// A short text of the person's own for a command or an app: typed as it is, that is the first row.

"use strict"

const { rowFor } = require("../lib/whatruns.js")

module.exports = (cl) => {
    const told = new Set()
    const problemOnce = (message) => { if (!told.has(message)) { told.add(message); cl.problem(message) } }

    // The same row as in its own list, so it is there once.
    function rowOf({ alias, command, args }) {
        const row = rowFor(cl, { command, args }, `alias:${alias}`)
        if (!row) problemOnce(`aliases.commands: "${alias}": there is no command "${command}"`)
        return row && { ...row, description: `Alias ${alias}` }
    }

    // The row with the text that was typed after its alias: for its command, or to search its list with. None when it takes no text.
    function withText(row, text) {
        const label = row.label.includes("…") ? row.label.replace(/\s?…/, () => ` ${text}`) : `${row.label} ${text}`
        if (row.picker) return { ...row, label, picker: undefined, command: "quickOpen", args: { picker: row.picker, query: text } }
        if (row.command === "quickOpen") return { ...row, label, args: { query: row.args.query + text } }
        const takes = Object.entries(cl.getCommands().find(({ id }) => id === row.command)?.args ?? {}).some(([name, spec]) => spec.text && !(name in (row.args ?? {})))
        return takes ? { ...row, label, sent: text } : null
    }

    function rows(query) {
        const typed = query.trim()
        return cl.setting("commands").flatMap((entry) => {
            const alias = entry.alias.trim()
            const rest = typed.slice(alias.length)
            if (!alias || typed.slice(0, alias.length).toLowerCase() !== alias.toLowerCase() || (rest && !/^\s/.test(rest))) return []
            const row = rowOf(entry)
            const found = row && rest ? withText(row, rest.trim()) : row
            return found ? [{ ...found, first: true }] : []
        })
    }

    // For the beginning of an alias: the same rows once more, with the alias as a word that finds them.
    const wordRows = () => cl.setting("commands").flatMap((entry) => {
        const row = rowOf(entry)
        return row ? [{ ...row, keywords: [entry.alias], when: row.when ? `(${row.when}) && hasQuery` : "hasQuery" }] : []
    })

    // The person's groups of synonyms, with the row's title as the first word of one.
    const wordsOf = (text) => text.split(",").map((word) => word.trim()).filter(Boolean)
    async function addWords({ row, words }) {
        const title = row.label.split(",")[0].trim()
        const groups = cl.setting("quickOpen.synonyms")
        const isIts = (group) => wordsOf(group)[0]?.toLowerCase() === title.toLowerCase()
        const all = [...new Set([...wordsOf(groups.find(isIts) ?? title), ...wordsOf(words)])].join(", ")
        await cl.executeCommand("settingswindow.set", { key: "quickOpen.synonyms", value: [...groups.filter((group) => !isIts(group)), all] })
        cl.alert(`Found by ${wordsOf(words).join(", ")} too: ${title}`)
    }

    return {
        name: "aliases", displayName: "Aliases", version: "0.2.0",
        description: "Gives an app or a command a short name of yours, such as ff for Firefox. Type it, and that row comes first. A text after it goes to the command. You can also add more words that a row is found by.",
        categories: ["The Launcher"],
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
        commands: [{
            id: "aliases.addSearchWords", title: "Add Search Words…", description: "Adds words that a row is found by, beside its name.", category: "Search", icon: { symbol: "text.magnifyingglass" }, palette: false,
            // For the command too: a text that finds nothing is offered to the commands that take one, and this one needs a row.
            when: "hasTitle",
            args: { row: { when: "hasTitle" }, words: { text: true, placeholder: "Words that find it, such as task manager, cpu" } }, run: addWords,
        }],
        context: { hasTitle: { item: true, get: (ctx, item) => typeof item.label === "string" && item.label !== "" && Boolean(item.command || item.picker) } },
        sources: { aliases: { mode: "search", pickers: ["root", "commands"], rows }, "aliases.words": { mode: "list", pickers: ["root", "commands"], rows: wordRows } },
    }
}
