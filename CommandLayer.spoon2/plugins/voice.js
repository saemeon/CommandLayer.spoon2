// An experiment: say a command instead of typing it. It listens for a few seconds, for the titles of
// the commands, for "open" with an app's name, and for the person's own phrases.

"use strict"

/** A title as one says it: words only, without what is in brackets. */
const spoken = (title) => title.replace(/\(.*?\)/g, " ").replace(/&/g, " and ").replace(/[^\p{L}\p{N}'’-]+/gu, " ").trim().toLowerCase()

module.exports = Object.assign((cl) => {
    /** @type {{ stop: () => void } | null} */
    let listening = null
    let round = 0

    function stop() {
        listening?.stop()
        listening = null
        round++
    }

    // What a phrase runs. An own phrase comes before a title, and a title before an app.
    async function phrases() {
        const known = new Map()
        for (const { name, args, id } of (await cl.getRows("apps")).filter((row) => row.kind === "app").map((row) => ({ name: row.label, args: row.args, id: row.command }))) {
            if (id) known.set(spoken(`open ${name}`), { command: id, args })
        }
        for (const { id, title, category, palette } of cl.getCommands()) {
            // A title such as "Search for ${query}" needs a text, which cannot be said here.
            if (!title || title.includes("${") || palette === false || id === "voice.listen") continue
            known.set(spoken(`${category ?? ""} ${title}`), { command: id })
            // Several commands are called Open or Next.
            if (cl.getCommands().filter((each) => each.title === title && each.palette !== false).length === 1) known.set(spoken(title), { command: id })
        }
        for (const { phrase, command, args } of cl.setting("phrases")) known.set(spoken(phrase), { command, args })
        return known
    }

    async function listen() {
        if (listening) { stop(); return }
        const known = await phrases()
        const mine = ++round
        listening = cl.host.voice.listen([...known.keys()], (phrase) => {
            if (mine !== round) return
            stop()
            const { command, args } = known.get(phrase) ?? {}
            if (!command) return
            cl.alert(`“${phrase}”`)
            cl.executeCommand(command, args)
        })
        if (!listening) { cl.alert("macOS gives no speech recognition for your language and region. See Voice in docs/using.md"); return }
        cl.alert("Listening…")
        cl.host.after(cl.setting("seconds"), () => { if (mine === round) { stop(); cl.alert("Nothing recognised") } })
    }

    return {
        name: "voice", displayName: "Voice",
        description: "Runs a command that you say. Give Listen for a Command a key, press it and speak: a command's title, open and an app's name, or a phrase of your own. macOS recognises the speech on this Mac and asks for the microphone once. An experiment.",
        configurationDefaults: { "voice.enabled": false },
        configuration: {
            seconds: { type: "number", default: 5, minimum: 1, maximum: 30, description: "How long it listens." },
            phrases: {
                type: "array", default: [], description: "Your own phrases.",
                items: {
                    type: "object", additionalProperties: false, required: ["phrase", "command"],
                    properties: {
                        phrase: { type: "string", description: "What you say." },
                        command: { type: "string", format: "command", description: "The command it runs." },
                        args: { type: "object", description: "Arguments for the command." },
                    },
                },
            },
        },
        commands: [{ id: "voice.listen", title: "Listen for a Command", category: "Voice", icon: { symbol: "mic" }, run: listen }],
        dispose: stop,
    }
}, { spoken })
