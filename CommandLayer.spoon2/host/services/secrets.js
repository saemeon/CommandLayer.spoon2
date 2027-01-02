// Secret settings, in Hammerspoon's own part of the macOS Keychain. The person types one into a macOS
// dialog that hides it, and it goes nowhere else: no console, no file, no program's arguments.

"use strict"

const SERVICE = "CommandLayer"

const DIALOG = [
    "on run argv",
    "activate",
    "set answer to display dialog (item 1 of argv) with title (item 2 of argv) default answer \"\" with hidden answer buttons {\"Cancel\", item 3 of argv} default button 2 cancel button 1",
    "return text returned of answer",
    "end run",
]
// AppleScript's number for Cancel.
const CANCELLED = "-128"

module.exports = (host) => {
    /** What the person types, as `osascript` prints it, or null after Cancel. */
    async function typed(title, description, button) {
        const { code, stdout, stderr } = await host.exec("/usr/bin/osascript", [...DIALOG.flatMap((line) => ["-e", line]), [title, description].filter(Boolean).join("\n\n"), "Command Layer", button])
        if (code !== 0 && !stderr.includes(CANCELLED)) throw new Error("macOS did not show the dialog")
        return code === 0 ? stdout.replace(/\n$/, "") : null
    }

    return {
        secrets: {
            /**
             * @param {string} key The setting, as `<plugin>.<key>`
             * @returns {Promise<string | null>} Null when there is none; rejects when the Keychain cannot be read
             */
            get: (key) => hs.keychain.get(SERVICE, key),

            /** @returns {string[]} The settings that have one */
            keys() {
                if (!hs.keychain.isAvailable) return []
                try {
                    return hs.keychain.items(SERVICE).map((item) => item.account)
                } catch (error) {
                    host.log("error", `the Keychain could not be read: ${error.message}`)
                    return []
                }
            },

            /**
             * Asks the person for a secret and keeps it.
             * @param {string} key
             * @param {string} title What is asked for, such as "Todoist: Token"
             * @param {string} [description]
             * @returns {Promise<boolean>} Whether one was saved
             */
            async ask(key, title, description = "") {
                if (!hs.keychain.isAvailable) throw new Error("This copy of Hammerspoon cannot use the Keychain")
                const secret = (await typed(title, description, "Save"))?.trim()
                if (!secret) return false
                hs.keychain.set(SERVICE, key, secret, { label: `Command Layer ${title}` })
                return true
            },

            /**
             * Asks the person for a secret that is kept nowhere.
             * @param {string} title
             * @param {string} [description]
             * @returns {Promise<string | null>} Null when they left it
             */
            askOnce: async (title, description = "") => (await typed(title, description, "OK")) || null,

            /** @returns {boolean} Whether there was one */
            delete: (key) => hs.keychain.remove(SERVICE, key),
        },
    }
}
