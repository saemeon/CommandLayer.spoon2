// Runs a command from a hammerspoon2://commandlayer?command=<id>&args=<JSON object> URL, so
// a Stream Deck, Karabiner or a shortcut can reach one. Any web page can open such a URL, so
// the plugin is off as shipped and runs only the ids the person lists.

"use strict"

const { whatRuns } = require("../lib/whatruns.js")

const EVENT = "commandlayer"

const isText = (value) => typeof value === "string" && value.trim() !== ""

// The page chose this text, so an alert shows one short line of it.
const shown = (id) => {
    const line = id.replace(/[\p{C}\p{Z}]+/gu, " ").trim()
    return line.length > 60 ? `${line.slice(0, 60)}…` : line
}

/**
 * Reads the args of a URL.
 * @param {string | undefined} text
 * @returns {Record<string, any> | null} Null for anything but a JSON object; no args is an empty one
 */
function readArgs(text) {
    if (text === undefined) return {}
    try {
        const value = JSON.parse(text)
        return typeof value === "object" && !Array.isArray(value) ? value : null
    } catch {
        return null
    }
}

/**
 * The URL that runs a command.
 * @param {{ command: string, args?: Record<string, any> }} what
 * @returns {string}
 */
const linkTo = ({ command, args }) => `hammerspoon2://${EVENT}?command=${encodeURIComponent(command)}${args ? `&args=${encodeURIComponent(JSON.stringify(args))}` : ""}`

function plugin(cl) {
    let bound = false
    let disposed = false

    function refuse(message) {
        cl.alert(`URL refused: ${message}`)
        cl.log("error", `URL refused: ${message}`)
    }

    /** @param {Record<string, string>} params The URL's fields, already decoded */
    function handle({ command, args }) {
        // A handler that outlived its plugin runs nothing.
        if (disposed || cl.setting("enabled") !== true) return
        if (!isText(command)) { refuse("it names no command"); return }
        if (!isAllowed(command)) {
            refuse(`"${shown(command)}" is not in urlhandler.commands`)
            return
        }
        const values = readArgs(args)
        if (!values) { refuse(`the args for "${shown(command)}" are not a JSON object`); return }
        cl.executeCommand(command, values)
    }

    const isAllowed = (id) => cl.setting("commands").includes(id)

    /** @returns {{ command: string, args?: any } | null} What the link of a command's row runs */
    function linked(item) {
        if (item?.kind !== "command") return null
        const what = /** @type {any} */ (whatRuns(cl, item))
        if (what?.name) return { command: "quickOpen", args: { picker: what.name } }
        // An action of the person's own has a row and no id of its own.
        return what && (what.command === "quickOpen" || cl.getCommands().some((each) => each.id === what.command)) ? what : null
    }

    // By now the person has said yes to a command that is not listed.
    async function copyLink({ row }) {
        const what = linked(row)
        if (!what) { cl.alert("This row has no link"); return }
        // Nothing comes back when the file could not be written, and the reason is shown.
        if (!isAllowed(what.command) && !await cl.executeCommand("settingswindow.set", { key: "urlhandler.commands", value: [...cl.setting("commands"), what.command] })) return
        cl.host.clipboard.write(linkTo(what))
        cl.alert(`Copied the link to ${row.label}`)
    }

    // The settings are known only after every plugin has loaded. A host without a timer gets no handler.
    cl.host.after?.(0, () => {
        if (disposed || cl.setting("enabled") !== true) return
        cl.host.urlEvents.bind(EVENT, handle)
        bound = true
    })

    return {
        name: "urlhandler", displayName: "URL Handler",
        description: "Lets a link run a command, so that a Stream Deck, Karabiner or a shortcut can use the launcher. Runs only commands you list. Off as shipped.",
        links: { Karabiner: "https://karabiner-elements.pqrs.org" },
        configurationDefaults: { "urlhandler.enabled": false },
        configuration: {
            commands: {
                type: "array", items: { type: "string", format: "command" }, default: [],
                description: "The ids of the commands a hammerspoon2://commandlayer?command=<id>&args=<JSON object> URL may run. "
                    + "Any web page can open such a URL and choose the args, so list no command that runs what its args say, such as shell.run. "
                    + "Needs urlhandler.enabled, which is off as shipped.",
            },
        },
        commands: [{
            id: "urlhandler.copyLink", title: "Copy Link", category: "URL Handler", icon: { symbol: "link" }, palette: false,
            args: { row: { when: "canHaveLink" } },
            confirm: ({ row }) => {
                const what = linked(row)
                return what && !isAllowed(what.command) ? `Links may not run "${shown(what.command)}" yet. Allow it? Any web page can then run it, with any arguments.` : null
            },
            run: copyLink,
        }],
        context: { canHaveLink: { item: true, get: (ctx, item) => linked(item) !== null } },
        dispose() {
            disposed = true
            if (bound) cl.host.urlEvents.unbind(EVENT)
            bound = false
        },
    }
}

module.exports = Object.assign(plugin, { readArgs, linkTo })
