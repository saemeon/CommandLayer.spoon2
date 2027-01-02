// What macOS answers for the one phrase of the example.

"use strict"

const ANSWERS = { "good morning": "Guten Morgen" }

module.exports = {
    services: {
        // No pause in the typing to wait for.
        after: (seconds, run) => { if (seconds < 1) setImmediate(run) },
        translation: { status: async () => "installed", translate: async (text) => ANSWERS[text] },
    },
    answers: (command) => command === "/usr/bin/osascript" ? { stdout: JSON.stringify({ en: 0.9 }) } : undefined,
}
