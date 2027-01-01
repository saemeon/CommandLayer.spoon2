// Secret settings, in Hammerspoon's own part of the macOS Keychain. The person types one into a macOS
// dialog that hides it, and it goes nowhere else: no console, no file, no program's arguments.

"use strict"

const SERVICE = "CommandLayer"

const DIALOG = [
    "on run argv",
    "activate",
    "set answer to display dialog (item 1 of argv) with title (item 2 of argv) default answer \"\" with hidden answer buttons {\"Cancel\", \"Save\"} default button 2 cancel button 1",
    "return text returned of answer",
    "end run",
]
// AppleScript's number for Cancel.
const CANCELLED = "-128"

/**
 * @param {string} key The setting, as `<plugin>.<key>`
 * @param {string} title
 * @param {string} secret
 */
const keep = (key, title, secret) => hs.keychain.set(SERVICE, key, secret, { label: `Command Layer ${title}` })

module.exports = (host) => ({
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
            const { code, stdout, stderr } = await host.exec("/usr/bin/osascript", [...DIALOG.flatMap((line) => ["-e", line]), [title, description].filter(Boolean).join("\n\n"), "Command Layer"])
            if (code !== 0 && !stderr.includes(CANCELLED)) throw new Error("macOS did not show the dialog")
            const secret = stdout.trim()
            if (code !== 0 || !secret) return false
            keep(key, title, secret)
            return true
        },

        /** Keeps a secret that a plugin made itself, in place of the one before. */
        set: keep,

        /** @returns {boolean} Whether there was one */
        delete: (key) => hs.keychain.remove(SERVICE, key),
    },
})
