// `?`: every prefix there is and what it opens, as VS Code's Quick Open has it. Built from
// what is registered, so a picker of settings.json is listed too.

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

    function commandRow(command) {
        const title = command.title.replace("${query}", "…")
        return row(command.id, command.prefix, command.category ? `${command.category}: ${title}` : title, command.icon, command.when)
    }

    return {
        name: "help",
        sources: {
            help: {
                mode: "list",
                rows: () => [
                    ...cl.getPickers().filter((picker) => picker.prefix && picker.name !== "help").map(pickerRow),
                    ...cl.getCommands().filter((command) => command.prefix && command.title).map(commandRow),
                ],
            },
        },
        pickers: [{ name: "help", title: "Help", prefix: "?", placeholder: "Choose a way to search", sources: ["help"], empty: "No matching prefix" }],
    }
}
