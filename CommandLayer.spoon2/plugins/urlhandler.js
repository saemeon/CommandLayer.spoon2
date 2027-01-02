/**
 * `Copy Link`, on a command, copies an address that runs it, with its arguments when the row has some. A Stream Deck, Karabiner, a shortcut or a note can open it. `Create Apple Shortcut` makes a shortcut of Apple's Shortcuts with the same address; macOS signs it with your contact details, and Apple gets a copy. Both are there while the plugin URL Handler is [on](../extensions/spoons.md#switch-a-plugin-on-or-off).
 *
 * Links run only the commands in `urlhandler.commands`. For another command the launcher asks first, and adds it to that list when you say Yes. **Any web page can then open such an address with arguments of its own**, so allow only commands that do no harm with any argument. For one that runs what its arguments say, such as `shell.run`, there is no link. Make a [task](https://saemeon.github.io/CommandLayer.spoon2/plugin-tasks.html) of it: a task is a command of its own, and has one.
 *
 * With such a link, a command can run [on an event](../automate/events.md#commands-on-an-event), for example when a display is connected.
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): `Copy Link` does not allow `scriptcommands.run` and `raycast.openWithText` either.
 * - 0.1.1 (2027-01-02): `Copy Link` no longer allows a command that runs what its arguments say, such as `shell.run`.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `canHaveLink`.
 * - A `hammerspoon2://commandlayer?command=<id>&args=<JSON object>` URL runs a command listed in `urlhandler.commands`; `urlhandler.copyLink` with `{ row }` copies the URL of a command's row, and asks before it adds the command to that list.
 */

// Runs a command from a hammerspoon2://commandlayer?command=<id>&args=<JSON object> URL, so
// a Stream Deck, Karabiner or a shortcut can reach one. Any web page can open such a URL, so
// the plugin is off as shipped and runs only the ids the person lists.

"use strict"

const { whatRuns } = require("../lib/whatruns.js")

const EVENT = "commandlayer"

// Each runs, opens or changes whatever its arguments say. A yes for one of them in a link would be a yes
// for every command line, from any web page.
const RUN_ARGUMENTS = [
    "runCommands", "shell.run", "terminal.run", "applescript.run", "spoons.call", "system.open", "raycast.open", "raycast.openWithText", "scriptcommands.run",
    "settingswindow.set", "vscodebridge.run", "vscodebridge.runCommand",
]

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

// Shortcuts opens only a signed file, and the file's name becomes the shortcut's name.
const MAKE = `dir=$(mktemp -d) && /usr/bin/plutil -convert binary1 -o "$dir/unsigned.shortcut" - \
&& /usr/bin/shortcuts sign --mode people-who-know-me --input "$dir/unsigned.shortcut" --output "$dir/$1.shortcut" \
&& /usr/bin/open "$dir/$1.shortcut"`

/**
 * A shortcut of Apple's Shortcuts that opens a URL, as an unsigned file.
 * @param {string} url
 * @returns {string} A property list
 */
function shortcutFile(url) {
    const id = "5B1D7C0E-0C1B-4B52-9A57-2D6C0E6F7A10"
    const text = url.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>WFWorkflowClientVersion</key><string>2605.0.5</string>
<key>WFWorkflowMinimumClientVersion</key><integer>900</integer>
<key>WFWorkflowMinimumClientVersionString</key><string>900</string>
<key>WFWorkflowIcon</key><dict><key>WFWorkflowIconStartColor</key><integer>463140863</integer><key>WFWorkflowIconGlyphNumber</key><integer>59511</integer></dict>
<key>WFWorkflowImportQuestions</key><array/>
<key>WFWorkflowTypes</key><array/>
<key>WFWorkflowHasShortcutInputVariables</key><false/>
<key>WFWorkflowInputContentItemClasses</key><array><string>WFStringContentItem</string></array>
<key>WFWorkflowActions</key><array>
<dict><key>WFWorkflowActionIdentifier</key><string>is.workflow.actions.url</string>
<key>WFWorkflowActionParameters</key><dict><key>UUID</key><string>${id}</string><key>WFURLActionURL</key><string>${text}</string></dict></dict>
<dict><key>WFWorkflowActionIdentifier</key><string>is.workflow.actions.openurl</string>
<key>WFWorkflowActionParameters</key><dict><key>WFInput</key><dict><key>Value</key><dict><key>OutputUUID</key><string>${id}</string><key>Type</key><string>ActionOutput</string><key>OutputName</key><string>URL</string></dict><key>WFSerializationType</key><string>WFTextTokenAttachment</string></dict></dict></dict>
</array></dict></plist>
`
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

    const isRefused = (id) => !isAllowed(id) && RUN_ARGUMENTS.includes(id)

    /** @returns {string | null} The question before a link to a command that links may not run yet */
    function allowing(item) {
        const what = linked(item)
        return what && !isAllowed(what.command) && !isRefused(what.command) ? `Links may not run "${shown(what.command)}" yet. Allow it? Any web page can then run it, with any arguments.` : null
    }

    /**
     * The link of a row, which links may run from now on. By now the person has said yes to a command that is not listed.
     * @returns {Promise<string | null>}
     */
    async function allowedLink(item) {
        const what = linked(item)
        if (!what) { cl.alert("This row has no link"); return null }
        if (isRefused(what.command)) { cl.alert(`No link: "${what.command}" runs what its arguments say, and any web page could then choose them. Make it a task, which has a link of its own`); return null }
        // Nothing comes back when the file could not be written, and the reason is shown.
        if (!isAllowed(what.command) && !await cl.executeCommand("settingswindow.set", { key: "urlhandler.commands", value: [...cl.setting("commands"), what.command] })) return null
        return linkTo(what)
    }

    async function copyLink({ row }) {
        const link = await allowedLink(row)
        if (!link) return
        cl.host.clipboard.write(link)
        cl.alert(`Copied the link to ${row.label}`)
    }

    async function createShortcut({ row }) {
        const link = await allowedLink(row)
        if (!link) return
        const name = String(row.label).replace(/[/:\p{C}\s]+/gu, " ").replace(/^[.\s]+/, "").trim().slice(0, 100) || "Command"
        const result = await cl.exec("/bin/sh", ["-c", MAKE, "sh", name], { input: shortcutFile(link) })
        if (result.code !== 0) cl.alert(`The shortcut could not be made: ${result.stderr.trim() || "no reason given"}`)
    }

    // The settings are known only after every plugin has loaded. A host without a timer gets no handler.
    cl.host.after?.(0, () => {
        if (disposed || cl.setting("enabled") !== true) return
        cl.host.urlEvents.bind(EVENT, handle)
        bound = true
    })

    return {
        name: "urlhandler", displayName: "URL Handler", version: "0.1.2",
        description: "Lets a link run a command, so that a Stream Deck, Karabiner or a shortcut can use the launcher. A web page can open such a link too, so only the commands that you list run.",
        categories: ["Your Own Entries"],
        links: { Karabiner: "https://karabiner-elements.pqrs.org" },
        configurationDefaults: { "urlhandler.enabled": false },
        configuration: {
            commands: {
                type: "array", items: { type: "string", format: "command" }, default: [],
                description: "The ids of the commands a hammerspoon2://commandlayer?command=<id>&args=<JSON object> URL may run. "
                    + "Any web page can open such a URL and choose the args, so list no command that runs what its args say, such as shell.run. "
                    + "The plugin has to be on.",
            },
        },
        commands: [{
            id: "urlhandler.copyLink", title: "Copy Link", description: "Copies an address that runs the command.", category: "URL Handler", icon: { symbol: "link" }, palette: false,
            args: { row: { when: "canHaveLink" } },
            confirm: ({ row }) => allowing(row),
            run: copyLink,
        }, {
            id: "urlhandler.createShortcut", title: "Create Apple Shortcut", description: "Makes a shortcut of Apple's app with this address.", category: "URL Handler", icon: { symbol: "square.2.layers.3d" }, palette: false,
            args: { row: { when: "canHaveLink" } },
            confirm: ({ row }) => isRefused(linked(row)?.command) ? null : [allowing(row), "The shortcut is signed with your contact details, and Apple gets a copy. Create it?"].filter(Boolean).join(" "),
            run: createShortcut,
        }],
        context: { canHaveLink: { item: true, get: (ctx, item) => linked(item) !== null } },
        dispose() {
            disposed = true
            if (bound) cl.host.urlEvents.unbind(EVENT)
            bound = false
        },
    }
}

module.exports = Object.assign(plugin, { RUN_ARGUMENTS, readArgs, linkTo, shortcutFile })
