// Secure Input: while a password is typed, macOS drops the keys a program presses, without a
// sound. This gives context keys for it. While this plugin is on, `system` warns in place
// of the key press, and `media` presses its key and warns.

"use strict"

module.exports = (cl) => ({
    name: "secureinput", displayName: "Secure Input",
    description: "Warns when macOS blocks key presses because a password field is active.",
    context: {
        // As first read in this open. A password field lets go of Secure Input while the launcher
        // has the focus, so a command that presses keys asks `cl.host.secureInput()` as it presses.
        secureInput: () => cl.host.secureInput() !== null,
        secureInputApp: () => cl.host.secureInput()?.app ?? undefined,
    },
})
