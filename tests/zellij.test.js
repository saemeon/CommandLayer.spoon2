"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const WEZTERM = "com.github.wez.wezterm"
// As zellij 0.46.2 prints it, for made sessions.
const LIST = [
    "old one [Created 1day 2h 3m 4s ago] ",
    "bb [odd] (EXITED) [Created 1m 8s ago] ",
    "-dash [Created 2m 2s ago] ",
    "gone [Created 4s ago] (EXITED - attach to resurrect)",
    "-gone [Created 9s ago] (EXITED - attach to resurrect)",
    "",
].join("\n")
const HEADING = "CLIENT_ID  ZELLIJ_PANE_ID RUNNING_COMMAND"
// `lsof -F pdn`: process 10 is the server of "old one", 20 that of "-dash"; 30 shows the first,
// 40 is between the two, and 50 only talks to itself.
const LSOF = [
    "p10", "f8", "d0xa1", "n/tmp/zellij-501/contract_version_1/aaaa", "f9", "d0xa2", "n/tmp/zellij-501/contract_version_1/aaaa", "f11", "d0xa3", "n->0xa4",
    "p20", "f8", "d0xb1", "n/tmp/zellij-501/contract_version_1/bbbb",
    "p30", "f5", "d0xc1", "n->0xa2", "f6", "d0xc1", "n->0xa2",
    "p40", "f5", "d0xd1", "n->0xa1", "f6", "d0xd2", "n->0xb1",
    "p50", "f5", "d0xe1", "n->0xe2", "f6", "d0xe2", "n->0xe1", "",
].join("\n")
const CACHE = "/me/Library/Caches/org.Zellij-Contributors.Zellij/contract_version_1/session_info"
const FILES = { [`${CACHE}/aaaa/session-metadata.kdl`]: 'name "old one"\ntabs {\n    name "Tab #1"\n}\n', [`${CACHE}/bbbb/session-metadata.kdl`]: 'name "-dash"\n' }

const wait = async () => { for (let i = 0; i < 12; i++) await tick() }

function launcher({ list = { stdout: LIST }, running = [WEZTERM], panes = [{ pane_id: 7, tty_name: "/dev/ttys003" }], clients = {}, end = {}, files = FILES } = {}) {
    const opened = []
    const focused = []
    const terminal = () => ({ name: "terminal", commands: [{ id: "terminal.run", run: (args) => { opened.push(args) } }] })
    const made = setup([plugin("workbench"), plugin("new"), plugin("wezterm"), terminal, plugin("zellij")], { services: {
        home: "/me", hasProgram: () => true, after: () => {},
        fs: { exists: () => true, read: (path) => files[path] ?? null },
        applications: { running: () => running.map((id) => ({ id })), isRunning: (id) => running.includes(id), launchOrFocus: (id) => { focused.push(id) } },
    } })
    made.host.answers = (command, args) => {
        if (command === "/usr/sbin/lsof") return { code: 1, stdout: LSOF }
        if (command === "/bin/ps") return { stdout: args.at(-1) === "30" ? "ttys003 \n" : "" }
        if (command.endsWith("wezterm")) return { stdout: args.includes("list") ? JSON.stringify(panes) : "" }
        if (args[0] === "list-sessions") return list
        if (args[1] === "action") return clients[args[0].replace("--session=", "")] ?? { stdout: `${HEADING}\n` }
        return end
    }
    const open = async (query) => { made.kernel.hide(); made.kernel.enter({ query }); await wait() }
    const actions = async (label) => { await open("zellij "); made.host.highlight(label); made.kernel.press("cmd+k"); await wait() }
    const changes = () => made.host.execs.filter(({ command, args }) => command === "zellij" && /^(kill|delete)/.test(args[0])).map(({ args }) => args)
    return Object.assign(made, { opened, focused, open, actions, changes })
}

describe("zellij", () => {
    it("reads the sessions, also with brackets in a name: running first, the latest of each first", () => {
        const { parseSessions } = plugin("zellij")
        assert.deepEqual(parseSessions(LIST), [
            { name: "bb [odd] (EXITED)", age: "1m 8s", exited: false },
            { name: "-dash", age: "2m 2s", exited: false },
            { name: "old one", age: "1day 2h 3m 4s", exited: false },
            { name: "gone", age: "4s", exited: true },
            { name: "-gone", age: "9s", exited: true },
        ])
        assert.deepEqual(parseSessions("here [Created 0s ago] (current)\nsomething else\n"), [{ name: "here", age: "0s", exited: false }])
        assert.deepEqual(parseSessions("a [Created 1month ago] \nb [Created 29days ago] \nc [Created 59m ago] \n").map(({ name }) => name), ["c", "b", "a"])
    })

    it("reads which process shows which session, and leaves out one that is between two", () => {
        assert.deepEqual(plugin("zellij").parseClients(LSOF), [{ pid: "30", path: "/tmp/zellij-501/contract_version_1/aaaa" }])
        assert.deepEqual(plugin("zellij").parseClients(""), [])
    })

    it("lists each session with its state, and only reads for it", async () => {
        const made = launcher({ clients: { "old one": { stdout: `${HEADING}\n9          terminal_1     vim\n` }, "-dash": { code: 1, stderr: "no answer" } } })
        assert.deepEqual(made.problems, [])
        await made.open("zellij ")
        assert.deepEqual(made.host.view.rows.map(({ label, description }) => [label, description]), [
            ["bb [odd] (EXITED)", "Detached · created 1m 8s ago"],
            ["-dash", "Running · created 2m 2s ago"],
            ["old one", "Attached · created 1day 2h 3m 4s ago"],
            ["gone", "Exited, a pick brings it back · created 4s ago"],
            ["-gone", "Exited, a pick brings it back · created 9s ago"],
        ])
        assert.deepEqual(made.host.execs.filter(({ command }) => command === "zellij").map(({ args }) => args), [
            ["list-sessions", "--no-formatting"],
            ...["bb [odd] (EXITED)", "-dash", "old one"].map((name) => [`--session=${name}`, "action", "list-clients"]),
        ])
    })

    it("does not wait for a session that hangs", async () => {
        const made = launcher()
        const answer = made.host.exec
        made.host.exec = (command, args, options) => args[0] === "--session=-dash" ? new Promise(() => {}) : answer(command, args, options)
        made.host.after = (seconds, fn) => { assert.equal(seconds, 2); setImmediate(fn) }
        await made.open("zellij ")
        assert.equal(made.host.view.rows.find(({ label }) => label === "-dash")?.description, "Running · created 2m 2s ago")
    })

    it("is an empty list without sessions, and says what zellij said when it fails", async () => {
        const none = launcher({ list: { code: 1, stderr: "No active zellij sessions found.\n" } })
        await none.open("zellij ")
        assert.deepEqual(none.host.labels(), ["No sessions"])
        const broken = launcher({ list: { code: 2, stderr: "first\nno permission\n" } })
        await broken.open("zellij ")
        assert.deepEqual(broken.host.view.rows.map(({ label, description, enabled }) => [label, description, enabled]), [["Zellij could not be read", "no permission", false]])
    })

    it("goes to the pane of WezTerm that shows the session", async () => {
        const made = launcher()
        await made.open("zellij ")
        await made.host.pick("old one")
        await wait()
        assert.deepEqual(made.host.execs.at(-1)?.args, ["cli", "--no-auto-start", "activate-pane", "--pane-id", "7"])
        assert.deepEqual([made.focused, made.opened, made.host.alerts], [[WEZTERM], [], []])
    })

    it("attaches in the terminal when no pane is known to show it", async () => {
        const attach = [{ cmd: ["zellij", "attach", "old one"], title: "Session old one", keepOpen: false }]
        for (const options of [{ running: [] }, { panes: [{ pane_id: 7, tty_name: "/dev/ttys009" }] }, { files: {} }, { files: { [`${CACHE}/aaaa/session-metadata.kdl`]: 'name "other"\n' } }]) {
            const made = launcher(options)
            await made.kernel.executeCommand("zellij.openSession", { session: "old one" })
            assert.deepEqual([made.opened, made.focused, made.host.alerts], [attach, [], []])
        }
    })

    it("brings an exited session back by attaching, never by the way that would replace it", async () => {
        const made = launcher()
        await made.kernel.executeCommand("zellij.openSession", { session: "gone" })
        await made.kernel.executeCommand("zellij.openSession", { session: "-gone" })
        assert.deepEqual(made.opened.map(({ cmd }) => cmd), [["zellij", "attach", "gone"]])
        assert.deepEqual(made.host.alerts, ["Zellij cannot bring back a session whose name starts with a dash"])
    })

    it("attaches to a name with a leading dash as the value of an option", async () => {
        const made = launcher({ running: [] })
        await made.kernel.executeCommand("zellij.openSession", { session: "-dash" })
        assert.deepEqual(made.opened[0].cmd, ["zellij", "options", "--session-name=-dash", "--attach-to-session=true"])
    })

    it("does not attach to another session whose name only starts the same", async () => {
        const made = launcher()
        await made.kernel.executeCommand("zellij.openSession", { session: "old" })
        assert.deepEqual([made.opened, made.host.alerts], [[], ["Zellij: there is no session old"]])
    })

    it("kills a running session and deletes an exited one, each after a question", async () => {
        const made = launcher()
        await made.actions("-dash")
        assert.deepEqual(made.host.labels().filter((label) => /Session/.test(label)), ["Go to Session…", "Kill Session…"])
        await made.host.pick("Kill Session…")
        await wait()
        assert.equal(made.host.view.placeholder, "Kill the session -dash? What runs in it ends.")
        assert.deepEqual(made.changes(), [])
        await made.host.pick("Yes")
        await wait()
        await made.actions("gone")
        assert.deepEqual(made.host.labels().filter((label) => /Session/.test(label)), ["Go to Session…", "Delete Session…"])
        await made.host.pick("Delete Session…")
        await wait()
        assert.equal(made.host.view.placeholder, "Delete the session gone? It cannot be brought back.")
        await made.host.pick("No")
        await wait()
        assert.deepEqual(made.changes(), [["kill-session", "--", "-dash"]])
        await made.actions("gone")
        await made.host.pick("Delete Session…")
        await wait()
        await made.host.pick("Yes")
        await wait()
        assert.deepEqual(made.changes().at(-1), ["delete-session", "--", "gone"])
        assert.deepEqual(made.host.alerts, ["-dash is killed", "gone is deleted"])
    })

    it("says why a session was not deleted", async () => {
        const made = launcher({ end: { code: 1, stderr: 'A session by the name "gone" exists and is active, use --force to delete it.' } })
        await made.actions("gone")
        await made.host.pick("Delete Session…")
        await wait()
        await made.host.pick("Yes")
        await wait()
        assert.deepEqual(made.host.alerts, ['Zellij: A session by the name "gone" exists and is active, use --force to delete it.'])
    })

    it("makes a session from the list of new things", async () => {
        const made = launcher()
        await made.open("new ")
        await made.host.pick("New Session …")
        await made.host.type("my work")
        await made.host.pick("my work")
        await wait()
        assert.deepEqual(made.opened, [{ cmd: ["zellij", "--session=my work"], title: "New session my work", keepOpen: false }])
    })

    it("refuses a name that is taken or that Zellij cannot use", async () => {
        const made = launcher()
        for (const query of ["old one", "a/b", "-x", " "]) await made.kernel.executeCommand("zellij.newSession", { query })
        assert.deepEqual(made.opened, [])
        assert.equal(made.host.alerts.length, 4, made.host.alerts.join(" | "))
        assert.match(made.host.alerts[0], /There is a session with this name/)
        assert.match(made.host.alerts[2], /cannot start with a dash/)
    })
})
