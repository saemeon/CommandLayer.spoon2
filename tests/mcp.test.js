"use strict"

const { afterEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const http = require("node:http")
const os = require("node:os")
const path = require("node:path")
const { execFileSync } = require("node:child_process")
const { setup, tick, plugin } = require("./fakehost.js")
const mcp = require("../CommandLayer.spoon2/lib/mcp.js")

const mcpPlugin = plugin("mcp")
const PORT = 47823
const TOKEN = "0123456789abcdef".repeat(4)
const OTHER = "fedcba9876543210".repeat(4)
const META = { "io.modelcontextprotocol/protocolVersion": mcp.MODERN, "io.modelcontextprotocol/clientCapabilities": {} }
const settle = async () => { for (let i = 0; i < 12; i++) await tick() }

const settingsOf = (commands, more = {}) => JSON.stringify({ "mcp.enabled": true, "mcp.commands": commands, ...more })

/** A launcher with a few commands that record what they got, and a server that the test asks directly. */
async function launcher(settings, { token = TOKEN, listening = true, services = {}, plugins = [] } = {}) {
    const ran = []
    const timers = []
    const servers = []
    const copied = []
    const windows = [{ kind: "window", id: 1, label: "Notes", description: "A plan", secret: "not for a client" }, { kind: "window", id: 2, label: "Mail" }, { kind: "window", id: 3, label: "Off", enabled: false }]
    const record = (id) => (args) => { ran.push([id, args]) }
    const demo = () => ({
        name: "demo",
        commands: [
            { id: "demo.run", title: "Run", category: "Demo", run: record("demo.run") },
            { id: "demo.raw", title: "Raw", run: record("demo.raw") },
            { id: "demo.danger", title: "Danger", run: record("demo.danger") },
            { id: "demo.ask", title: "Ask", confirm: "Really?", run: record("demo.ask") },
            { id: "demo.say", title: "Say ${query}", args: { query: { text: true, validate: (text) => text === "bad" ? "not this" : null } }, run: record("demo.say") },
            { id: "demo.speak", title: "Speak", args: { item: { kind: "text", current: "wholeSelectedText", optional: true } }, run: record("demo.speak") },
            { id: "demo.focus", title: "Focus", args: { window: { kind: "window" } }, run: record("demo.focus") },
            { id: "demo.size", title: "Size", args: { size: { options: () => [{ label: "Big", value: 10 }, "small"] } }, run: record("demo.size") },
            { id: "demo.branch", title: "Branch", args: { branch: { pick: "demo.branches" } }, run: record("demo.branch") },
            { id: "demo.back", title: "Back", args: { what: { options: ["text", "object", "long", "circle"] } }, run: ({ what }) => {
                const circle = {}
                circle.circle = circle
                return { text: "a text", object: { code: 0, stdout: "done" }, long: "x".repeat(50_000), circle }[what]
            } },
            { id: "demo.broken", title: "Broken", args: { what: { options: () => { throw new Error("a private reason") } } }, run: record("demo.broken") },
            { id: "demo.fail", title: "Fail", run() { throw new Error("a private reason") } },
            { id: "demo.slow", title: "Slow", run: () => new Promise(() => {}) },
        ],
        sources: {
            "demo.windows": { mode: "list", kinds: ["window"], rows: () => windows },
            "demo.branches": { mode: "list", rows: (query, ctx, signal, given) => given.repository ? [{ label: "main" }] : [] },
        },
        context: { wholeSelectedText: () => ({ kind: "text", id: "selectedText", label: "secret selection", text: "secret selection" }) },
    })
    const secrets = { kept: new Map(token ? [["mcp.token", token]] : []) }
    const made = setup([plugin("workbench"), mcpPlugin, demo, ...plugins], {
        settings,
        services: {
            after: (seconds, fn) => { timers.push({ seconds, fn }) },
            clipboard: { write: (text) => { copied.push(text) }, writePrivate: (text) => { copied.push({ hidden: text }) } },
            answers: (program) => program === "/usr/bin/openssl" ? { stdout: `${OTHER}\n` } : undefined,
            localServer: { start: (options) => {
                const server = { ...options, isRunning: true, isListening: () => server.isRunning && listening, stop: () => { server.isRunning = false } }
                servers.push(server)
                return server
            } },
            secrets: {
                get: async (key) => secrets.kept.get(key) ?? null, keys: () => [...secrets.kept.keys()], ask: async () => false,
                set: (key, title, secret) => { secrets.kept.set(key, secret) }, delete: (key) => secrets.kept.delete(key),
            },
            ...services,
        },
    })
    /** Lets the timers of up to so many seconds run. */
    const elapse = async (seconds) => {
        for (const timer of timers.splice(0)) {
            if (timer.seconds <= seconds) timer.fn()
            else timers.push(timer)
        }
        await settle()
    }
    await elapse(0)
    const send = (request = {}) => {
        const body = request.body ?? { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: META } }
        return servers.at(-1).answer({
            method: "POST", path: "/mcp", ...request,
            headers: {
                Host: `127.0.0.1:${PORT}`, Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", Accept: "application/json, text/event-stream",
                "MCP-Protocol-Version": mcp.MODERN, "Mcp-Method": body.method, ...(body.method === "tools/call" ? { "Mcp-Name": body.params?.name } : {}), ...request.headers,
            },
            body: typeof body === "string" ? body : JSON.stringify(body),
        })
    }
    const tool = async (name, args = {}) => {
        const { status, body } = await send({ body: { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name, arguments: args, _meta: META } } })
        assert.equal(status, 200)
        const { result } = JSON.parse(body)
        return { text: result.content[0].text, isError: result.isError }
    }
    const run = (command, args) => tool("run_command", { command, ...(args ? { arguments: args } : {}) })
    return { ...made, ran, servers, copied, secrets, timers, elapse, send, tool, run }
}

const NOT_ALLOWED = { text: "This command is not allowed", isError: true }

describe("mcp: on and off", () => {
    it("listens nowhere and makes no token as shipped, or with only the commands listed", async () => {
        for (const settings of [null, '{ "mcp.commands": ["demo.run"] }', '{ "mcp.enabled": false, "mcp.commands": ["demo.run"] }']) {
            const { servers, problems, kernel, secrets } = await launcher(settings, { token: "" })
            assert.deepEqual([problems, servers, kernel.setting("mcp.enabled"), secrets.kept.size], [[], [], false, 0])
        }
    })

    it("stops at once when it is switched off, and a request that is still there runs nothing", async () => {
        const made = await launcher(settingsOf(["demo.run"]))
        assert.equal(made.servers[0].isRunning, true)
        made.kernel.start({ settings: '{ "mcp.enabled": false, "mcp.commands": ["demo.run"] }' })
        assert.equal(made.servers[0].isRunning, false)
        await made.elapse(0)
        assert.equal(made.servers.length, 1)
        assert.equal((await made.send()).status, 503)
        assert.deepEqual(made.ran, [])
    })

    it("does not start when it is switched off while it makes its token", async () => {
        const made = await launcher(null, { token: "" })
        made.kernel.start({ settings: settingsOf([]) })
        const starting = made.elapse(0)
        made.kernel.stop()
        await starting
        assert.deepEqual(made.servers, [])
    })

    it("tries again when the port is held, and then says so", async () => {
        const made = await launcher(settingsOf([]), { listening: false })
        for (let i = 0; i < 4; i++) await made.elapse(1)
        assert.equal(made.servers.length, 3)
        assert.ok(made.servers.every((server) => !server.isRunning))
        assert.match(made.host.alerts.at(-1), /could not start: another program may use the port 47823/)
    })
})

describe("mcp: who may come in", () => {
    it("refuses a Host that is not this Mac", async () => {
        const { send } = await launcher(settingsOf(["demo.run"]))
        for (const Host of ["evil.example", `evil.example:${PORT}`, `localhost.evil.example:${PORT}`, "localhost", "127.0.0.1:1", "", undefined]) assert.equal((await send({ headers: { Host } })).status, 403, String(Host))
        for (const Host of [`localhost:${PORT}`, `LOCALHOST:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`]) assert.equal((await send({ headers: { Host } })).status, 200, Host)
    })

    it("refuses a web page by its Origin, also one from this Mac, and lets no page read an answer", async () => {
        const { send } = await launcher(settingsOf(["demo.run"]))
        for (const Origin of ["https://evil.example", "null", "", "http://localhost:3000", `http://127.0.0.1:${PORT}.evil.example`, `https://localhost:${PORT}`, "file://"]) assert.equal((await send({ headers: { Origin } })).status, 403, Origin)
        const { status, headers } = await send({ headers: { Origin: `http://localhost:${PORT}` } })
        assert.equal(status, 200)
        assert.ok(!Object.keys(headers).some((name) => /access-control/i.test(name)))
        assert.equal((await send({ method: "OPTIONS" })).status, 405)
    })

    it("compares the whole token", async () => {
        const { send } = await launcher(settingsOf(["demo.run"]))
        for (const Authorization of [undefined, "", "Bearer", "Bearer ", TOKEN, `Basic ${TOKEN}`, `Bearer ${TOKEN.slice(0, -1)}`, `Bearer ${TOKEN}0`, `Bearer ${TOKEN.slice(0, -1)}0`, `Bearer 1${TOKEN.slice(1)}`, `Bearer ${TOKEN.toUpperCase()}`, `Bearer ${OTHER}`]) {
            const { status, headers } = await send({ headers: { Authorization } })
            assert.deepEqual([status, headers["WWW-Authenticate"]], [401, "Bearer"], String(Authorization))
        }
        assert.equal((await send({ headers: { Authorization: `bearer ${TOKEN}` } })).status, 200)
        assert.equal((await send({ headers: { Authorization: undefined }, path: `/mcp?token=${TOKEN}` })).status, 401)
    })

    it("lets nobody in without a token, or with a short one", async () => {
        const made = await launcher(settingsOf([]))
        made.secrets.kept.delete("mcp.token")
        for (const Authorization of ["Bearer undefined", "Bearer null", "Bearer "]) assert.equal((await made.send({ headers: { Authorization } })).status, 401)
        made.secrets.kept.set("mcp.token", "short")
        assert.equal((await made.send({ headers: { Authorization: "Bearer short" } })).status, 401)
        assert.match((await launcher(settingsOf([]), { token: "short" })).host.alerts[0], /too short/)
    })

    it("checks who it is before it says anything of the path or the method", async () => {
        const { send } = await launcher(settingsOf([]))
        const headers = { Authorization: undefined }
        assert.deepEqual([(await send({ headers, path: "/other" })).status, (await send({ headers, method: "GET" })).status], [401, 401])
        assert.deepEqual([(await send({ path: "/other" })).status, (await send({ method: "GET" })).status, (await send({ method: "DELETE" })).status], [404, 405, 405])
    })
})

describe("mcp: the token", () => {
    it("is made on first use, from random numbers of macOS", async () => {
        const { secrets, host, servers } = await launcher(settingsOf([]), { token: "" })
        assert.deepEqual([...secrets.kept], [["mcp.token", OTHER]])
        assert.deepEqual(host.execs.map(({ command, args }) => [command, ...args]), [["/usr/bin/openssl", "rand", "-hex", "32"]])
        assert.equal(servers.length, 1)
    })

    it("does not start without one", async () => {
        const { servers, host } = await launcher(settingsOf([]), { token: "", services: { answers: () => ({ stdout: "" }) } })
        assert.equal(servers.length, 0)
        assert.match(host.alerts[0], /did not start: no token could be made/)
    })

    it("is replaced after a Yes, which ends the old one at once", async () => {
        const made = await launcher(settingsOf([]))
        const asked = made.kernel.executeCommand("mcp.newToken")
        await settle()
        assert.equal(made.secrets.kept.get("mcp.token"), TOKEN)
        await made.host.pick("Yes")
        await asked
        assert.equal(made.secrets.kept.get("mcp.token"), OTHER)
        assert.equal((await made.send()).status, 401)
        assert.equal((await made.send({ headers: { Authorization: `Bearer ${OTHER}` } })).status, 200)
    })

    it("is in no log, alert, setting, state or answer", async () => {
        const made = await launcher(settingsOf(["demo.run", "demo.say"]))
        await made.send({ headers: { Authorization: `Bearer ${OTHER}` } })
        const answers = [await made.send(), await made.run("demo.run"), await made.tool("list_commands")]
        await made.kernel.executeCommand("mcp.copyToken")
        await made.kernel.executeCommand("mcp.copyClaudeCodeSetup")
        const [token, line] = made.copied
        assert.deepEqual(token, { hidden: TOKEN })
        const seen = JSON.stringify([answers, line, made.host.alerts, made.host.logs, made.host.saved, made.kernel.settingsSchema(), made.kernel.getProblems(), made.host.execs])
        for (const secret of [TOKEN, OTHER]) assert.ok(!seen.includes(secret))
        assert.match(made.host.logs.join("\n"), /its token is missing or wrong/)
    })

    it("is a problem in settings.json, which does not repeat it", async () => {
        const { problems } = await launcher(settingsOf([], { "mcp.token": TOKEN }))
        assert.match(problems[0].message, /mcp.token: is a secret/)
        assert.ok(!JSON.stringify(problems).includes(TOKEN))
    })
})

describe("mcp: what may run", () => {
    it("shows and runs nothing while the list is empty", async () => {
        const { tool, run, ran } = await launcher(settingsOf([]))
        assert.deepEqual(JSON.parse((await tool("list_commands")).text), { commands: [] })
        assert.deepEqual(await run("demo.run"), NOT_ALLOWED)
        assert.deepEqual(ran, [])
    })

    it("gives one answer for what is not listed, closed or not there", async () => {
        const { tool, run, ran } = await launcher(settingsOf(["demo.run", "shell.run"]), { plugins: [plugin("shell")] })
        for (const name of ["demo.danger", "demo.run ", "DEMO.RUN", "demo", "demo.gone", "shell.run", "", "*", "constructor", 3, null, ["demo.run"]]) assert.deepEqual(await run(name), NOT_ALLOWED, String(name))
        assert.deepEqual(await tool("list_choices", { command: "demo.focus", argument: "window" }), NOT_ALLOWED)
        const { text } = await tool("list_commands")
        assert.ok(text.includes("demo.run") && !text.includes("demo.danger") && !text.includes("shell"))
        assert.deepEqual(ran, [])
        await run("demo.run")
        assert.deepEqual(ran, [["demo.run", {}]])
    })

    it("knows no sign for every command", async () => {
        for (const sign of ["*", "demo.*", "demo", ""]) {
            const { run, ran, problems } = await launcher(settingsOf([sign]))
            assert.match(problems[0].message, /there is no command/)
            assert.deepEqual([await run("demo.run"), await run(sign), ran], [NOT_ALLOWED, NOT_ALLOWED, []])
        }
    })

    it("takes no argument that the command does not declare", async () => {
        const { run, ran } = await launcher(settingsOf(["demo.raw", "demo.say"]))
        assert.deepEqual(await run("demo.raw", { cmd: "rm -rf /" }), { text: 'The command takes no argument "cmd"', isError: true })
        assert.equal((await run("demo.say", { query: "hi", __proto__x: 1 })).isError, true)
        assert.equal((await run("demo.say", JSON.parse('{ "query": "hi", "constructor": "x" }'))).isError, true)
        assert.deepEqual(ran, [])
    })

    it("runs a command with the person's own args, which a client cannot change", async () => {
        const { tool, run, ran } = await launcher(settingsOf([{ command: "demo.raw", title: "Open Board", args: { target: "https://example.com" } }, { command: "demo.say", args: { query: "hello" } }]))
        assert.deepEqual(JSON.parse((await tool("list_commands")).text).commands, [
            { command: "demo.raw: Open Board", title: "Open Board", arguments: {} }, { command: 'demo.say: {"query":"hello"}', title: "Say …", arguments: {} },
        ])
        assert.equal((await run("demo.raw: Open Board", { target: "file:///" })).isError, true)
        assert.equal((await run('demo.say: {"query":"hello"}', { query: "other" })).isError, true)
        assert.deepEqual(await run("demo.raw"), NOT_ALLOWED)
        await run("demo.raw: Open Board")
        assert.deepEqual(ran, [["demo.raw", { target: "https://example.com" }]])
    })

    it("refuses what runs code or widens these rights, also when it is listed, and tells the person", async () => {
        const closed = ["shell.run", "applescript.run", "terminal.run", "settingswindow.set", "spoons.call", "spoons.run", "spoons.callWithText", "actions.run", "rerun.last", "rerun.recent", "fm.run", "voice.search", "urlhandler.copyLink",
            "vscodebridge.runCommand", "brew.install", "uv.installTool", "mcp.newToken", "mcp.copyToken", "mcp.setToken", "runCommands", "quickOpen", "quickOpen.accept", "quickOpen.acceptInBackground", "quickOpen.input"]
        const names = ["shell", "applescript", "terminal", "settingswindow", "spoons", "actions", "rerun", "fm", "voice", "urlhandler", "vscodebridge", "brew", "uv"]
        const on = Object.fromEntries(names.map((name) => [`${name}.enabled`, true]))
        const made = await launcher(settingsOf([...closed, { command: "shell.run", title: "Mine", args: { cmd: "ls" } }], on), {
            plugins: names.map(plugin), services: { spoons: { properties: () => [], list: () => [], withPlugin: () => [], loaded: () => [] }, settingsWindow: { connect() {}, disconnect() {} }, urlEvents: { bind() {}, unbind() {} } },
        })
        const known = new Set(made.kernel.getCommands().map((command) => command.id))
        const problems = made.kernel.getProblems().map((problem) => problem.message)
        const before = made.host.execs.length
        for (const id of closed) {
            assert.ok(known.has(id), `${id} is not there, so this test proves nothing for it`)
            assert.ok(problems.some((message) => message.startsWith(`mcp.commands: "${id}" cannot be allowed`)), id)
            assert.deepEqual(await made.run(id), NOT_ALLOWED, id)
        }
        assert.deepEqual(await made.run("shell.run: Mine"), NOT_ALLOWED)
        assert.deepEqual(JSON.parse((await made.tool("list_commands")).text), { commands: [] })
        assert.equal(made.host.execs.length, before)
    })

    it("refuses the commands of the person's sites", () => {
        assert.ok(mcpPlugin.isClosed({ id: "sites.player.mute", plugin: "sites" }))
        assert.ok(!mcpPlugin.isClosed({ id: "demo.run", plugin: "demo" }))
    })

    // A new command that takes a free text from a client is looked at once: does it run what it is given? If so it
    // belongs in CLOSED_COMMANDS, if not in this list.
    it("has every shipped command that takes a text sorted", () => {
        const HARMLESS = ["aliases.addSearchWords", "audio.setVolume", "brew.info", "brew.search", "browser.searchWeb", "calendar.addReminder", "chatgpt.ask", "chatgpt.askAboutText", "claude.ask", "claude.askAboutText",
            "files.newFolder", "files.rename", "gemini.ask", "gemini.askAboutText", "git.branch", "git.clone", "git.renameBranch", "github.openIssue", "github.openPullRequest", "imdb.search", "largetype.show", "largetype.showTyped",
            "linear.newIssue", "notes.newNote", "notes.newNoteFromText", "obsidian.appendToDailyNote", "obsidian.newNote", "perplexity.ask", "perplexity.askAboutText", "qrcode.show", "quicklinks.openWithText", "rewrite.text", "say.text",
            "selection.copy", "selection.lookUp", "selection.searchWeb", "share.airdrop", "share.email", "sips.resize", "text.changeCase", "text.copyHash", "text.count", "text.encode", "text.formatJson", "text.minifyJson",
            "todoist.addTask", "translate.into", "translate.text", "vscode.cloneRepository", "vscode.openAtLine", "vscode.openSetting", "windows.saveArrangement"]
        const folder = path.join(__dirname, "..", "CommandLayer.spoon2", "plugins")
        const any = new Proxy(function () {}, { get: (target, key) => key === "then" ? undefined : key === Symbol.toPrimitive ? () => "" : key === Symbol.iterator ? () => [][Symbol.iterator]() : any, apply: () => any })
        const host = new Proxy({}, { get: (target, key) => key === "fs" ? { list: () => [], read: () => null, exists: () => false, isDirectory: () => false } : key === "readUserFile" ? () => null : any })
        const cl = new Proxy({}, { get: (target, key) => key === "host" ? host : String(key).startsWith("get") ? () => [] : () => undefined })
        const takesText = ({ args = {} }) => Object.values(args).some((spec) => spec.text || [spec.kind].flat().includes("text"))
        const found = []
        for (const file of fs.readdirSync(folder)) {
            const { name, commands = [] } = require(path.join(folder, file))(cl)
            for (const command of commands) if (takesText(command) && !mcpPlugin.isClosed({ ...command, plugin: name })) found.push(command.id)
        }
        assert.deepEqual(found.sort(), HARMLESS)
    })
})

describe("mcp: arguments", () => {
    it("takes a text where the launcher takes one, and lets the command check it", async () => {
        const { run, ran } = await launcher(settingsOf(["demo.say"]))
        assert.match((await run("demo.say")).text, /"query" is missing/)
        assert.match((await run("demo.say", { query: "bad" })).text, /refused: not this/)
        for (const query of [{ kind: "text" }, ["a"], true, null]) assert.match((await run("demo.say", { query })).text, /has to be a text/)
        await run("demo.say", { query: "hi" })
        await run("demo.say", { query: 3 })
        assert.deepEqual(ran, [["demo.say", { query: "hi" }], ["demo.say", { query: "3" }]])
    })

    it("lists the choices of an item, and gives the command the launcher's own item", async () => {
        const { run, tool, ran } = await launcher(settingsOf(["demo.focus"]))
        const choices = async (query) => JSON.parse((await tool("list_choices", { command: "demo.focus", argument: "window", query })).text).choices
        assert.deepEqual(await choices(), [{ id: "window:1", label: "Notes", description: "A plan" }, { id: "window:2", label: "Mail" }])
        assert.deepEqual((await choices("plan notes")).map(({ id }) => id), ["window:1"])
        assert.match((await run("demo.focus")).text, /missing. list_choices/)
        // An item that the client makes up does not get through.
        assert.match((await run("demo.focus", { window: { kind: "window", id: 1, command: "x" } })).text, /has to be a text/)
        for (const window of ["1", "window:3", "window:9", "Notes"]) assert.match((await run("demo.focus", { window })).text, /is no choice/)
        await run("demo.focus", { window: "window:2" })
        assert.deepEqual(ran, [["demo.focus", { window: { kind: "window", id: 2, label: "Mail" } }]])
    })

    it("lists fixed options and gives their value", async () => {
        const { run, tool, ran } = await launcher(settingsOf(["demo.size"]))
        assert.deepEqual(JSON.parse((await tool("list_choices", { command: "demo.size", argument: "size" })).text).choices, [{ id: "10", label: "Big" }, { id: "small", label: "small" }])
        await run("demo.size", { size: "10" })
        assert.deepEqual(ran, [["demo.size", { size: 10 }]])
    })

    it("never takes the selected text in place of one that is missing", async () => {
        const { run, ran } = await launcher(settingsOf(["demo.speak"]))
        const { text, isError } = await run("demo.speak")
        assert.ok(isError && !text.includes("secret selection"))
        await run("demo.speak", { item: "hello" })
        assert.deepEqual(ran, [["demo.speak", { item: { kind: "text", id: "mcp", label: "hello", text: "hello" } }]])
    })

    it("leaves a choice that only the launcher knows to the person", async () => {
        const made = await launcher(settingsOf(["demo.branch"]))
        const running = made.run("demo.branch")
        await settle()
        assert.equal(made.host.visible, true)
        await made.host.escape()
        assert.equal((await running).isError, false)
        assert.deepEqual(made.ran, [])
    })
})

describe("mcp: a question to the person", () => {
    it("waits for the person, and runs on Yes", async () => {
        const made = await launcher(settingsOf(["demo.ask"]))
        assert.equal(JSON.parse((await made.tool("list_commands")).text).commands[0].mayAskUser, true)
        const running = made.run("demo.ask")
        await settle()
        assert.deepEqual([made.host.view.placeholder, made.ran], ["Really?", []])
        await made.host.pick("Yes")
        assert.equal((await running).isError, false)
        assert.equal(made.ran.length, 1)
    })

    it("does not run on No, and the client hears that it may be so", async () => {
        const made = await launcher(settingsOf(["demo.ask"]))
        const running = made.run("demo.ask")
        await settle()
        await made.host.pick("No")
        assert.match((await running).text, /when the user said No/)
        assert.deepEqual(made.ran, [])
    })

    it("cannot be answered by the client", async () => {
        const made = await launcher(settingsOf(["demo.ask", "demo.run", "quickOpen.accept", "quickOpen.acceptInBackground"]))
        assert.match((await made.run("demo.ask", { confirm: true })).text, /takes no argument/)
        const running = made.run("demo.ask")
        await settle()
        assert.deepEqual(await made.run("quickOpen.accept", { index: 0 }), NOT_ALLOWED)
        assert.match((await made.run("demo.run")).text, /Another command still runs, or waits/)
        assert.match((await made.run("demo.ask")).text, /Another command still runs, or waits/)
        await settle()
        assert.deepEqual([made.ran, made.host.view.placeholder, made.host.visible], [[], "Really?", true])
        await made.host.pick("No")
        await running
    })

    it("is closed after the time, and cannot be answered later", async () => {
        const made = await launcher(settingsOf(["demo.ask", "demo.run"], { "mcp.timeout": 20 }))
        const running = made.run("demo.ask")
        await settle()
        await made.elapse(19)
        assert.equal(made.host.visible, true)
        await made.elapse(20)
        assert.deepEqual(await running, { text: "The user did not answer in time, so the question was closed", isError: true })
        assert.equal(made.host.visible, false)
        made.host.presenter.onPick?.(0, [])
        await settle()
        assert.deepEqual(made.ran, [])
        await made.run("demo.run")
        assert.equal(made.ran.length, 1)
    })

    it("does not wait for ever for a slow command, nor after the switch", async () => {
        const made = await launcher(settingsOf(["demo.slow"]))
        const slow = made.run("demo.slow")
        await settle()
        await made.elapse(50)
        assert.match((await slow).text, /did not end in time/)
        const other = made.run("demo.slow")
        await settle()
        made.kernel.stop()
        assert.equal((await other).isError, true)
    })

    it("does not take the launcher from the person who is typing", async () => {
        const made = await launcher(settingsOf(["demo.ask", "demo.run"]))
        made.kernel.enter()
        await settle()
        for (const id of ["demo.ask", "demo.run"]) assert.match((await made.run(id)).text, /is using the launcher now/)
        assert.deepEqual([made.host.visible, made.ran], [true, []])
    })
})

describe("mcp: what comes back and what is seen", () => {
    it("gives back what the command returns, up to a size, and nothing of why it failed", async () => {
        const { run, host, tool } = await launcher(settingsOf(["demo.back", "demo.fail", "demo.run", "demo.broken"]))
        assert.equal((await run("demo.back", { what: "text" })).text, "a text")
        assert.equal((await run("demo.back", { what: "object" })).text, '{"code":0,"stdout":"done"}')
        const long = (await run("demo.back", { what: "long" })).text
        assert.ok(long.length < 20_100 && long.endsWith("(cut: 50000 characters in all)"))
        for (const args of [["demo.back", { what: "circle" }], ["demo.fail"], ["demo.run"]]) assert.match((await run(args[0], args[1])).text, /^The command gave nothing back/)
        assert.ok(host.alerts.some((text) => text.includes("a private reason")))
        assert.deepEqual(await tool("list_choices", { command: "demo.broken", argument: "what" }), { text: "The launcher could not do this", isError: true })
        assert.match(host.logs.join("\n"), /list_choices: a private reason/)
    })

    it("shows each run on the screen and in a list, which a reload of the files keeps", async () => {
        const made = await launcher(settingsOf(["demo.run", "demo.say"]))
        await made.run("demo.run")
        await made.run("demo.say", { query: "hi" })
        await made.run("evil\n\nname")
        assert.deepEqual(made.host.alerts, ["From an MCP client: Demo: Run", "From an MCP client: Say …"])
        assert.ok(made.host.logs.includes("info: mcp: a client runs demo.run"))
        assert.ok(!made.host.logs.join("").includes('"hi"'))
        made.kernel.start({ settings: settingsOf(["demo.run"]) })
        made.kernel.executeCommand("mcp.showLog")
        await settle()
        assert.deepEqual(made.host.labels(), ["evil name", "Say …", "Demo: Run"])
        assert.match(made.host.view.rows[0].description, /^\d\d:\d\d:\d\d · not allowed$/)
        assert.match(made.host.view.rows[1].description, /· ended · \{"query":"hi"\}$/)
    })
})

describe("mcp: the protocol", () => {
    const answerOf = async (made, request) => { const { status, headers, body } = await made.send(request); return { status, headers, ...(body ? JSON.parse(body) : {}) } }

    it("tells what it can, in the form of 2026-07-28", async () => {
        const made = await launcher(settingsOf([]))
        const { status, headers, id, result } = await answerOf(made, { body: { jsonrpc: "2.0", id: "a", method: "server/discover", params: { _meta: META } } })
        assert.deepEqual([status, headers["Content-Type"], id, result.resultType, result.supportedVersions[0], result.capabilities, result.cacheScope], [200, "application/json", "a", "complete", "2026-07-28", { tools: {} }, "private"])
        assert.ok(Number.isInteger(result.ttlMs) && result._meta["io.modelcontextprotocol/serverInfo"].name === "commandlayer")
        const tools = (await answerOf(made)).result
        assert.deepEqual(tools.tools.map((tool) => [tool.name, tool.inputSchema.type]), [["list_commands", "object"], ["list_choices", "object"], ["run_command", "object"]])
        assert.ok(tools.resultType === "complete" && Number.isInteger(tools.ttlMs))
    })

    it("asks for the headers and the _meta of 2026-07-28", async () => {
        const made = await launcher(settingsOf([]))
        const call = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_commands", _meta: META } }
        const codeOf = async (request) => { const { status, error } = await answerOf(made, request); return [status, error?.code] }
        assert.deepEqual(await codeOf({ headers: { "MCP-Protocol-Version": undefined } }), [400, -32020])
        assert.deepEqual(await codeOf({ headers: { "Mcp-Method": "tools/call" } }), [400, -32020])
        assert.deepEqual(await codeOf({ headers: { "Mcp-Method": undefined } }), [400, -32020])
        assert.deepEqual(await codeOf({ body: call, headers: { "Mcp-Name": "run_command" } }), [400, -32020])
        assert.deepEqual(await codeOf({ body: call, headers: { "Mcp-Name": `=?base64?${Buffer.from("list_commands").toString("base64")}?=` } }), [200, undefined])
        assert.deepEqual(await codeOf({ body: { jsonrpc: "2.0", id: 1, method: "tools/list" } }), [400, -32602])
        assert.deepEqual(await codeOf({ body: { jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { ...META, "io.modelcontextprotocol/protocolVersion": "2025-11-25" } } } }), [400, -32020])
        assert.deepEqual(await codeOf({ body: { jsonrpc: "2.0", id: 1, method: "prompts/list", params: { _meta: META } } }), [404, -32601])
        assert.deepEqual(await codeOf({ body: { ...call, params: { ...call.params, name: "other" } } }), [200, -32602])
        const { status, error } = await answerOf(made, { headers: { "MCP-Protocol-Version": "1900-01-01" } })
        assert.deepEqual([status, error.code, error.data], [400, -32022, { supported: ["2026-07-28", "2025-11-25", "2025-06-18"], requested: "1900-01-01" }])
    })

    it("greets an older client and answers it in its form", async () => {
        const made = await launcher(settingsOf(["demo.run"]))
        const greet = (protocolVersion) => answerOf(made, { headers: { "MCP-Protocol-Version": undefined, "Mcp-Method": undefined }, body: { jsonrpc: "2.0", id: 0, method: "initialize", params: { protocolVersion, capabilities: {}, clientInfo: { name: "old", version: "1" } } } })
        assert.deepEqual([(await greet("2025-06-18")).result.protocolVersion, (await greet("2024-11-05")).result.protocolVersion], ["2025-06-18", "2025-11-25"])
        const old = { "MCP-Protocol-Version": "2025-11-25", "Mcp-Method": undefined, "Mcp-Name": undefined }
        assert.deepEqual((({ status, headers }) => [status, headers["Content-Type"]])(await made.send({ headers: old, body: { jsonrpc: "2.0", method: "notifications/initialized" } })), [202, undefined])
        assert.deepEqual((await answerOf(made, { headers: old, body: { jsonrpc: "2.0", id: 1, method: "ping" } })).result, {})
        assert.deepEqual(Object.keys((await answerOf(made, { headers: old, body: { jsonrpc: "2.0", id: 2, method: "tools/list" } })).result), ["tools"])
        const { result } = await answerOf(made, { headers: old, body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "run_command", arguments: { command: "demo.run" } } } })
        assert.deepEqual([result.isError, "resultType" in result, made.ran.length], [false, false, 1])
    })

    it("refuses a body that is not one request", async () => {
        const made = await launcher(settingsOf(["demo.run"]))
        const call = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "run_command", arguments: { command: "demo.run" }, _meta: META } }
        for (const body of ["", "{", "null", "3", JSON.stringify([call]), "{}", JSON.stringify({ ...call, id: null }), JSON.stringify({ ...call, params: [] })]) assert.equal((await made.send({ body, headers: { "Mcp-Method": "tools/call", "Mcp-Name": "run_command" } })).status, 400, body)
        assert.equal((await made.send({ body: call, headers: { "Content-Type": "text/plain" } })).status, 415)
        assert.deepEqual(made.ran, [])
    })

    it("works over a real connection", async () => {
        const made = await launcher(settingsOf(["demo.say"]))
        const { answer } = made.servers[0]
        const real = http.createServer((request, response) => {
            let body = ""
            request.on("data", (part) => { body += part }).on("end", async () => {
                // The port is free here, and the plugin knows the one of its setting.
                const given = await answer({ method: request.method, path: request.url, headers: { ...request.headers, host: `127.0.0.1:${PORT}` }, body })
                response.writeHead(given.status, given.headers).end(given.body)
            })
        })
        await new Promise((resolve) => { real.listen(0, "127.0.0.1", () => resolve(undefined)) })
        try {
            const url = `http://127.0.0.1:${/** @type {any} */ (real.address()).port}/mcp`
            const post = (body, headers = {}) => fetch(url, { method: "POST", body: JSON.stringify(body), headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${TOKEN}`, "MCP-Protocol-Version": mcp.MODERN, "Mcp-Method": body.method, ...headers } })
            const params = { name: "run_command", arguments: { command: "demo.say", arguments: { query: "Grüße" } }, _meta: META }
            const answered = await post({ jsonrpc: "2.0", id: 1, method: "tools/call", params }, { "Mcp-Name": "run_command" })
            assert.deepEqual([answered.status, answered.headers.get("content-type")], [200, "application/json"])
            assert.equal(/** @type {any} */ (await answered.json()).result.isError, false)
            assert.deepEqual(made.ran, [["demo.say", { query: "Grüße" }]])
            assert.equal((await post({ jsonrpc: "2.0", id: 2, method: "tools/list" }, { Authorization: "Bearer no" })).status, 401)
        } finally { real.close() }
    })
})

describe("the line for Claude Code", () => {
    it("has no token, and gives Claude Code a helper that reads it from the Keychain", async () => {
        const made = await launcher(settingsOf([], { "mcp.port": 50000 }))
        await made.kernel.executeCommand("mcp.copyClaudeCodeSetup")
        const [line] = made.copied
        assert.ok(!line.includes(TOKEN) && !line.includes("\n"))
        // Run by a real shell, with a `security` and a `claude` that only write down what they got.
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "mcp-"))
        try {
            const script = (name, text) => fs.writeFileSync(path.join(folder, name), `#!/bin/sh\n${text}\n`, { mode: 0o755 })
            script("claude", `for each in "$@"; do printf '%s\\n' "$each" >> "${folder}/claude.txt"; done`)
            script("security", `printf '%s\\n' "$*" >> "${folder}/security.txt"; [ "$1" = find-generic-password ] && echo ${TOKEN} || true`)
            const inShell = (text) => execFileSync("/bin/sh", ["-c", text.replaceAll("/usr/bin/security", "security")], { env: { PATH: `${folder}:/usr/bin:/bin` }, encoding: "utf8" })
            inShell(line)
            const [, , , , name, json] = fs.readFileSync(path.join(folder, "claude.txt"), "utf8").trim().split("\n")
            const server = JSON.parse(json)
            assert.deepEqual([name, server.type, server.url], ["commandlayer", "http", "http://127.0.0.1:50000/mcp"])
            assert.deepEqual(JSON.parse(inShell(server.headersHelper)), { Authorization: `Bearer ${TOKEN}` })
            // `-w` comes last, so `security` asks for the token and it is in no argument.
            assert.deepEqual(fs.readFileSync(path.join(folder, "security.txt"), "utf8").trim().split("\n"), ["add-generic-password -U -s Command Layer MCP -a commandlayer -w", "find-generic-password -s Command Layer MCP -w"])
        } finally { fs.rmSync(folder, { recursive: true }) }
    })
})

describe("the localServer service", () => {
    afterEach(() => { delete globalThis.hs })

    it("listens on this Mac only, without Bonjour and with a limit, and is destroyed when it stops", async () => {
        const calls = []
        let callback
        const server = new Proxy({}, { get: (target, name) => (...args) => {
            calls.push([name, ...args])
            if (name === "setCallback") callback = args[0]
            return name === "getPort" ? 5 : server
        } })
        globalThis.hs = /** @type {any} */ ({ httpserver: { create: () => server } })
        const { localServer } = require("../CommandLayer.spoon2/host/services/localserver.js")()
        const given = []
        const started = localServer.start({ port: 5, maxBody: 9, answer: async (request) => { given.push(request); return { status: 200, headers: {}, body: "" } } })
        const names = calls.map(([name]) => name)
        assert.deepEqual(calls.filter(([name]) => ["setInterface", "setBonjour", "setPort", "setMaxBodySize"].includes(name)), [["setInterface", "localhost"], ["setBonjour", false], ["setPort", 5], ["setMaxBodySize", 9]])
        assert.equal(names.at(-1), "start")
        await callback("POST", "/mcp", { Host: "x" }, "{}", {})
        assert.deepEqual(given, [{ method: "POST", path: "/mcp", headers: { Host: "x" }, body: "{}" }])
        assert.equal(started.isListening(), true)
        started.stop()
        assert.deepEqual(calls.slice(-2).map(([name]) => name), ["stop", "destroy"])
    })
})
