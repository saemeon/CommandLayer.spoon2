// Settings: every setting with its value now, as VS Code's settings editor lists them. It only
// reads; a pick opens settings.json, where they are changed.

"use strict"

const VALUE_LENGTH = 40
const CHOICES_LENGTH = 80

// By the key alone, so a setting that only sounds like a secret is hidden too.
const SECRET = /token|passw|passphrase|secret|credential|(?:api|access|private)[-_.]?key/i

const counted = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`

/**
 * Gives a value in short: a list or an object by its size, a long text cut.
 * @param {any} value
 * @returns {string}
 */
function short(value) {
    if (value === undefined || value === null) return "not set"
    if (Array.isArray(value)) return counted(value.length, "item")
    if (typeof value === "object") return counted(Object.keys(value).length, "key")
    if (typeof value !== "string") return String(value)
    // Cut by whole characters: half of an emoji is not one.
    const letters = [...value]
    return JSON.stringify(letters.length > VALUE_LENGTH ? `${letters.slice(0, VALUE_LENGTH).join("")}…` : value)
}

function choices(values) {
    if (!values?.length) return ""
    const text = `one of ${values.map(short).join(", ")}`
    return text.length > CHOICES_LENGTH ? "" : text
}

// The kernel matches a limited length of keywords, so each word is given once and the short ones
// are left out. The label holds the plugin's name already; it comes first here all the same.
function keywords({ key, description = "" }) {
    const words = description.match(/[\p{L}\p{N}]{3,}/gu) ?? []
    return [...new Set([key.split(".")[0], ...words])]
}

function plugin(cl) {
    function row(entry) {
        const details = [
            SECRET.test(entry.key) ? "hidden" : short(entry.value),
            entry.modified && "modified",
            choices(entry.enum),
            entry.description,
        ]
        return {
            kind: "setting", id: entry.key, label: entry.key, description: details.filter(Boolean).join(" · "),
            keywords: keywords(entry), icon: { symbol: "gearshape" }, command: "workbench.openSettings",
        }
    }

    function rows() {
        const all = cl.getConfiguration()
        return [...all.filter((entry) => entry.modified), ...all.filter((entry) => !entry.modified)].map(row)
    }

    return {
        name: "settings", displayName: "Settings List",
        description: "Lists every setting with its value in the launcher.",
        commands: [
            {
                id: "settings.open", title: "Open Settings", category: "Preferences", icon: { symbol: "gearshape" },
                run: () => cl.executeCommand("quickOpen", { query: "settings " }),
            },
            {
                id: "settings.copy", title: "Copy Setting", category: "Preferences", icon: { symbol: "doc.on.doc" }, palette: false,
                args: { setting: { kind: "setting", placeholder: "Which setting" } },
                // A keybinding names a setting by its key.
                run: async ({ setting }) => {
                    const key = typeof setting === "string" ? setting : setting?.id
                    const entry = cl.getConfiguration().find((each) => each.key === key)
                    if (!entry) { cl.alert(`There is no setting "${key}"`); return }
                    await cl.executeCommand("system.copy", { text: `${JSON.stringify(key)}: ${JSON.stringify(entry.value ?? null)}` })
                    cl.alert(`Copied ${key}`)
                },
            },
        ],
        sources: { settings: { mode: "list", kinds: ["setting"], rows } },
        pickers: [{
            name: "settings", description: "Every setting with its value now.", title: "Settings", prefix: "settings ", placeholder: "Search settings",
            sources: ["settings"], order: "given", empty: "No matching settings",
        }],
    }
}

module.exports = Object.assign(plugin, { short })
