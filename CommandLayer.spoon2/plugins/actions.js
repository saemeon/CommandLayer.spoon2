/**
 * An action is offered for a text, a file or a link: with `cmd+k` on a row, and with `cmd+.` for what is in front.
 *
 * ```json
 * "actions.own": [
 *     { "title": "Open Ticket", "for": "text", "match": "[A-Z]+-[0-9]+", "open": "https://example.com/browse/${0}" },
 *     { "title": "Count Lines", "for": "file", "cmd": "wc -l ${path}" },
 *     { "title": "Save in the Web Archive", "for": "link", "open": "https://web.archive.org/save/${url}" }
 * ]
 * ```
 *
 * - `${text}`, `${path}` and `${url}` are what the action is for. `${0}` is what `match` found, `${1}` its first group.
 * - Each action has one of `open` (an address or a file), `cmd` (a command line) and `command` (a command of the launcher, with its `args`).
 * - Without `for` it is offered for all three. `when` is a further [condition](../configuration.md#keys). `"output": "window"` shows all that `cmd` prints.
 * - "Add to the Right-Click Menu" adds an entry to the menus of other apps, which opens the list Context, with these actions first.
 *
 * ## For keys and plugins of your own
 *
 * - `actions.run`, `actions.addToRightClickMenu`; the actions of `actions.own`, through the source `actions.own`.
 */

// Actions of the person's own for a text, a file or a link: what each is offered for, and what it
// runs with the parts filled in. They are first among the actions of a row (cmd+k), and with those of
// the Context list (cmd+.), which a right-click in another app can open too.

"use strict"

const { fill, fillArgs } = require("../lib/fill.js")

const EVENT = "commandlayer-context"
const isText = (value) => typeof value === "string" && value.trim() !== ""

// What an action can be for, and the part of an item that it is about.
const SUBJECTS = { text: (item) => item.text, file: (item) => item.kind === "app" ? undefined : item.path, link: (item) => item.url }

function plugin(cl) {
    let disposed = false
    const told = new Set()
    const problemOnce = (message) => { if (!told.has(message)) { told.add(message); cl.problem(message) } }

    /** @returns {{ values: Record<string, any> } | null} What the action gets from the item, or null when it is not for it */
    function valuesOf(entry, item) {
        for (const subject of entry.for ? [entry.for] : Object.keys(SUBJECTS)) {
            const about = SUBJECTS[subject]?.(item)
            if (!isText(about)) continue
            /** @type {any} */
            const found = entry.match ? new RegExp(entry.match, "u").exec(about) : [about]
            if (!found) continue
            const { text, path, url } = item
            const parts = Object.fromEntries([...found].map((part, index) => [String(index), part ?? ""]))
            return { values: { ...parts, ...found.groups, text, path, url, paths: item.paths ?? (path ? [path] : []) } }
        }
        return null
    }

    function rows(query, ctx, signal, { item }) {
        return cl.setting("own").flatMap((entry, index) => {
            const ways = ["open", "cmd", "command"].filter((way) => isText(entry[way]))
            if (ways.length !== 1) {
                problemOnce(`actions.own: "${entry.title}" needs one of open, cmd and command${ways.length ? `, not ${ways.join(" and ")}` : ""}`)
                return []
            }
            const found = valuesOf(entry, item)
            return found ? [{
                kind: "command", id: `actions:${entry.title}`, key: `action:own:${entry.title}`, label: entry.title, description: "Your action", when: entry.when,
                icon: { symbol: { open: "link", cmd: "terminal", command: "bolt" }[ways[0]] }, command: "actions.run", args: { index, values: found.values },
            }] : []
        })
    }

    async function run({ index, values }, ctx) {
        const entry = cl.setting("own")[index]
        if (!entry) { cl.alert("There is no such action"); return undefined }
        const read = (key) => Object.hasOwn(values, key) ? values[key] : cl.contextValue(ctx, key)
        if (entry.cmd) return cl.executeCommand("shell.run", { cmd: entry.cmd, title: entry.title, output: entry.output, values })
        if (entry.open) {
            // In an address each value is one part of it; a path or an address alone is taken as it is.
            const alone = /^\$\{\w+\}$/.test(entry.open.trim())
            return cl.executeCommand("system.open", { target: await fill(entry.open.trim(), read, alone || !/^[a-z][a-z\d+.-]*:/i.test(entry.open.trim()) ? String : encodeURIComponent), title: entry.title })
        }
        return cl.executeCommand(entry.command, await fillArgs(entry.command, entry.args ?? {}, values, read))
    }

    // A right-click entry opens this address. It carries nothing and only shows the Context list, so
    // a page that opened it could do no more than that.
    cl.host.after?.(0, () => {
        if (!disposed && cl.setting("enabled") === true) cl.host.urlEvents?.bind(EVENT, () => { if (!disposed) cl.executeCommand("quickOpen", { query: "context " }) })
    })

    return {
        name: "actions", displayName: "Your Actions", version: "0.1.0",
        description: "Adds actions of your own for a text, a file or a link: open an address, run a command line or run a command. They come first when you press cmd+k on a row. One command puts them in the right-click menu of other apps, as a macOS Quick Action.",
        categories: ["Your Own Entries"],
        links: { "Quick Action": "https://support.apple.com/guide/mac-help/perform-quick-actions-in-the-finder-on-mac-mchl97ff9142/mac" },
        configuration: {
            own: {
                type: "array", default: [],
                description: "Your own actions, each with one of open, cmd and command. ${text}, ${path} and ${url} are what the action is for, ${0} is what match found and ${1} its first group.",
                items: {
                    type: "object", required: ["title"], additionalProperties: false,
                    properties: {
                        title: { type: "string", description: "The name of the action." },
                        for: { type: "string", enum: ["", "text", "file", "link"], enumItemLabels: ["Anything", "Text", "File", "Link"], default: "", description: "What it is offered for." },
                        match: { type: "string", format: "regex", description: "Offered only when this pattern is in the text, path or address." },
                        open: { type: "string", description: "Opens this address or file, such as https://example.com/${0}." },
                        cmd: { type: "string", editPresentation: "multilineText", description: "Runs this command line, such as wc -l ${path}." },
                        output: { type: "string", enum: ["alert", "window"], enumDescriptions: ["Its last line, for a moment.", "All of it, in a window."], default: "alert", description: "How what cmd says is shown." },
                        command: { type: "string", format: "command", description: "Runs this command." },
                        args: { type: "object", description: "What command gets, with the same parts filled in." },
                        when: { type: "string", format: "when", description: "Offered only while this holds." },
                    },
                },
            },
        },
        commands: [
            { id: "actions.run", run },
            {
                id: "actions.addToRightClickMenu", title: "Add to the Right-Click Menu", category: "Your Actions", icon: { symbol: "plus" },
                confirm: "Add “Command Layer…” to the right-click menu for text and files? It makes two Quick Actions in ~/Library/Services.",
                run: () => {
                    const problem = cl.host.quickActions.add(EVENT)
                    cl.alert(problem ?? "Added. It can take a moment to appear in an app's right-click menu, under Services")
                },
            },
        ],
        sources: { "actions.own": { mode: "actions", rows } },
        dispose() {
            disposed = true
            cl.host.urlEvents?.unbind(EVENT)
        },
    }
}

module.exports = plugin
