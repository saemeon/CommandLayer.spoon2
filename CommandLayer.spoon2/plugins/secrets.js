/**
 * **Secrets** lists the names of what you keep in [Proton Pass](https://proton.me/pass), [1Password](https://1password.com), [Bitwarden](https://bitwarden.com) and the Keychain of this Mac, such as a token for GitLab. `return` copies the secret. `cmd+k` has Insert, which pastes it into the app in front, and Show Value.
 *
 * ```launcher
 * # A secret is found by its name, and is never shown in the list
 * type secrets
 * press return
 * type git
 * ```
 *
 * > [!NOTE]
 * > Proton Pass, 1Password and Bitwarden are experimental: nobody has used them yet with a real account. Please [report](https://github.com/saemeon/CommandLayer.spoon2/issues) what does not work.
 *
 * - **Proton Pass** (experimental) needs its command line tool, which comes with a paid plan: `brew install proton-pass-cli`. The list then has a row to sign in, in the terminal and your browser. An entry with several secrets, such as a password and a hidden field, asks which one.
 * - **1Password** (experimental) needs its app and its command line tool: `brew install 1password-cli`. In the app, turn on **Integrate with 1Password CLI** under Settings, Developer, and Touch ID under Settings, Security. The app then asks you, and not the launcher.
 * - **Bitwarden** (experimental) needs its command line tool: `brew install bitwarden-cli`. The list has a row to sign in, in the terminal, and a row to unlock. It unlocks with Touch ID if Bitwarden's app allows that, and else asks for the master password. The tool shows what it last fetched, which it does after each unlock.
 * - **Keychain** has the passwords of the login keychain, as the app Keychain Access shows them. What apps made for themselves is left out. macOS asks before it gives one. Choose Allow: after "Always Allow", every program can read that one without a question. The passwords of Apple's app Passwords are not there, as Apple has no way for other programs to ask for them.
 * - **GitHub** has the token that [GitHub's command line tool](https://cli.github.com) signed in with.
 *
 * `secrets.sources` says which of them you want, for example `["protonPass"]`. The names are `protonPass`, `onePassword`, `bitwarden`, `keychain` and `github`.
 *
 * ## What is private
 *
 * - A secret is read when you pick it, and then only that entry. The launcher writes it nowhere. To put what you use first, it keeps which row you picked, with the name of the entry or its account, in `state.json`. Proton Pass and Bitwarden give the values together with the names; the launcher drops them at once.
 * - A copy is marked as private, as password managers do it, so a clipboard history such as Maccy leaves it out. After 90 seconds it is taken off the clipboard, unless you copied something else or the launcher loaded again meanwhile.
 * - Insert puts back what you had copied before. It cannot paste into a password field, as macOS keeps other programs out of it: the secret is then copied, and you press `cmd+v`.
 * - Show Value shows it for ten seconds, to anyone who sees your screen.
 * - While Proton Pass's tool is signed in, other programs of yours can ask it too. `pass-cli session create-lock` locks it after some minutes without use, and `pass-cli logout` signs out.
 * - Bitwarden's tool gives a key that opens the vault. The launcher keeps it in memory only, and forgets it after 15 minutes without use and when it loads again. The tool takes the key as a variable, which other programs of yours could read while the tool runs. The master password goes to that tool and is kept nowhere. An entry with "Master password re-prompt" asks for it each time.
 *
 * ## Changelog
 *
 * - 0.2.4 (2027-01-02): No change for you: shared code.
 * - 0.2.3 (2027-01-02): `cmd+return` types or pastes a secret into the app in front.
 * - 0.2.2 (2027-01-02): A copied secret is taken off the clipboard after 90 seconds.
 * - 0.2.1 (2027-01-02): Lists the secrets of the Keychain, Proton Pass, 1Password and Bitwarden; only GitHub's token was there.
 * - 0.2.0 (2027-01-02): Has 1Password and Bitwarden.
 * - 0.1.0 (2027-01-02): Copies, inserts and shows secrets of Proton Pass, the Keychain and GitHub's tool.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `secret` (without its value).
 * - `secrets.copy`, `secrets.insert` and `secrets.show` with `{ secret }`, an item or its id. The id of GitHub's token is `github`.
 */

// Secrets of password managers: found by name, and read from them only once one is picked.

"use strict"

const { protonVaults, protonItems, protonSecrets, onePasswordItems, onePasswordSecrets, bitwardenItems, bitwardenSecrets, keychainItems, keychainPassword } = require("../lib/vaults.js")
const { pressing } = require("../lib/press.js")
const { waiting } = require("../lib/wait.js")

const PROTON = "pass-cli"
const ONE_PASSWORD = "op"
const ONE_PASSWORD_HELP = "https://www.1password.dev/cli/app-integration/"
const BITWARDEN = "bw"
// The key that opens Bitwarden's vault is forgotten when it was not used for so long.
const BITWARDEN_SECONDS = 15 * 60
const KEYCHAIN = "~/Library/Keychains/login.keychain-db"
const SECURITY = "/usr/bin/security"
const SHOWN_SECONDS = 10
const COPIED_SECONDS = 90
// An app takes a pasted text a moment after the key.
const PASTE_SECONDS = 0.6

module.exports = (cl) => {
    const press = pressing(cl)
    const wait = waiting(cl)
    const notice = (label, description, /** @type {any} */ more = { enabled: false }) => ({ label, description, alwaysShow: true, icon: { symbol: "exclamationmark.triangle" }, ...more })

    // What a tool prints is not repeated: it can hold a secret.
    async function proton(args, signal) {
        const { code, stdout, stderr } = await cl.exec(PROTON, [...args, "--output", "json"], { signal })
        if (code === 0) return stdout
        if (/\block(ed)?\b/i.test(stderr)) throw Object.assign(new Error("Proton Pass is locked"), { cmd: `${PROTON} session unlock`, title: "Unlock Proton Pass" })
        if (/log ?in|logged|authenticat|session|unauthori[sz]ed/i.test(stderr)) throw Object.assign(new Error("Proton Pass is not signed in"), { cmd: `${PROTON} login`, title: "Sign In to Proton Pass" })
        throw new Error("Proton Pass did not answer")
    }

    // Its app asks the person, with Touch ID if they use it there.
    async function onePassword(args, signal) {
        const { code, stdout, stderr } = await cl.exec(ONE_PASSWORD, [...args, "--format", "json"], { signal })
        if (code === 0) return stdout
        if (/dismissed|denied|authorization timeout/i.test(stderr)) throw new Error("1Password was not allowed")
        if (/no accounts? |sign(ed)? ?in|desktop app|1password app/i.test(stderr)) throw Object.assign(new Error("Its app is closed, or Integrate with 1Password CLI is off there"), { title: "Connect 1Password", command: "system.open", args: { target: ONE_PASSWORD_HELP, title: "1Password's page" } })
        throw new Error("1Password did not answer")
    }

    // ----- Bitwarden: its tool opens the vault with a key that whoever unlocked it has to keep -----

    /** @type {string | null} */
    let session = null
    let uses = 0

    function keep(key) {
        session = key
        const use = ++uses
        cl.host.after(BITWARDEN_SECONDS, () => { if (use === uses) session = null })
    }

    const keyIn = ({ code, stdout }) => code === 0 ? /^[A-Za-z0-9+/]{40,}={0,2}$/m.exec(stdout.trim())?.[0] : undefined

    /** Unlocks the vault, with Touch ID through Bitwarden's app or with the master password. Tells how, or false when the person left it. */
    async function unlock(why = "") {
        // Without an input it ends where it would ask for the password itself.
        let key = why ? undefined : keyIn(await cl.exec(BITWARDEN, ["unlock", "--raw"], { input: "" }))
        const how = key ? "touchId" : "password"
        if (!key) {
            const password = await cl.host.secrets.askOnce("Bitwarden: Master Password", why || "It opens your vault for Secrets, and is kept nowhere.")
            if (!password) return false
            // Through the input: arguments and variables of a program can be read by others.
            key = keyIn(await cl.exec(BITWARDEN, ["unlock", "--raw", "--nointeraction", "--passwordfile", "/dev/stdin"], { input: `${password}\n` }))
            if (!key) throw new Error("Bitwarden did not take this password")
        }
        keep(key)
        return how
    }

    const UNLOCK = { title: "Unlock Bitwarden", command: "secrets.unlockBitwarden", args: {} }

    async function bitwarden(args, signal) {
        if (session) {
            const { code, stdout, stderr } = await cl.exec(BITWARDEN, [...args, "--nointeraction"], { signal, env: { BW_SESSION: session } })
            if (code === 0) { keep(session); return stdout }
            if (!/locked|not logged in/i.test(stderr)) throw new Error("Bitwarden did not answer")
            session = null
        }
        const { stdout } = await cl.exec(BITWARDEN, ["status", "--nointeraction"], { signal })
        if (/"status": *"unauthenticated"/.test(stdout)) throw Object.assign(new Error("Bitwarden is not signed in"), { cmd: "bw login", title: "Sign In to Bitwarden" })
        throw Object.assign(new Error("Bitwarden is locked"), UNLOCK)
    }

    async function unlockBitwarden() {
        try {
            if (!await unlock()) return FAILED
        } catch (error) {
            cl.alert(error.message)
            return FAILED
        }
        // Its tool shows what it fetched last. Without the internet that is what there is.
        await cl.exec(BITWARDEN, ["sync", "--nointeraction"], { env: { BW_SESSION: session ?? "" } })
        return cl.executeCommand("quickOpen", { picker: "secrets" })
    }

    async function readBitwarden([item]) {
        const get = async () => bitwardenSecrets(await bitwarden(["get", "item", item]))
        /** @type {false | "touchId" | "password"} */
        let opened = false
        let found
        try {
            found = await get()
        } catch (error) {
            if (error.command !== UNLOCK.command) throw error
            opened = await unlock()
            if (!opened) return null
            found = await get()
        }
        if (found.isGuarded && opened !== "password" && !await unlock("This entry asks for it each time.")) return null
        return found.secrets
    }

    const SOURCES = {
        protonPass: {
            title: "Proton Pass", symbol: "lock.shield", isThere: () => cl.host.hasProgram(PROTON),
            async list(signal) {
                const vaults = protonVaults(await proton(["vault", "list"], signal))
                const items = await Promise.all(vaults.map(async (vault) => protonItems(await proton(["item", "list", `--share-id=${vault.share}`], signal), vault)))
                return items.flat().map(({ share, item, title, about }) => ({ key: [share, item], title, about }))
            },
            read: async ([share, item]) => protonSecrets(await proton(["item", "view", `--share-id=${share}`, `--item-id=${item}`])),
        },
        onePassword: {
            title: "1Password", symbol: "lock.shield", isThere: () => cl.host.hasProgram(ONE_PASSWORD),
            list: async (signal) => onePasswordItems(await onePassword(["item", "list"], signal)).map(({ vault, item, title, about }) => ({ key: [vault, item], title, about })),
            read: async ([vault, item]) => onePasswordSecrets(await onePassword(["item", "get", item, ...(vault ? [`--vault=${vault}`] : []), "--reveal"])),
        },
        bitwarden: {
            title: "Bitwarden", symbol: "lock.shield", isThere: () => cl.host.hasProgram(BITWARDEN),
            list: async (signal) => bitwardenItems(await bitwarden(["list", "items"], signal)).map(({ item, title, about }) => ({ key: [item], title, about })),
            read: readBitwarden,
        },
        keychain: {
            title: "Keychain", symbol: "key", isThere: () => true,
            async list(signal) {
                const { code, stdout } = await cl.exec(SECURITY, ["dump-keychain", cl.host.expand(KEYCHAIN)], { signal })
                if (code !== 0) throw new Error("The Keychain could not be read")
                return keychainItems(stdout).map(({ isWeb, service, account, title }) => ({ key: [isWeb ? "web" : "", service, account], title, about: [account, service !== title && service].filter(Boolean).join(" · ") }))
            },
            async read([isWeb, service, account]) {
                const { code, stderr } = await cl.exec(SECURITY, [isWeb ? "find-internet-password" : "find-generic-password", "-s", service, ...(account ? ["-a", account] : []), "-g", cl.host.expand(KEYCHAIN)])
                if (code !== 0) throw new Error("macOS did not give this password")
                const value = keychainPassword(stderr)
                return value ? [{ name: "Password", value }] : []
            },
        },
        github: {
            title: "GitHub", symbol: "key", isThere: () => cl.host.hasProgram("gh"),
            list: async () => [{ key: [], title: "GitHub Token", about: "of its command line tool" }],
            async read() {
                const { code, stdout } = await cl.exec("gh", ["auth", "token"])
                if (code !== 0) throw Object.assign(new Error("GitHub's tool is not signed in"), { cmd: "gh auth login", title: "Sign In to GitHub" })
                return stdout.trim() ? [{ name: "Token", value: stdout.trim() }] : []
            },
        },
    }

    const idOf = (name, key) => key.length ? `${name} ${JSON.stringify(key)}` : name

    async function rowsOf(name, signal) {
        const { title, symbol, list } = SOURCES[name]
        try {
            return (await list(signal)).map((entry) => ({
                kind: "secret", id: idOf(name, entry.key), label: entry.title, description: [title, entry.about].filter(Boolean).join(" · "), icon: { symbol }, command: "secrets.copy",
            }))
        } catch (error) {
            if (signal?.aborted) return []
            if (error.cmd) return [notice(error.title, error.message, { command: "terminal.run", args: { cmd: error.cmd, title: error.title, keepOpen: true } })]
            return [error.command ? notice(error.title, error.message, { command: error.command, args: error.args }) : notice(error.message, "")]
        }
    }

    async function rows(query, ctx, signal) {
        const wanted = cl.setting("sources").filter((name) => SOURCES[name].isThere())
        const found = (await Promise.all(wanted.map((name) => rowsOf(name, signal)))).flat()
        return found.length ? found : [notice("No secrets found", wanted.length ? "" : "None of the sources in secrets.sources is there")]
    }

    /** The secret of an entry, or nothing when there is none or the question was left. */
    async function read(secret) {
        const id = typeof secret === "string" ? secret : secret?.id ?? ""
        const [, name, key] = /^(\w+)(?: (\[.*\]))?$/s.exec(id) ?? []
        if (!Object.hasOwn(SOURCES, name ?? "")) { cl.alert("There is no such secret"); return undefined }
        try {
            const found = await SOURCES[name].read(JSON.parse(key ?? "[]"))
            if (!found) return undefined
            if (!found.length) { cl.alert("This entry has no secret"); return undefined }
            if (found.length === 1) return found[0].value
            // By its place, so that no value is in a row.
            const place = await cl.executeCommand("quickOpen.input", { placeholder: "Which one", options: found.map((each, index) => ({ label: each.name, value: index })) })
            return found[place]?.value
        } catch (error) {
            cl.alert(error instanceof SyntaxError ? "There is no such secret" : error.message)
            return undefined
        }
    }

    const FAILED = { code: 1 }

    async function copy({ secret }) {
        const value = await read(secret)
        if (value === undefined) return FAILED
        cl.host.after(COPIED_SECONDS, cl.host.clipboard.lend(value, { isPutBack: false }))
        cl.alert("Copied")
        return undefined
    }

    async function insert({ secret }, ctx) {
        const value = await read(secret)
        if (value === undefined) return FAILED
        const putBack = cl.host.clipboard.lend(value)
        // A password field takes no key from a program, so the copy stays for the person's own cmd+v.
        if (!await new Promise((resolve) => { press(["cmd"], "v", "Copied, not pasted", ctx, resolve) })) return FAILED
        await wait(PASTE_SECONDS)
        putBack()
        return undefined
    }

    async function show({ secret }) {
        const value = await read(secret)
        if (value === undefined) return FAILED
        cl.host.alert(value, SHOWN_SECONDS)
        return undefined
    }

    const SECRET = { kind: "secret", pick: "secrets", placeholder: "Which secret", empty: "No secrets found" }
    const command = (id, title, description, symbol, run) => ({ id: `secrets.${id}`, title, description, category: "Secrets", keywords: ["token", "password", "key"], icon: { symbol }, args: { secret: SECRET }, run })

    return {
        name: "secrets", displayName: "Secrets", version: "0.2.4",
        description: "Copies or pastes a token or a password from Proton Pass, 1Password, Bitwarden or the Keychain, or the token of GitHub's command line tool. The list has only their names.",
        categories: ["Text", "Developer Tools"],
        permissions: { "Control of Other Apps": "to paste" },
        privacy: "The tool of your password manager gets the names and the secret that you pick, from its app or its servers. The launcher sends nothing.",
        links: { "Proton Pass": "https://proton.me/pass", "1Password": "https://1password.com", Bitwarden: "https://bitwarden.com", Keychain: "https://support.apple.com/guide/keychain-access/what-is-keychain-access-kyca1083/mac", "GitHub's command line tool": "https://cli.github.com" },
        configuration: {
            sources: {
                type: "array", items: { type: "string", enum: Object.keys(SOURCES) }, uniqueItems: true, default: Object.keys(SOURCES),
                description: "Where your secrets are, in the order of the list. One that is not installed is left out.",
            },
        },
        context: { bitwardenCliInstalled: { title: "Bitwarden's command line tool", instant: true, get: () => cl.host.hasProgram(BITWARDEN), hint: "brew install bitwarden-cli" } },
        commands: [
            command("copy", "Copy Secret…", "Copies it, marked as private.", "doc.on.doc", copy),
            command("insert", "Insert Secret…", "Pastes it into the app in front, and puts back what you had copied.", "key", insert),
            command("show", "Show Value…", "Shows the secret on the screen for ten seconds.", "eye", show),
            { id: "secrets.unlockBitwarden", title: "Unlock Bitwarden", description: "Opens the vault for 15 minutes without use, with Touch ID or the master password.", category: "Secrets", requires: ["bitwardenCliInstalled"], icon: { symbol: "lock.open" }, run: unlockBitwarden },
        ],
        keybindings: [{ key: "cmd+enter", command: "secrets.insert", when: "viewItem == 'secret'" }],
        sources: { secrets: { mode: "list", kinds: ["secret"], pickers: ["secrets"], rows } },
        pickers: [{ name: "secrets", title: "Secrets", placeholder: "Find a secret", description: "The names of your secrets in password managers and the Keychain" }],
    }
}
