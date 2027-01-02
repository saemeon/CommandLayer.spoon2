/**
 * ## For keys and plugins of your own
 *
 * - `rerun.last`, `rerun.recent`; the latest 20 picks with their arguments, in memory only.
 */

// A command picked before, run again with the arguments it had: the same branch checked out,
// the same window moved, without answering again.

"use strict"

const LIMIT = 20
const NOTHING = "Nothing has been run yet"

const WITHOUT_HISTORY = "quickOpen.acceptWithoutHistory"

const isItem = (value) => typeof value === "object" && value !== null && !Array.isArray(value)

/**
 * Says whether running a command again can be meant. What moves in the launcher itself, and
 * the commands of this plugin, never are.
 * @param {string} id
 * @returns {boolean}
 */
const replayable = (id) => !id.startsWith("quickOpen") && !id.startsWith("rerun.")

/**
 * Gives a text that is the same for the same argument. An item is known by its kind and id,
 * since a description or a window's title changes while the item stays the same one.
 * @param {any} value
 * @returns {string}
 */
function identity(value) {
    if (Array.isArray(value)) return `[${value.map(identity).join()}]`
    if (!isItem(value)) return JSON.stringify(value) ?? "undefined"
    const own = value.key ?? value.id
    // Finder's selection of several files carries the id of the first, and all of them in `paths`.
    if (own !== undefined) return JSON.stringify([value.kind ?? null, own, value.paths ?? null])
    return `{${Object.keys(value).sort().map((name) => `${JSON.stringify(name)}:${identity(value[name])}`).join()}}`
}

// One argument in short: an item by its label, a text as it is, nothing for a switch.
function shown(value) {
    if (Array.isArray(value)) return value.map(shown).filter(Boolean).join(" ")
    if (isItem(value)) return shown(value.label ?? value.name ?? value.title ?? value.path ?? value.id)
    return typeof value === "string" || typeof value === "number" ? String(value).replace(/\s+/g, " ").trim() : ""
}

const summary = (args) => Object.values(args).map(shown).filter(Boolean).join(" · ")

function plugin(cl) {
    // Latest first. In memory only: an argument can be a window or a process, which means
    // nothing after a restart, or a text that is nobody's business on disk.
    let recent = []

    function picked({ command, args }) {
        // An action on a row that leaves nothing behind has that row, with its text, as an argument.
        if (!replayable(command) || Object.values(args).flat().some((value) => value?.command === WITHOUT_HISTORY)) return
        const key = `${command} ${identity(args)}`
        recent = [{ key, command, args: { ...args } }, ...recent.filter((entry) => entry.key !== key)].slice(0, LIMIT)
    }

    function rerun(entry) {
        if (!entry) { cl.alert(NOTHING); return undefined }
        return cl.executeCommand(entry.command, { ...entry.args })
    }

    function nameOf(id) {
        const command = cl.getCommands().find((each) => each.id === id)
        if (!command?.title) return id
        const title = command.title.replace("${query}", "…")
        return command.category ? `${command.category}: ${title}` : title
    }

    function rows() {
        if (recent.length === 0) return [{ label: NOTHING, enabled: false, alwaysShow: true }]
        return recent.map((entry) => {
            const description = summary(entry.args)
            return {
                key: entry.key, label: nameOf(entry.command), description, value: entry,
                // The description is not matched, and it is what tells two rows of one command apart.
                keywords: [description.slice(0, 160)],
                icon: { symbol: "clock.arrow.circlepath" },
            }
        })
    }

    return {
        name: "rerun", displayName: "Run Again", version: "0.1.0",
        description: "Runs an earlier command again with the same choices, for example the same branch or window. Repeats the last one, or lets you pick.",
        categories: ["The Launcher"],
        commands: [
            {
                id: "rerun.last", title: "Run Last Command Again", description: "Repeats it with the same choices.", category: "Command", icon: { symbol: "arrow.clockwise" },
                run: () => rerun(recent[0]),
            },
            {
                id: "rerun.recent", title: "Run Recent Command…", description: "Picks an earlier command to repeat.", category: "Command", icon: { symbol: "clock.arrow.circlepath" },
                args: { entry: { options: rows, placeholder: "Run again" } },
                run: ({ entry }) => rerun(entry),
            },
        ],
        picked,
    }
}

module.exports = plugin
