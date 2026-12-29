// Runs a command from a hammerspoon2://commandlayer?command=<id>&args=<JSON object> URL, so
// a Stream Deck, Karabiner or a shortcut can reach one. Any web page can open such a URL, so
// the plugin is off as shipped and runs only the ids the person lists.

"use strict"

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
        if (!cl.setting("commands").includes(command)) {
            refuse(`"${shown(command)}" is not in urlhandler.commands`)
            return
        }
        const values = readArgs(args)
        if (!values) { refuse(`the args for "${shown(command)}" are not a JSON object`); return }
        cl.executeCommand(command, values)
    }

    function checkSetting() {
        const ids = new Set(cl.getCommands().map((command) => command.id))
        for (const [index, id] of cl.setting("commands").entries()) {
            const where = `urlhandler.commands, entry ${index + 1}`
            if (!isText(id)) cl.problem(`${where}: must be a command's id`)
            else if (!ids.has(id)) cl.problem(`${where}: there is no command "${id}"`)
        }
    }

    // The settings are known only after every plugin has loaded. A host without a timer gets no handler.
    cl.host.after?.(0, () => {
        if (disposed || cl.setting("enabled") !== true) return
        checkSetting()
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
                type: "array", default: [],
                description: "The ids of the commands a hammerspoon2://commandlayer?command=<id>&args=<JSON object> URL may run. "
                    + "Any web page can open such a URL and choose the args, so list no command that runs what its args say, such as shell.run. "
                    + "Needs urlhandler.enabled, which is off as shipped.",
            },
        },
        dispose() {
            disposed = true
            if (bound) cl.host.urlEvents.unbind(EVENT)
            bound = false
        },
    }
}

module.exports = Object.assign(plugin, { readArgs })
