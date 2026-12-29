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
        name: "ambient", displayName: "Ambient Context",
        description: "Lets commands and keys depend on the clipboard, on this Mac's name and on whether it is online. Shows nothing itself.",
        configuration: {
            privateTypes: {
                type: "array", items: { type: "string" }, default: [],
                description: "More pasteboard types that keep a copy out of the context key clipboard. The markers of nspasteboard.org, which password managers set, always do.",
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
