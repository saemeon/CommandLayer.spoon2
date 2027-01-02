// The plugin Secrets: names from what the tools print, and a value only for the one that is picked.

"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, plugin, tick } = require("./fakehost.js")
const { keychainItems, keychainPassword } = require("../CommandLayer.spoon2/lib/vaults.js")

// Made up, in the form of pass-cli 2, which gives the values with the names.
const entry = (id, title, content, more = {}) => ({ id, share_id: "S1", state: "Active", content: { title, note: "", content, extra_fields: [], ...more } })
const TOKEN = "value-of-gitlab"
const HIDDEN = "value-of-recovery"
const KEYCHAIN = "value of keychain"
const GITHUB = "value-of-gh"
const ITEMS = [
    entry("-a==", "GitLab Token", { Login: { username: "ada", password: TOKEN, totp_uri: "otpauth://totp/x?secret=value-of-totp" } }),
    entry("b", "Server", { Login: { email: "ada@example.com", password: "value-of-server" } }, { extra_fields: [{ name: "Recovery Key", content: { Hidden: HIDDEN } }, { name: "Account", content: { Text: "42" } }] }),
    entry("c", "Alias", { Alias: null }),
    entry("d", "Codes", { Note: null }, { note: "value-of-note" }),
    { ...entry("e", "Old", { Login: { password: "value-of-old" } }), state: "Trashed" },
    entry("f", "Empty", { Login: { username: "ada", password: "" } }),
    entry("g", "API", { Custom: { sections: [{ section_name: "Keys", section_fields: [{ name: "Key", content: { Hidden: "value-of-custom" } }] }] } }),
]
// Made up, in the form of op 2 and bw.
const OP = [
    { id: "o1", title: "Registry", category: "LOGIN", vault: { id: "V1", name: "Private" }, additional_information: "ada" },
    { id: "o2", title: "Diary", category: "SECURE_NOTE", vault: { id: "V1", name: "Private" }, additional_information: "value-of-first-line" },
    { id: "o3", title: "Scan", category: "DOCUMENT", vault: { id: "V1", name: "Private" } },
]
const OP_FIELDS = {
    o1: [{ id: "username", type: "STRING", purpose: "USERNAME", label: "username", value: "ada" }, { id: "password", type: "CONCEALED", purpose: "PASSWORD", label: "password", value: "value-of-registry" }, { id: "x", type: "CONCEALED", section: { id: "s", label: "Deploy" }, label: "token", value: "value-of-deploy" }, { id: "t", type: "OTP", label: "code", value: "value-of-otp" }, { id: "notesPlain", type: "STRING", purpose: "NOTES", label: "notesPlain", value: "a remark" }, { id: "e", type: "CONCEALED", label: "empty" }],
    o2: [{ id: "notesPlain", type: "STRING", purpose: "NOTES", label: "notesPlain", value: "value-of-diary" }],
}
const SESSION = `${"Ab1+".repeat(21)}Ab==`
const MASTER = " value of master "
const BW = [
    { id: "w1", type: 1, name: "Forge", login: { username: "ada", password: "value-of-forge", totp: "value-of-totp" }, fields: [{ name: "Plain", value: "x", type: 0 }], notes: "a remark" },
    { id: "w2", type: 3, name: "Card", card: { number: "value-of-card", code: "value-of-code" }, fields: [{ name: "PIN", value: "value-of-pin", type: 1 }] },
    { id: "w3", type: 2, name: "Plan", notes: "value-of-plan" },
    { id: "w4", type: 5, name: "Server Key", sshKey: { privateKey: "value-of-key", publicKey: "x" }, reprompt: 1 },
    { id: "w5", type: 1, name: "Gone", login: { password: "value-of-gone" }, deletedDate: "2026-01-01" },
]
const block = (type, lines) => `keychain: "/me/login.keychain-db"\nversion: 512\nclass: "${type}"\nattributes:\n${lines.map((line) => `    ${line}`).join("\n")}\n`
const DUMP = [
    block("genp", ['0x00000007 <blob>="Build Server"', '"acct"<blob>="ada"', '"desc"<blob>=<NULL>', '"svce"<blob>="build"']),
    block("inet", ['0x00000007 <blob>="git.example.com"', '"acct"<blob>="ada"', '"srvr"<blob>="git.example.com"']),
    block("genp", ['0x00000007 <blob>=0x5AC3BC72696368  "Z\\303\\274rich"', '"acct"<blob>=<NULL>', '"svce"<blob>="zurich"']),
    block("genp", ['0x00000007 <blob>="Browser Safe Storage"', '"acct"<blob>="Browser"', '"svce"<blob>="Browser Safe Storage"']),
    block("genp", ['0x00000007 <blob>="com.example.app"', '"acct"<blob>="x"', '"svce"<blob>="com.example.app"']),
    block("genp", ['0x00000007 <blob>="My Note"', '"acct"<blob>=<NULL>', '"desc"<blob>="secure note"', '"svce"<blob>="My Note"']),
    block("0x80001000 ", ['"alis"<blob>="A certificate"']),
].join("")

function world({ settings = {}, answers = /** @type {(...call: any[]) => any} */ (() => undefined), services = {}, plugins = [] } = {}) {
    const events = []
    const host = {
        expand: (path) => path.replace("~", "/me"), heldModifiers: () => [],
        after: (seconds, fn) => { if (seconds < 60) setImmediate(fn); else events.push(["later", seconds, fn]) },
        alert: (text, seconds) => { events.push(["alert", text, seconds]) },
        keyStroke: (modifiers, key) => { events.push(["key", `${modifiers.join("+")}+${key}`]) },
        clipboard: { read: () => null, writePrivate: (text) => { events.push(["private", text]) }, lend: (text, { isPutBack = true } = {}) => { events.push([isPutBack ? "lend" : "private", text]); return () => { events.push(["back"]) } } },
        answers: (command, args, options) => answers(command, args, options) ?? (command === "pass-cli"
            ? { stdout: JSON.stringify(args[0] === "vault" ? { vaults: [{ name: "Work", share_id: "S1" }] } : args[1] === "list" ? { items: ITEMS, folders: [] } : { item: ITEMS.find(({ id }) => args.includes(`--item-id=${id}`)), attachments: [] }) }
            : command === "gh" ? { stdout: `${GITHUB}\n` }
                : args[0] === "dump-keychain" ? { stdout: DUMP } : { stdout: DUMP, stderr: `password: "${KEYCHAIN}"\n` }),
        ...services,
    }
    const made = setup([...["workbench", "secrets", ...plugins].map(plugin)], { settings: JSON.stringify(settings), services: host })
    assert.deepEqual(made.problems, [])
    const settle = async () => { for (let i = 0; i < 12; i++) await tick() }
    const rows = async () => { made.kernel.enter({ picker: "secrets" }); await settle(); return made.host.view.rows }
    return { ...made, events, rows, settle }
}
const ONLY = (name) => ({ settings: { "secrets.sources": [name] } })
const proton = (id) => `protonPass ${JSON.stringify(["S1", id])}`

describe("the list of secrets", () => {
    it("has the names of several sources, and no value", async () => {
        const made = world({ settings: { "secrets.sources": ["protonPass", "keychain", "github"] } })
        const rows = await made.rows()
        assert.deepEqual(rows.map(({ label, description }) => [label, description]), [
            ["GitLab Token", "Proton Pass · Work · ada"], ["Server", "Proton Pass · Work · ada@example.com"], ["Codes", "Proton Pass · Work · Note"],
            ["Empty", "Proton Pass · Work · ada"], ["API", "Proton Pass · Work · Custom"],
            ["Build Server", "Keychain · ada · build"], ["git.example.com", "Keychain · ada"], ["Zürich", "Keychain · zurich"],
            ["GitHub Token", "GitHub · of its command line tool"],
        ])
        assert.ok(!JSON.stringify([rows, made.host.logs, made.host.saved, made.events]).includes("value"))
        // Only names were asked for.
        assert.deepEqual(made.host.execs.map(({ command, args }) => [command, args[0], args[1]]).sort(), [["/usr/bin/security", "dump-keychain", "/me/Library/Keychains/login.keychain-db"], ["pass-cli", "item", "list"], ["pass-cli", "vault", "list"]])
    })

    it("has only the sources that are wanted and there", async () => {
        assert.deepEqual((await world(ONLY("github")).rows()).map(({ label }) => label), ["GitHub Token"])
        assert.deepEqual((await world({ ...ONLY("protonPass"), services: { hasProgram: () => false } }).rows()).map(({ label }) => label), ["No secrets found"])
    })

    it("offers to sign in or to unlock, and keeps the other sources and what the tool printed to itself", async () => {
        for (const [stderr, label, more] of [["Error: not logged in value-x", "Sign In to Proton Pass", "pass-cli login"], ["The session is locked", "Unlock Proton Pass", "pass-cli session unlock"], ["value-x broke", "Proton Pass did not answer", undefined]]) {
            const ran = []
            const made = world({ settings: { "secrets.sources": ["protonPass", "github"] }, answers: (command) => command === "pass-cli" ? { code: 1, stderr } : undefined })
            made.kernel.use(() => ({ name: "terminal", commands: [{ id: "terminal.run", run: ({ cmd }) => { ran.push(cmd) } }] }))
            made.kernel.start({ settings: JSON.stringify({ "secrets.sources": ["protonPass", "github"] }) })
            const rows = await made.rows()
            assert.deepEqual(rows.map((row) => row.label), [label, "GitHub Token"])
            assert.ok(!JSON.stringify([rows, made.host.logs, made.events]).includes("value"))
            if (more) { await made.host.pick(label); await made.settle(); assert.deepEqual(ran, [more]) }
        }
    })

    it("says that an answer could not be read, without repeating it", async () => {
        const made = world({ ...ONLY("protonPass"), answers: (command) => command === "pass-cli" ? { stdout: '{ "value" ' } : undefined })
        const rows = await made.rows()
        assert.ok(!JSON.stringify([rows, made.host.logs]).includes("value"))
        assert.match(rows[0].label, /could not be read/)
    })
})

describe("a picked secret", () => {
    it("is copied as private, read only then and only that one", async () => {
        const made = world(ONLY("protonPass"))
        await made.rows()
        made.host.execs.length = 0
        await made.host.pick("GitLab Token")
        await made.settle()
        assert.deepEqual(made.host.execs.map(({ args }) => args), [["item", "view", "--share-id=S1", "--item-id=-a==", "--output", "json"]])
        assert.deepEqual(made.events.map(([what, value]) => [what, value]), [["private", TOKEN], ["later", 90], ["alert", "Copied"]])
        // Then it is off the clipboard.
        made.events[1][2]()
        assert.deepEqual(made.events.at(-1), ["back"])
        assert.ok(!JSON.stringify([made.host.saved, made.host.logs]).includes("value"))
    })

    it("comes from the Keychain and from GitHub's tool too", async () => {
        const made = world()
        await made.kernel.executeCommand("secrets.copy", { secret: 'keychain ["","build","ada"]' })
        assert.deepEqual(made.host.execs.at(-1).args, ["find-generic-password", "-s", "build", "-a", "ada", "-g", "/me/Library/Keychains/login.keychain-db"])
        await made.kernel.executeCommand("secrets.copy", { secret: 'keychain ["web","git.example.com","ada"]' })
        assert.equal(made.host.execs.at(-1).args[0], "find-internet-password")
        await made.kernel.executeCommand("secrets.copy", { secret: "github" })
        assert.deepEqual(made.events.filter(([what]) => what === "private").map(([, text]) => text), [KEYCHAIN, KEYCHAIN, GITHUB])
    })

    it("asks which one when an entry has several, by their names only", async () => {
        const made = world()
        const running = made.kernel.executeCommand("secrets.copy", { secret: proton("b") })
        await made.settle()
        assert.deepEqual(made.host.labels(), ["Password", "Recovery Key"])
        assert.ok(!JSON.stringify(made.host.view.rows).includes("value"))
        await made.host.pick("Recovery Key")
        await running
        assert.deepEqual(made.events[0], ["private", HIDDEN])
        assert.ok(!JSON.stringify([made.host.saved, made.host.logs]).includes("value"))
    })

    it("is a note, or a field in a section", async () => {
        const made = world()
        for (const id of ["d", "g"]) await made.kernel.executeCommand("secrets.copy", { secret: proton(id) })
        assert.deepEqual(made.events.filter(([what]) => what === "private").map(([, text]) => text), ["value-of-note", "value-of-custom"])
    })

    it("is pasted, and what was copied before comes back after the key", async () => {
        const made = world()
        await made.kernel.executeCommand("secrets.insert", { secret: "github" })
        assert.deepEqual(made.events, [["lend", GITHUB], ["key", "cmd+v"], ["back"]])
    })

    it("stays copied when a password field takes no key", async () => {
        const made = world({ plugins: ["secureinput"], services: { secureInput: () => ({ app: "Bank" }) } })
        await made.kernel.executeCommand("secrets.insert", { secret: "github" })
        assert.deepEqual(made.events, [["lend", GITHUB], ["alert", "Copied, not pasted: Secure Input is on in Bank", undefined]])
    })

    it("has Insert and Show Value under cmd+k, which shows it for ten seconds and copies nothing", async () => {
        const made = world(ONLY("github"))
        await made.rows()
        made.kernel.press("cmd+k")
        await made.settle()
        const names = ["Copy Secret…", "Insert Secret…", "Show Value…"]
        const found = names.map((name) => made.host.labels().find((label) => label.includes(name.slice(0, -1))))
        assert.ok(found.every(Boolean), made.host.labels().join())
        await made.host.pick(found[2])
        await made.settle()
        assert.deepEqual(made.events, [["alert", GITHUB, 10]])
    })

    it("says what went wrong and copies nothing", async () => {
        const refused = () => ({ code: 1, stderr: "value-x" })
        for (const [secret, answers, message] of [
            ['keychain ["","build","ada"]', refused, "macOS did not give this password"], ["github", refused, "GitHub's tool is not signed in"],
            [proton("f"), undefined, "This entry has no secret"], ["nowhere", undefined, "There is no such secret"], ["constructor", undefined, "There is no such secret"], ["keychain [x]", undefined, "There is no such secret"],
        ]) {
            const made = world({ answers })
            await made.kernel.executeCommand("secrets.copy", { secret })
            assert.deepEqual(made.events, [["alert", message, undefined]])
        }
    })
})

describe("1Password", () => {
    const op = (command, args) => command !== "op" ? undefined : args[1] === "list" ? { stdout: JSON.stringify(OP) } : { stdout: JSON.stringify({ ...OP.find(({ id }) => id === args[2]), fields: OP_FIELDS[args[2]] }) }

    it("lists names, and not what a note begins with", async () => {
        const made = world({ ...ONLY("onePassword"), answers: op })
        const rows = await made.rows()
        assert.deepEqual(rows.map(({ label, description }) => [label, description]), [["Registry", "1Password · Private · ada"], ["Diary", "1Password · Private · Note"]])
        assert.deepEqual(made.host.execs.map(({ args }) => args), [["item", "list", "--format", "json"]])
    })

    it("gives a note, and asks which one of several", async () => {
        const made = world({ answers: op })
        await made.kernel.executeCommand("secrets.copy", { secret: 'onePassword ["V1","o2"]' })
        assert.deepEqual(made.host.execs.at(-1).args, ["item", "get", "o2", "--vault=V1", "--reveal", "--format", "json"])
        const running = made.kernel.executeCommand("secrets.copy", { secret: 'onePassword ["V1","o1"]' })
        await made.settle()
        assert.deepEqual(made.host.labels(), ["password", "Deploy · token"])
        await made.host.pick("Deploy · token")
        await running
        assert.deepEqual(made.events.filter(([what]) => what === "private").map(([, text]) => text), ["value-of-diary", "value-of-deploy"])
    })

    it("says how to connect it, and when the person refused", async () => {
        for (const [stderr, label] of [["No accounts configured for use with 1Password CLI.", "Connect 1Password"], ["error initializing client: connecting to desktop app timed out, make sure it is installed", "Connect 1Password"], ["authorization prompt dismissed, please try again", "1Password was not allowed"], ["value-x", "1Password did not answer"]]) {
            const rows = await world({ ...ONLY("onePassword"), answers: () => ({ code: 1, stderr }) }).rows()
            assert.deepEqual(rows.map((row) => row.label), [label])
            assert.ok(!JSON.stringify(rows).includes("value"))
        }
    })
})

describe("Bitwarden", () => {
    /** A vault that opens with the master password, or with Touch ID. */
    function vault({ hasTouchId = false, isSignedIn = true, typed = MASTER, ...more } = {}) {
        const asked = []
        const state = { isOpen: true }
        const made = world({
            ...ONLY("bitwarden"), ...more,
            answers: (command, args, options) => {
                if (command !== "bw") return undefined
                if (args[0] === "status") return { stdout: JSON.stringify({ status: isSignedIn ? "locked" : "unauthenticated" }) }
                if (args[0] === "unlock") return (args.includes("--passwordfile") ? options.input === `${MASTER}\n` : hasTouchId) ? { stdout: SESSION } : { code: 1, stderr: "Invalid master password." }
                if (options.env?.BW_SESSION !== SESSION || !state.isOpen) return { code: 1, stderr: "Vault is locked." }
                return { stdout: args[0] === "list" ? JSON.stringify(BW) : JSON.stringify(BW.find(({ id }) => id === args[2])) }
            },
        })
        made.host.secrets.askOnce = async (title, why) => { asked.push(why); return typed }
        return { ...made, asked, state }
    }

    it("has a row to sign in or to unlock, and asks nothing by itself", async () => {
        const out = vault({ isSignedIn: false })
        assert.deepEqual((await out.rows()).map(({ label }) => label), ["Sign In to Bitwarden"])
        const locked = vault()
        assert.deepEqual((await locked.rows()).map(({ label }) => label), ["Unlock Bitwarden"])
        assert.deepEqual([...out.asked, ...locked.asked], [])
    })

    it("lists the names after the master password, which is in no argument, variable, log or file", async () => {
        const made = vault()
        await made.rows()
        await made.host.pick("Unlock Bitwarden")
        await made.settle()
        await made.settle()
        assert.deepEqual(made.host.view.rows.map(({ label, description }) => [label, description]), [["Forge", "Bitwarden · ada"], ["Card", "Bitwarden · Card"], ["Plan", "Bitwarden · Note"], ["Server Key", "Bitwarden · SSH key"]])
        assert.equal(made.asked.length, 1)
        assert.ok(made.host.execs.some(({ args }) => args[0] === "sync"))
        const seen = JSON.stringify([made.host.execs.map(({ args, options }) => [args, options?.env]), made.host.view.rows, made.host.logs, made.host.saved])
        assert.ok(!seen.includes("value"))
        assert.ok(!JSON.stringify([made.host.execs.map(({ args }) => args), made.host.view.rows, made.host.logs, made.host.saved]).includes(SESSION))
    })

    it("unlocks with Touch ID, without the master password", async () => {
        const made = vault({ hasTouchId: true })
        await made.kernel.executeCommand("secrets.copy", { secret: 'bitwarden ["w1"]' })
        assert.deepEqual(made.events.filter(([what]) => what === "private"), [["private", "value-of-forge"]])
        assert.deepEqual(made.asked, [])
    })

    it("asks again for an entry that wants it, and gives nothing without it", async () => {
        const made = vault({ hasTouchId: true })
        await made.kernel.executeCommand("secrets.copy", { secret: 'bitwarden ["w3"]' })
        await made.kernel.executeCommand("secrets.copy", { secret: 'bitwarden ["w4"]' })
        assert.deepEqual(made.asked, ["This entry asks for it each time."])
        assert.deepEqual(made.events.filter(([what]) => what === "private").map(([, text]) => text), ["value-of-plan", "value-of-key"])
        for (const typed of [null, "wrong"]) {
            const refused = vault({ hasTouchId: true, typed })
            await refused.kernel.executeCommand("secrets.copy", { secret: 'bitwarden ["w4"]' })
            assert.equal(refused.asked.length, 1)
            assert.deepEqual(refused.events.filter(([what]) => what === "private"), [])
        }
    })

    it("has the card and its hidden field", async () => {
        const made = vault({ hasTouchId: true })
        const running = made.kernel.executeCommand("secrets.copy", { secret: 'bitwarden ["w2"]' })
        await made.settle()
        assert.deepEqual(made.host.labels(), ["Card Number", "Security Code", "PIN"])
        await made.host.pick("PIN")
        await running
        assert.deepEqual(made.events.find(([what]) => what === "private"), ["private", "value-of-pin"])
    })

    it("forgets the key after 15 minutes without use, and when the vault was locked elsewhere", async () => {
        const made = vault({ hasTouchId: true })
        const copy = () => made.kernel.executeCommand("secrets.copy", { secret: 'bitwarden ["w3"]' })
        const unlocks = () => made.host.execs.filter(({ args }) => args[0] === "unlock").length
        await copy()
        const forgets = () => made.events.filter(([what, seconds]) => what === "later" && seconds === 900)
        const first = forgets()
        assert.ok(first.length)
        await copy()
        for (const [, , fn] of first) fn()
        await copy()
        assert.equal(unlocks(), 1)
        forgets().at(-1)?.[2]()
        await copy()
        assert.equal(unlocks(), 2)
        made.state.isOpen = false
        assert.deepEqual((await made.rows()).map(({ label }) => label), ["Unlock Bitwarden"])
    })

    it("says that the password was wrong", async () => {
        const made = vault({ typed: "value-wrong" })
        await made.kernel.executeCommand("secrets.unlockBitwarden")
        assert.deepEqual(made.events, [["alert", "Bitwarden did not take this password", undefined]])
    })
})

describe("what security prints", () => {
    it("gives a name with other letters, and a password with any sign", () => {
        assert.equal(keychainItems(DUMP)[2].title, "Zürich")
        assert.equal(keychainPassword('password: "a"b\\c "\n'), 'a"b\\c ')
        assert.equal(keychainPassword('password: 0x70C3A4737365  "p\\303\\244sse"\n'), "pässe")
        assert.equal(keychainPassword("password: \n"), null)
    })
})

describe("a text that is lent to the clipboard", () => {
    const { lend, state } = (() => {
        const state = { items: [{ "public.html": "x", "public.utf8-plain-text": "before" }], changeCount: 1 }
        const write = (items) => { state.items = items; state.changeCount++; return true }
        globalThis.hs = /** @type {any} */ ({ pasteboard: { readItems: () => state.items, writeObjects: (item) => write([item]), writeItems: write, clear: () => write([]), get changeCount() { return state.changeCount } } })
        return { state, lend: require("../CommandLayer.spoon2/host/services/system.js")({}).clipboard.lend }
    })()

    it("is private, and gives back the copy from before in all its forms", () => {
        const before = state.items
        const putBack = lend("x1")
        assert.deepEqual(state.items, [{ "public.utf8-plain-text": "x1", "org.nspasteboard.ConcealedType": "" }])
        putBack()
        assert.deepEqual(state.items, before)
    })

    it("leaves a later copy alone, and an empty clipboard empty", () => {
        const late = lend("x1")
        state.items = [{ later: "1" }]
        state.changeCount++
        late()
        assert.deepEqual(state.items, [{ later: "1" }])
        state.items = []
        lend("x1")()
        assert.deepEqual(state.items, [])
    })
})
