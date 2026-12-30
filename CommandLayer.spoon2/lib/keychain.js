// A key or password of a plugin, in macOS's Keychain and not in `settings.json`.

"use strict"

const SECURITY = "/usr/bin/security"

/**
 * The secrets of one service, by account.
 * @param {any} cl The plugin's `cl`
 * @param {string} service What the secrets are for, such as "CommandLayer qBittorrent"
 * @returns {{ get: (account: string) => Promise<string>, ask: (account: string, title: string) => any }}
 *   `get` gives the secret, or "". `ask` lets the person type it in the terminal, into the
 *   Keychain's own question, so it is never in the launcher
 */
module.exports = (cl, service) => ({
    async get(account) {
        const { code, stdout } = await cl.exec(SECURITY, ["find-generic-password", "-s", service, "-a", account, "-w"])
        return code === 0 ? stdout.trim() : ""
    },
    ask: (account, title) => cl.executeCommand("terminal.run", { cmd: ["security", "add-generic-password", "-U", "-s", service, "-a", account, "-w"], title }),
})
