/**
 * Each script is a row in the launcher:
 *
 * ```json
 * "applescript.scripts": [
 *     { "title": "Say What I Copied", "script": "say ${clipboard}" }
 * ]
 * ```
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): When macOS does not allow it, the launcher offers to open the right page of System Settings.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `appleScript`.
 * - `applescript.run` with `{ script, title }`; resolves with what the script returned.
 */

// Runs an AppleScript given as data: in a setting, in a keybinding's args, or by another plugin.

"use strict"

const { sayRefused, NOT_ALLOWED } = require("../lib/access.js")
const { fill, asker, Left, appleScriptString } = require("../lib/fill.js")

const AUTOMATION = "macOS does not let Hammerspoon 2 control the app"

function plugin(cl) {
    /**
     * @param {{ script: string, title?: string, values?: Record<string, any> }} args `${key}` in the script is one of
     *   `values` or a context key, and `${input:…}` an answer, written as an AppleScript string with its quotes
     * @returns {Promise<string | undefined>} What the script returned, or undefined when it failed
     */
    async function run({ script, title, values = {} }, ctx) {
        if (typeof script !== "string" || script.trim() === "") {
            cl.alert("AppleScript: there is no script to run")
            return undefined
        }
        const read = (key) => Object.hasOwn(values, key) ? values[key] : cl.contextValue(ctx, key)
        let filled
        try {
            filled = await fill(script, read, appleScriptString, asker(cl, title))
        } catch (error) {
            // A question that was left runs nothing.
            if (error instanceof Left) return undefined
            throw error
        }
        // In its own process: a script that waits for an app does not hold the launcher.
        const result = await cl.exec("/usr/bin/osascript", ["-e", filled])
        if (result.code === 0) return result.stdout.replace(/\r?\n$/, "")
        // -1743 and -1744: macOS did not let the app control the other one.
        if (NOT_ALLOWED.test(result.stderr)) sayRefused(cl, "automation", AUTOMATION)
        else cl.alert(`Failed: ${title ?? "AppleScript"}`)
        cl.log("error", `${title ?? "script"}: ${result.stderr}`)
        return undefined
    }

    function rows() {
        return cl.setting("scripts").map((entry) => ({
            kind: "appleScript", id: entry.title, label: entry.title, description: "AppleScript",
            command: "applescript.run", args: { script: entry.script, title: entry.title },
        }))
    }

    return {
        name: "applescript", displayName: "AppleScript", version: "0.1.1",
        description: "Runs AppleScripts. Each script that you name in the settings is a row in the launcher. Keys and other plugins can run one too. macOS's own osascript does the work.",
        categories: ["Your Own Entries"],
        links: { AppleScripts: "https://support.apple.com/guide/script-editor/welcome/mac" },
        configuration: {
            scripts: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "script"], properties: { title: { type: "string", description: "The name of the row." }, script: { type: "string", description: "The AppleScript itself.", editPresentation: "multilineText" } } }, default: [], description: "Your own scripts. ${key} is a context key, and ${input:Which name} asks you for a text; each is written as an AppleScript string." },
        },
        commands: [{ id: "applescript.run", run }],
        sources: { "applescript.scripts": { mode: "list", pickers: ["root"], rows } },
    }
}

module.exports = plugin
