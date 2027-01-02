/**
 * ## For keys and plugins of your own
 *
 * - Context keys: `secureInput`, `secureInputApp`.
 * - While Secure Input is on, `system` warns in place of a key press that macOS would drop; `media` presses its key and warns.
 */

// Secure Input: while a password is typed, macOS drops the keys a program presses, without a
// sound. This gives context keys for it. While this plugin is on, `system` warns in place
// of the key press, and `media` presses its key and warns.

"use strict"

module.exports = (cl) => ({
    name: "secureinput", displayName: "Secure Input", version: "0.1.0",
    description: "Warns when a password field keeps the launcher from pressing keys for you, and names the app that causes it.",
    categories: ["The Launcher"],
    context: {
        // As first read in this open. A password field lets go of Secure Input while the launcher
        // has the focus, so a command that presses keys asks `cl.host.secureInput()` as it presses.
        secureInput: () => cl.host.secureInput() !== null,
        secureInputApp: () => cl.host.secureInput()?.app ?? undefined,
    },
})
