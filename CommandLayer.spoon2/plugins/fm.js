// A whole sentence instead of a command's name, in your own words: Apple's language model on this Mac
// picks the command. `fm` is its command line tool, which comes with macOS 27. An experiment.

"use strict"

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

    // The question can be answered by voice too, when it was asked by voice.
    async function ask(text, row, byVoice) {
        const shown = cl.executeCommand("quickOpen.input", { placeholder: byVoice ? `“${text}”: say yes, continue or stop` : `“${text}”`, options: [{ label: row.label, value: true, icon: row.icon }, { label: "Search for it instead", value: false }] })
        if (!byVoice) return shown
        const picked = shown.then((value) => ({ value }))
        for (;;) {
            const heard = cl.executeCommand("voice.answer").then((said) => said ? { said } : new Promise(() => {}))
            const first = await Promise.race([picked, heard])
            if ("value" in first) { cl.executeCommand("voice.stop"); return first.value }
            const answer = spoken.answerOf(first.said.guesses ?? [first.said.text])
            if (answer === "unclear") continue
            await cl.executeCommand("quickOpen.hide")
            if (answer === "go" || answer === "continue") return answer
            // Something else was said: that is the next command.
            if (answer === null) cl.executeCommand("voice.act", first.said)
            return undefined
        }
    }

    async function run({ text, byVoice = false, next = false }) {
        const rows = await spoken.rowsToSay(cl, ["fm.", "voice."])
        const known = spoken.clearMatch(text, rows)
        if (!known) cl.alert("Thinking…")
        const row = known ?? await choose(text, rows)
        // The list shows what the search finds, and the text can be changed there.
        if (!row) return cl.executeCommand("quickOpen", { query: text })
        if (!known && cl.setting("askFirst")) {
            const answer = await ask(text, row, byVoice)
            if (answer === undefined) return undefined
            if (!answer) return cl.executeCommand("quickOpen", { query: text })
            next ||= answer === "continue"
        }
        await spoken.run(cl, row)
        return next ? cl.executeCommand("voice.next") : undefined
    }

    return {
        name: "fm", displayName: "Apple's Language Model",
        description: "Runs the command that you describe in your own words. Apple's language model on this Mac picks it.",
        links: { "Apple's language model": "https://developer.apple.com/documentation/foundationmodels" },
        requires: ["fmInstalled"],
        context: { fmInstalled: { title: "fm", instant: true, get: () => cl.host.hasProgram("fm"), hint: "It comes with macOS 27. Accept its terms once with sudo fm license." } },
        configurationDefaults: { "fm.enabled": false },
        configuration: {
            askFirst: { type: "boolean", default: true, description: "Show what the model picked and wait for return. A name you say exactly runs at once." },
        },
        commands: [{
            id: "fm.run", title: "Do What I Say", category: "Apple's Language Model", keywords: ["ask", "ai", "sentence"], icon: { symbol: "sparkles" }, prefix: "do ",
            args: { text: { text: true, placeholder: "Say what to do in your own words" } }, run,
        }],
    }
}, { formOf, readChoice })
