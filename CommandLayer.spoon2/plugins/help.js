// `?`: every prefix there is and what it opens, as VS Code's Quick Open has it. Built from
// what is registered, so a picker of settings.json is listed too. The entry picker shows the
// pickers as well once something is typed, so that "wind" finds the windows without `?`.

"use strict"

module.exports = (cl) => {
    const row = (id, prefix, label, icon, when) => ({
        kind: "picker", id, label, icon, when,
        // In quotes, so that the space a word needs after it is seen.
        description: `type '${prefix}'`,
        keywords: [prefix.trim()],
        command: "quickOpen", args: { query: prefix },
    })

    // Most pickers have no title; the text of their field says what they are for.
    const pickerRow = (picker) => row(picker.name, picker.prefix, picker.title || picker.placeholder || picker.name, { symbol: "magnifyingglass" })

    // The lists of a plugin whose program is missing come last and say so.
    function pickerRows() {
        const missing = new Map(cl.getPlugins().filter((each) => each.requires && !each.requires.optional && !each.requires.installed).map((each) => [each.name, each.requires.name]))
        const lists = cl.getPickers().filter((picker) => picker.prefix && picker.name !== "help")
        return [
            ...lists.filter((picker) => !missing.has(picker.plugin)).map(pickerRow),
            ...lists.filter((picker) => missing.has(picker.plugin)).map((picker) => ({ ...pickerRow(picker), description: `${missing.get(picker.plugin)} is not installed` })),
        ]
    }

    function commandRow(command) {
        const title = command.title.replace("${query}", "…")
        return row(command.id, command.prefix, command.category ? `${command.category}: ${title}` : title, command.icon, command.when)
    }

    return {
        name: "help", displayName: "Help",
        description: "Lists every prefix and the list it opens. Type ? in the launcher to see them.",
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
        pickers: [{ name: "help", description: "The prefixes of all lists and what each opens.", title: "Help", prefix: "?", placeholder: "Choose a way to search", sources: ["help"], empty: "No matching prefix" }],
    }
}
