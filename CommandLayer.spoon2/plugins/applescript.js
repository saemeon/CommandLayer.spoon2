// Runs an AppleScript given as data: in a setting, in a keybinding's args, or by another plugin.

"use strict"

const { fill, appleScriptString } = require("../lib/fill.js")

const AUTOMATION = "Allow Hammerspoon 2 to control the app: System Settings > Privacy & Security > Automation"

function plugin(cl) {
    const reported = new Set()

    /**
     * @param {{ script: string, title?: string }} args `${key}` in the script is a context key,
     *   written as an AppleScript string with its quotes
     * @returns {Promise<string | undefined>} What the script returned, or undefined when it failed
     */
    async function run({ script, title }, ctx) {
        if (typeof script !== "string" || script.trim() === "") {
            cl.alert("AppleScript: there is no script to run")
            return undefined
        }
        const filled = await fill(script, (key) => cl.contextValue(ctx, key), appleScriptString)
        // In its own process: a script that waits for an app does not hold the launcher.
        const result = await cl.exec("/usr/bin/osascript", ["-e", filled])
        if (result.code === 0) return result.stdout.replace(/\r?\n$/, "")
        // -1743 and -1744: macOS did not let the app control the other one.
        cl.alert(/-174[34]/.test(result.stderr) ? AUTOMATION : `Failed: ${title ?? "AppleScript"}`)
        cl.log("error", `${title ?? "script"}: ${result.stderr}`)
        return undefined
    }

    function rows() {
        const made = []
        for (const [index, entry] of cl.setting("scripts").entries()) {
            if (typeof entry?.title !== "string" || entry.title === "" || typeof entry.script !== "string" || entry.script.trim() === "") {
                const message = `applescript.scripts, entry ${index + 1}: needs a title and a script`
                if (!reported.has(message)) cl.problem(message)
                reported.add(message)
                continue
            }
            made.push({
                kind: "appleScript", id: entry.title, label: entry.title, description: "AppleScript",
                command: "applescript.run", args: { script: entry.script, title: entry.title },
            })
        }
        return made
    }

    return {
        name: "applescript", displayName: "AppleScript",
        description: "Runs AppleScripts. Each script that you name in the settings is a row in the launcher. Keys and other plugins can run one too. macOS's own osascript does the work.",
        links: { AppleScripts: "https://support.apple.com/guide/script-editor/welcome/mac" },
        configuration: {
            scripts: { type: "array", items: { type: "object", required: ["title", "script"], properties: { title: { type: "string" }, script: { type: "string", editPresentation: "multilineText" } } }, default: [], description: "Your own scripts, each { title, script }. ${key} is a context key, written as an AppleScript string." },
        },
        commands: [{ id: "applescript.run", run }],
        sources: { "applescript.scripts": { mode: "list", pickers: ["root"], rows } },
    }
}

module.exports = plugin
