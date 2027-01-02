/**
 * **Secrets** lists the names of what you keep in [Proton Pass](https://proton.me/pass) and in the Keychain of this Mac, such as a token for GitLab. Return copies the secret. `cmd+k` has Insert, which pastes it into the app in front, and Show Value.
 *
 * - **Proton Pass** needs its command line tool, which comes with a paid plan: `brew install proton-pass-cli`. The list then has a row to sign in, in the terminal and your browser. An entry with several secrets, such as a password and a hidden field, asks which one.
 * - **Keychain** has the passwords of the login keychain, as the app Keychain Access shows them. What apps made for themselves is left out. macOS asks before it gives one. Choose Allow: after "Always Allow", every program can read that one without a question. The passwords of Apple's app Passwords are not there, as macOS gives them to no other program.
 * - **GitHub** has the token that [GitHub's command line tool](https://cli.github.com) signed in with.
 *
 * `secrets.sources` says which of them you want, for example `["protonPass"]`.
 *
 * ## What is private
 *
 * - A secret is read when you pick it, and then only that entry. The launcher writes it nowhere, and keeps only which row you picked. Proton Pass gives the values together with the names; the launcher drops them at once.
 * - A copy is marked as private, as password managers do it, so a clipboard history such as Maccy leaves it out. It stays on the clipboard until you copy something else.
 * - Insert puts back what you had copied before. It cannot paste into a password field, as macOS keeps other programs out of it: the secret is then copied, and you press `cmd+v`.
 * - Show Value shows it for ten seconds, to anyone who sees your screen.
 * - While Proton Pass's tool is signed in, other programs of yours can ask it too. `pass-cli session create-lock` locks it after some minutes without use, and `pass-cli logout` signs out.
 *
 * ## Changelog
 *
 * - 0.1.0 (2027-01-02): Copies, inserts and shows secrets of Proton Pass, the Keychain and GitHub's tool.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `secret` (without its value).
 * - `secrets.copy`, `secrets.insert` and `secrets.show` with `{ secret }`, an item or its id. The id of GitHub's token is `github`.
 */

// Secrets of password managers: found by name, and read from them only once one is picked.

"use strict"

const { protonVaults, protonItems, protonSecrets, keychainItems, keychainPassword } = require("../lib/vaults.js")
const { pressing } = require("../lib/press.js")

const PROTON = "pass-cli"
const KEYCHAIN = "~/Library/Keychains/login.keychain-db"
const SECURITY = "/usr/bin/security"
const SHOWN_SECONDS = 10
// An app takes a pasted text a moment after the key.
const PASTE_SECONDS = 0.6

module.exports = (cl) => {
    const press = pressing(cl)
    const wait = (seconds) => new Promise((resolve) => { cl.host.after(seconds, () => resolve(undefined)) })
    const notice = (label, description, /** @type {any} */ more = { enabled: false }) => ({ label, description, alwaysShow: true, icon: { symbol: "exclamationmark.triangle" }, ...more })

    // What a tool prints is not repeated: it can hold a secret.
    async function proton(args, signal) {
        const { code, stdout, stderr } = await cl.exec(PROTON, [...args, "--output", "json"], { signal })
        if (code === 0) return stdout
        if (/\block(ed)?\b/i.test(stderr)) throw Object.assign(new Error("Proton Pass is locked"), { cmd: `${PROTON} session unlock`, title: "Unlock Proton Pass" })
        if (/log ?in|logged|authenticat|session|unauthori[sz]ed/i.test(stderr)) throw Object.assign(new Error("Proton Pass is not signed in"), { cmd: `${PROTON} login`, title: "Sign In to Proton Pass" })
        throw new Error("Proton Pass did not answer")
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
            return [error.cmd ? notice(error.title, error.message, { command: "terminal.run", args: { cmd: error.cmd, title: error.title, keepOpen: true } }) : notice(error.message, "")]
        }
    }

    async function rows(ctx, signal) {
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
        cl.host.clipboard.writePrivate(value)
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
        name: "secrets", displayName: "Secrets", version: "0.1.0",
        description: "Copies or pastes a token or a password from Proton Pass or the Keychain, or the token of GitHub's command line tool. The list has only their names.",
        categories: ["Text", "Developer Tools"],
        permissions: { "Control of Other Apps": "to paste" },
        privacy: "Proton Pass's tool gets the names and the secret that you pick from Proton's servers. The launcher sends nothing.",
        links: { "Proton Pass": "https://proton.me/pass", Keychain: "https://support.apple.com/guide/keychain-access/what-is-keychain-access-kyca1083/mac", "GitHub's command line tool": "https://cli.github.com" },
        configuration: {
            sources: {
                type: "array", items: { type: "string", enum: Object.keys(SOURCES) }, uniqueItems: true, default: Object.keys(SOURCES),
                description: "Where your secrets are, in the order of the list. One that is not installed is left out.",
            },
        },
        commands: [
            command("copy", "Copy Secret…", "Copies it, marked as private.", "doc.on.doc", copy),
            command("insert", "Insert Secret…", "Pastes it into the app in front, and puts back what you had copied.", "key", insert),
            command("show", "Show Value…", "Shows the secret on the screen for ten seconds.", "eye", show),
        ],
        sources: { secrets: { mode: "list", kinds: ["secret"], pickers: ["secrets"], rows } },
        pickers: [{ name: "secrets", title: "Secrets", placeholder: "Find a secret", description: "The names of your secrets in Proton Pass and the Keychain" }],
    }
}
