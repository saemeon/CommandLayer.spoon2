/**
 * ## For keys and plugins of your own
 *
 * - Context keys: `clipboard` (unset for a private copy), `hostName`, `online`.
 */

// What is on the clipboard, this Mac's name and whether it is online, as context keys.

"use strict"

module.exports = (cl) => {
    // The name in the Sharing settings. It is kept, so only the first open that reads it waits.
    let name
    async function readName() {
        const { code, stdout, stderr } = await cl.exec("/usr/sbin/scutil", ["--get", "ComputerName"])
        if (code !== 0) cl.log("error", `scutil: ${stderr}`)
        else name = stdout.trim() || undefined
        return name
    }

    return {
        name: "ambient", displayName: "Ambient Context", version: "0.1.0",
        description: "Lets your keys and commands depend on what you copied, on this Mac's name and on whether it is online. You use these in the condition of a key. It adds no rows of its own.",
        categories: ["The Launcher"],
        configuration: {
            privateTypes: {
                type: "array", items: { type: "string" }, default: [],
                description: "More pasteboard types that mark a copy as private, so that the launcher does not read it. The markers that password managers set always count.",
            },
        },
        context: {
            clipboard: () => cl.host.ambient.clipboardText(cl.setting("privateTypes")) || undefined,
            hostName: () => name ?? readName(),
            online: () => cl.host.ambient.online(),
        },
        dispose: () => cl.host.ambient.stopWatching(),
    }
}
