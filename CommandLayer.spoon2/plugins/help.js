/**
 * ```launcher
 * # A question mark shows every list, with its prefix if it has one
 * type ?
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `picker`.
 * - The `?` picker; its rows run `quickOpen` with `{ query }`; the entry picker shows the pickers among them once something is typed.
 */

// `?`: every list there is, with its prefix when it has one, as VS Code's Quick Open has it. Built
// from what is registered, so a picker of settings.json is listed too. The entry picker shows the
// pickers as well once something is typed, so that "wind" finds the windows.

"use strict"

module.exports = (cl) => {
    const row = (id, prefix, label, icon, when) => ({
        kind: "picker", id, label, icon, when,
        // In quotes, so that the space a word needs after it is seen.
        description: `type '${prefix}'`,
        keywords: [prefix.trim()],
        command: "quickOpen", args: { query: prefix },
    })

    // Without a title, the text of the field says what a picker is for.
    const pickerRow = (picker) => {
        const label = picker.title || picker.placeholder || picker.name
        const icon = { symbol: "magnifyingglass" }
        const shown = picker.prefix ? row(picker.name, picker.prefix, label, icon) : { kind: "picker", id: picker.name, label, icon, description: picker.description, picker: picker.name }
        return { ...shown, keywords: [...(shown.keywords ?? []), ...(picker.keywords ?? [])] }
    }

    // The lists of a plugin whose program is missing come last and say so.
    function pickerRows() {
        const missing = new Map(cl.getPlugins().flatMap((each) => each.requires.filter(({ met, optional }) => !met && !optional).slice(0, 1).map(({ title }) => [each.name, title])))
        const lists = cl.getPickers().filter((picker) => (picker.prefix || picker.palette !== false) && !["help", cl.setting("quickOpen.defaultPicker")].includes(picker.name))
        return [
            ...lists.filter((picker) => !missing.has(picker.plugin)).map(pickerRow),
            ...lists.filter((picker) => missing.has(picker.plugin)).map((picker) => ({ ...pickerRow(picker), description: `Needs ${missing.get(picker.plugin)}` })),
        ]
    }

    function commandRow(command) {
        const title = command.title.replace("${query}", "…")
        return row(command.id, command.prefix, command.category ? `${command.category}: ${title}` : title, command.icon, command.when)
    }

    return {
        name: "help", displayName: "Help", version: "0.1.0",
        description: "Shows every list of the launcher, with its prefix if it has one. Type ? to open it.",
        categories: ["The Launcher"],
        sources: {
            help: {
                mode: "list",
                rows: () => [
                    ...pickerRows(),
                    ...cl.getCommands().filter((command) => command.prefix && command.title).map(commandRow),
                ],
            },
            // A command with a prefix is left out: it is a row of the entry picker already.
            "help.pickers": {
                mode: "list", pickers: ["root"],
                rows: () => pickerRows().map((item) => ({ ...item, when: "hasQuery" })),
            },
        },
        pickers: [{ name: "help", description: "All lists, with the prefix of those that have one.", title: "Help", prefix: "?", placeholder: "Choose a list", sources: ["help"], empty: "No matching list" }],
    }
}
