"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, plugin, tick } = require("./fakehost.js")

const SECRET = "made-up-value-123"
const configuration = { token: { type: "string", secret: true, description: "The token of the demo." }, size: { type: "number", default: 3 } }

/** A launcher with one plugin; `made.cl` is that plugin's. */
function world(settings = "{}", declaration = {}, services = {}) {
    let cl
    const demo = (given) => { cl = given; return { name: "demo", displayName: "Demo", configuration, ...declaration } }
    const made = setup([plugin("workbench"), plugin("settingswindow"), demo], { settings, services })
    return Object.assign(made, { cl })
}

describe("a secret setting", () => {
    it("is entered with a command, read by its plugin only, and removed with another", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        assert.equal(await made.cl.secrets.get("token"), undefined)
        made.host.typed = SECRET
        await made.kernel.executeCommand("demo.setToken")
        assert.deepEqual(made.host.asked, { key: "demo.token", title: "Demo: Token", description: "The token of the demo." })
        assert.equal(await made.cl.secrets.get("token"), SECRET)
        assert.equal(made.cl.setting("token"), undefined)
        await assert.rejects(made.cl.secrets.get("size"), /"demo.size" is not declared as a secret/)
        made.kernel.enter({ query: ">demo" })
        await tick()
        assert.deepEqual(made.host.labels().filter((label) => label.startsWith("Demo")).sort(), ["Demo: Remove Token", "Demo: Set Token…"])
        await made.host.pick("Demo: Remove Token")
        await made.host.pick("Yes")
        await tick()
        assert.equal(made.host.kept.size, 0)
        assert.ok(!JSON.stringify([made.host.alerts, made.host.logs, made.host.saved, made.kernel.settingsSchema(), made.cl.getConfiguration()]).includes(SECRET))
    })

    it("stays as it was when the dialog is cancelled", async () => {
        const made = world()
        made.host.kept.set("demo.token", SECRET)
        await made.kernel.executeCommand("demo.setToken")
        assert.deepEqual([made.host.kept.get("demo.token"), made.host.alerts], [SECRET, []])
    })

    it("is a problem in settings.json, which does not repeat it", () => {
        for (const written of [`"${SECRET}"`, "123123", `["${SECRET}"]`]) {
            const { problems, cl } = world(`{ "demo.token": ${written} }`)
            assert.equal(problems.length, 1)
            assert.match(problems[0].message, /^demo.token: is a secret and does not belong in settings.json.*"Set Token…"/)
            assert.ok(!/123/.test(JSON.stringify([problems, cl.getConfiguration()])))
        }
    })

    it("is not repeated either when the file does not parse because of it", () => {
        const { problems } = world(`{ "demo.token": ${SECRET} }`)
        assert.match(problems[0].message, /does not parse/)
        assert.ok(!problems[0].message.includes("made"))
    })

    it("allows no value in the schema of an editor", () => {
        const schema = world().kernel.settingsSchema().properties["demo.token"]
        assert.deepEqual(schema.not, {})
        assert.ok(!("default" in schema) && !("type" in schema))
    })

    it("has to be a text of its own, without a default", () => {
        const problemsOf = (own) => world("{}", { configuration: own }).problems.map((problem) => problem.message)
        assert.deepEqual(problemsOf({ pin: { type: "number", secret: true } }), ['demo.pin: a secret needs the type "string"'])
        assert.deepEqual(problemsOf({ key: { type: "string", secret: true, default: "x" } }), ["demo.key: a secret has no default"])
        assert.match(problemsOf({ servers: { type: "array", default: [], items: { type: "object", properties: { key: { type: "string", secret: true } } } } })[0], /demo.servers: a secret has to be a setting of its own/)
        assert.match(world("{}", { commands: [{ id: "demo.setToken", title: "Mine", run() {} }] }).problems[0].message, /"demo.setToken" is the launcher's own/)
    })

    it("needs nothing of the host while no plugin has one", () => {
        const { host, problems, kernel } = setup([() => ({ name: "plain", configuration: { size: { type: "number", default: 3 } }, commands: [{ id: "plain.go", title: "Go", run() {} }] })], { services: { secrets: undefined } })
        assert.deepEqual([problems, host.secrets, kernel.getCommands().filter((command) => command.plugin === "plain").length], [[], undefined, 1])
    })
})

describe("a secret setting in the settings window", () => {
    function windowOf(settings = "{}", declaration = {}) {
        let handler
        const texts = { "settings.json": settings, "keybindings.json": null }
        const made = world(settings, declaration, {
            after: (seconds, fn) => fn(), userDir: () => "/u", readUserFile: (name) => texts[name], writeUserFile: (name, text) => { texts[name] = text; return true },
            settingsWindow: { connect: (given) => { handler = given }, disconnect() {}, open: () => true },
        })
        const send = (message) => handler(JSON.stringify(message))
        const shown = () => send({ do: "state" }).state
        return { ...made, texts, send, shown, token: () => JSON.parse(shown()).settings.find((each) => each.key === "demo.token") }
    }

    it("says whether it is set, sets and removes it, and never shows it", async () => {
        const made = windowOf()
        assert.equal(made.token().isSet, false)
        made.host.typed = SECRET
        assert.deepEqual(await made.send({ do: "setSecret", key: "demo.token" }), { done: true, saved: false })
        assert.equal(made.host.asked.title, "Demo: Token")
        assert.equal(made.token().isSet, true)
        assert.ok(!made.shown().includes(SECRET))
        assert.deepEqual(await made.send({ do: "deleteSecret", key: "demo.token" }), { done: true, saved: false })
        assert.equal(made.token().isSet, false)
        assert.match((await made.send({ do: "setSecret", key: "demo.size" })).error, /no secret setting "demo.size"/)
    })

    it("is entered there also while the plugin is off", async () => {
        const made = windowOf('{ "demo.enabled": false }')
        made.host.typed = SECRET
        await made.send({ do: "setSecret", key: "demo.token" })
        assert.equal(made.host.kept.get("demo.token"), SECRET)
    })

    it("is not written to the file, and one that is there can be taken out", () => {
        const made = windowOf(`{ "demo.token": "${SECRET}" }`)
        assert.ok(!made.shown().includes(SECRET))
        assert.match(made.send({ do: "set", key: "demo.token", value: "other" }).error, /is a secret/)
        assert.equal(made.send({ do: "set", key: "demo.token", value: null }).done, true)
        assert.ok(!made.texts["settings.json"].includes("demo.token"))
    })

    it("is drawn as a state and buttons, with no field", () => {
        const html = fs.readFileSync(path.join(__dirname, "../CommandLayer.spoon2/pages/settings.html"), "utf8")
        const drawn = /function secretControl[\s\S]*?\n}\n/.exec(html)?.[0] ?? ""
        const el = (tag, props, ...children) => ({ tag, props, children: children.filter(Boolean) })
        const draw = new Function("el", "ask", "say", "window", `${drawn}; return secretControl`)(el, null, null, null)
        const textsOf = (isSet) => draw({ key: "demo.token", isSet }).children.map((child) => child.children[0])
        assert.deepEqual([textsOf(false), textsOf(true)], [["Not set", "Set…"], ["Set, in the Keychain", "Replace…", "Remove"]])
        assert.match(html, /if \(setting\.secret\) return secretControl\(setting\)/)
    })
})

describe("the Keychain service", () => {
    function service({ answer = { code: 0, stdout: `${SECRET}\n`, stderr: "" }, isAvailable = true } = {}) {
        const kept = new Map()
        const calls = []
        const before = globalThis.hs
        globalThis.hs = /** @type {any} */ ({ keychain: {
            isAvailable, set: (service, account, secret) => { kept.set(`${service}/${account}`, secret) }, get: async (service, account) => kept.get(`${service}/${account}`) ?? null,
            remove: (service, account) => kept.delete(`${service}/${account}`), items: (service) => [...kept.keys()].filter((key) => key.startsWith(`${service}/`)).map((key) => ({ account: key.split("/")[1] })),
        } })
        const { secrets } = require("../CommandLayer.spoon2/host/services/secrets.js")({ exec: async (...call) => { calls.push(call); return answer }, log() {} })
        return { secrets, kept, calls, done: () => { globalThis.hs = before } }
    }

    it("keeps what was typed under the launcher, the plugin and the setting", async () => {
        const { secrets, kept, calls, done } = service()
        try {
            assert.equal(await secrets.ask("demo.token", "Demo: Token", "The token."), true)
            assert.deepEqual([...kept], [["CommandLayer/demo.token", SECRET]])
            assert.deepEqual([await secrets.get("demo.token"), secrets.keys()], [SECRET, ["demo.token"]])
            assert.match(calls[0][1].join("\n"), /with hidden answer/)
            assert.ok(!JSON.stringify(calls).includes(SECRET))
            assert.deepEqual([secrets.delete("demo.token"), secrets.delete("demo.token"), secrets.keys()], [true, false, []])
        } finally { done() }
    })

    it("gives what was typed for once as it is, and keeps nothing", async () => {
        for (const [answer, expected] of /** @type {[any, any]} */ ([[{ code: 0, stdout: " two words \n", stderr: "" }, " two words "], [{ code: 0, stdout: "\n", stderr: "" }, null], [{ code: 1, stdout: "", stderr: "User canceled. (-128)" }, null]])) {
            const { secrets, kept, done } = service({ answer })
            try {
                assert.equal(await secrets.askOnce("Demo: Password"), expected)
                assert.equal(kept.size, 0)
            } finally { done() }
        }
    })

    it("keeps nothing after Cancel or an empty text, and says when it cannot ask", async () => {
        for (const [options, expected] of /** @type {[any, any]} */ ([
            [{ answer: { code: 1, stdout: "", stderr: "execution error: User canceled. (-128)" } }, false], [{ answer: { code: 0, stdout: "\n", stderr: "" } }, false],
            [{ answer: { code: 1, stdout: "", stderr: "no window server" } }, /did not show/], [{ isAvailable: false }, /cannot use the Keychain/],
        ])) {
            const { secrets, kept, done } = service(options)
            try {
                if (expected === false) assert.equal(await secrets.ask("demo.token", "Demo: Token"), false)
                else await assert.rejects(secrets.ask("demo.token", "Demo: Token"), expected)
                assert.equal(kept.size, 0)
            } finally { done() }
        }
    })
})
