/**
 * ## For keys and plugins of your own
 *
 * - Context keys: `speaking`.
 * - `say.text` with `{ item }`, `say.stop`.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): No change for you: shared code.
 */

// Reads a text aloud with macOS's own voices.

"use strict"

const { firstLine } = require("../lib/failed.js")

module.exports = (cl) => {
    /** @type {AbortController | null} */
    let speaking = null

    async function say({ item }) {
        const text = item?.text ?? (typeof item === "string" ? item : "")
        if (!text.trim()) { cl.alert("No text selected"); return undefined }
        speaking?.abort()
        const mine = speaking = new AbortController()
        const voice = cl.setting("voice")
        // Read from the input, so a text that starts with a dash is no option.
        const { code, stderr } = await cl.exec("/usr/bin/say", [...(voice ? ["-v", voice] : []), "-f", "-"], { input: text, signal: mine.signal })
        if (speaking === mine) speaking = null
        if (code !== 0 && !mine.signal.aborted) cl.alert(`Read Aloud: ${firstLine(stderr) || "it did not work"}`)
        return undefined
    }

    function stop() {
        speaking?.abort()
        speaking = null
    }

    return {
        name: "say", displayName: "Read Aloud", version: "0.1.1",
        description: "Reads the selected text aloud with a voice of macOS.",
        categories: ["Text"],
        permissions: { "Control of Other Apps": "to read the selected text" },
        links: { voice: "https://support.apple.com/guide/mac-help/change-the-voice-your-mac-uses-to-speak-text-mchlp2290/mac" },
        configuration: { voice: { type: "string", default: "", description: "The name of the voice, such as Samantha. Empty takes the one of macOS's settings." } },
        commands: [
            {
                id: "say.text", title: "Read Aloud", keywords: ["speak", "speech", "voice"], icon: { symbol: "speaker.wave.2" },
                args: { item: { kind: "text", current: "wholeSelectedText", preferCurrent: true, optional: true } }, run: say,
            },
            { id: "say.stop", title: "Stop Reading", category: "Read Aloud", icon: { symbol: "stop.circle" }, when: "speaking", run: stop },
        ],
        context: { speaking: () => speaking !== null },
        dispose: stop,
    }
}
