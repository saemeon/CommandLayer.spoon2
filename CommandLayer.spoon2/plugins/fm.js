/**
 * **Do What I Say** runs the command that you describe in your own words, such as "make it darker". Pick it and type the sentence. With the Spoon VoiceInput you can also say it. If a word is in several names, such as "screen", the search opens instead. Apple's language model on this Mac picks the command, and nothing is sent anywhere.
 *
 * Switch this plugin on first. It needs macOS 27 with Apple Intelligence. Accept the terms of the model once: run `sudo fm license` in a terminal.
 *
 * ```launcher
 * # A sentence in your own words finds the command
 * type do what
 * press return
 * type make it darker
 * press return
 * ```
 *
 * You see what was picked before it runs. Press `return` to run it. `"fm.askFirst": false` runs it at once.
 *
 * ## For keys and plugins of your own
 *
 * - `fm.run` with `{ text }`, a sentence in any words; the matcher `fm.match` with `{ text }`.
 */

// A whole sentence instead of a command's name, in your own words: Apple's language model on this Mac
// picks the command. `fm` is its command line tool, which comes with macOS 27. An experiment.

"use strict"

const sentence = require("../lib/sentence.js")
const spoken = require("../lib/spoken.js")

const NONE = "NONE"
const INSTRUCTIONS = "The user speaks to a Mac in English, German or both. Speech recognition may have misheard words that sound alike. Choose the one command from the list that does what they say. A name without a colon is an app to open. Choose NONE when no command does it."
// `fm` takes the form of its answer from a file only. The texts come as arguments, never as a part of the script.
const ASK = 'form=$(mktemp) && cat > "$form" && fm respond --greedy --no-stream --schema "$form" -i "$1" "$2"; code=$?; rm -f "$form"; exit $code'

/** The form of an answer: one of these names, so the model cannot make one up. */
const formOf = (labels) => JSON.stringify({
    title: "Choice", type: "object", required: ["command"], additionalProperties: false, "x-order": ["command"],
    properties: { command: { type: "string", enum: [...labels, NONE], description: "The command that was meant, or NONE" } },
})

/** The name in an answer, or null. */
function readChoice(stdout) {
    try {
        // `fm` puts colours around what it prints.
        const { command } = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1))
        return typeof command === "string" ? command : null
    } catch {
        return null
    }
}

module.exports = Object.assign((cl) => {
    async function choose(text, rows) {
        const labels = [...new Set(rows.map((row) => row.label))]
        const { code, stdout, stderr } = await cl.exec("/bin/sh", ["-c", ASK, "sh", INSTRUCTIONS, `Commands:\n${labels.join("\n")}\n\nThe user says: ${JSON.stringify(text)}`], { input: formOf(labels) })
        const choice = code === 0 ? readChoice(stdout) : null
        if (choice === null) {
            cl.log("error", `fm: ${stderr || stdout}`)
            cl.alert(/agree/i.test(stderr + stdout) ? "Apple's model needs its terms accepted: run sudo fm license in a terminal" : "Apple's model gave no answer")
        }
        return rows.find((row) => row.label === choice) ?? null
    }

    // A matcher: at most one row, which is shown first unless the person wants it at once.
    async function match({ text }, ctx) {
        const rows = await spoken.rowsToSay(cl)
        // The search lists them all, and better than one pick.
        if (spoken.namesSeveral(text, rows)) return null
        cl.alert("Thinking…")
        const row = await choose(text, rows)
        return row && { rows: [await spoken.nameApp(cl, text, row, rows, ctx)], certain: !cl.setting("askFirst") }
    }

    const run = async ({ text }, ctx) => { await sentence.follow(cl, { text }, { matchers: [spoken.matchName.bind(null, cl), match].map((matcher) => (said) => matcher(said, ctx)) }) }

    return {
        name: "fm", displayName: "Do What I Say", version: "0.1.0",
        description: "Runs the command that you describe in your own words, such as make it darker. Apple's language model on this Mac finds it. You see the command before it runs. Nothing leaves this Mac.",
        categories: ["AI", "The Launcher"],
        privacy: "Nothing. Apple's language model on this Mac does the work.",
        links: { "Apple's language model": "https://developer.apple.com/documentation/foundationmodels" },
        requires: ["fmInstalled"],
        context: { fmInstalled: { title: "Apple's language model", instant: true, get: () => cl.host.hasProgram("fm"), hint: "It comes with macOS 27 and needs Apple Intelligence. Accept its terms once with sudo fm license." } },
        configurationDefaults: { "fm.enabled": false },
        configuration: {
            askFirst: { type: "boolean", default: true, description: "Show what the model picked and wait for return. A name you say exactly runs at once." },
        },
        commands: [{
            id: "fm.run", title: "Do What I Say", keywords: ["ask", "ai", "sentence"], icon: { symbol: "sparkles" },
            args: { text: { text: true, placeholder: "Say what to do in your own words" } }, run,
        }, { id: "fm.match", title: "Find What a Sentence Means", palette: false, after: "stay", run: match }],
    }
}, { formOf, readChoice })
