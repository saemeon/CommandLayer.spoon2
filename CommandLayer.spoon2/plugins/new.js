/**
 * ```launcher
 * # All that makes something new is in one list
 * type new
 * press return
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - The list **New**. A command joins it by a title that starts with "New", or by the keyword `new`; rows join by naming the picker.
 */

// What makes something new, from every plugin, in one list. A command is in it when its title
// starts with "New" or "new" is one of its keywords, so a plugin says so itself and is not named here.

"use strict"

const startsWithNew = ({ title }) => /^new\b/i.test(title)
const isNew = (command) => Boolean(command.title) && command.palette !== false && (startsWithNew(command) || [command.keywords].flat().includes("new"))

module.exports = (cl) => {
    // Two plugins can have a "New Note", so each row names its category.
    const row = ({ id, title, category, icon, keywords, when }) => ({
        kind: "command", id, command: id, label: title.replace("${query}", "…"), description: category, icon, when,
        keywords: [category, ...[keywords].flat(), id].filter(Boolean),
    })

    // "New File…" before "New File from Template…".
    const name = ({ title }) => title.replace(/…$/, "")
    const rows = () => cl.getCommands().filter(isNew)
        .sort((a, b) => Number(startsWithNew(b)) - Number(startsWithNew(a)) || name(a).localeCompare(name(b))).map(row)

    return {
        name: "new", displayName: "New", version: "0.1.0",
        description: "One list of all that makes something new: a file, a folder, a note, a task, a browser tab. The commands come from the other plugins.",
        categories: ["Files and Folders"],
        sources: { "new.commands": { mode: "list", kinds: ["command"], rows } },
        pickers: [{ name: "new", description: "Every command that makes something new, and your templates for files.", title: "New", placeholder: "What to make", sources: ["new.commands"], empty: "Nothing new of that name" }],
    }
}
