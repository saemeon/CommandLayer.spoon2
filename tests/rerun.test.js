"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const BRANCHES = [
    { kind: "branch", id: "main", label: "main", command: "demo.checkout" },
    { kind: "branch", id: "topic", label: "topic", command: "demo.checkout" },
]

function launcher({ branches = BRANCHES } = {}) {
    const calls = []
    const got = {}
    const run = (id) => (args) => { calls.push([id, { ...args }]); args.how = "changed" }
    const demo = () => ({
        name: "demo",
        commands: [
            {
                id: "demo.checkout", title: "Checkout", category: "Demo",
                args: { branch: { kind: "branch", pick: "demo.branches" }, how: { options: ["fast", "slow"] } }, run: run("demo.checkout"),
            },
            { id: "demo.find", title: "Find ${query}", category: "Demo", args: { query: { text: true } }, run: run("demo.find") },
            { id: "demo.plain", title: "Plain", run: run("demo.plain") },
            { id: "demo.silent", run: run("demo.silent") },
        ],
        sources: {
            "demo.branches": { mode: "list", kinds: ["branch"], pickers: ["root"], rows: () => branches },
            "demo.silent": { mode: "list", pickers: ["root"], rows: () => [{ label: "quiet row", command: "demo.silent", args: { on: true, size: 3, cmd: ["ls", "-l"] } }] },
        },
    })
    // The declaration too, for what no person can pick.
    const rerun = (cl) => (got.declaration = plugin("rerun")(cl))
    const made = setup([plugin("workbench"), demo, rerun])
    const open = async (query = "") => { made.kernel.enter({ query }); await tick() }
    const checkout = async (branch, how) => { await open(); await made.host.pick(branch); await made.host.pick(how) }
    const pick = async (label) => { await open(">"); await made.host.pick(label) }
    const recent = () => pick("Command: Run Recent Command…")
    const last = () => pick("Command: Run Last Command Again")
    const shown = () => made.host.view.rows.map((row) => [row.label, row.description])
    return Object.assign(made, { calls, got, open, checkout, pick, recent, last, shown })
}

describe("rerun", () => {
    it("loads without problems, with two commands in the palette and no keys", () => {
        const { problems, kernel } = launcher()
        assert.deepEqual(problems, [])
        assert.deepEqual(kernel.getCommands().filter((command) => command.plugin === "rerun" || command.id.startsWith("rerun."))
            .map((command) => [command.id, command.title, command.palette]), [
            ["rerun.last", "Run Last Command Again", undefined],
            ["rerun.recent", "Run Recent Command…", undefined],
        ])
        assert.ok(!kernel.getKeybindings().some((entry) => entry.command.startsWith("rerun.")))
    })

    it("has a codicon for each of its icons", () => {
        const { kernel } = launcher()
        const { CODICONS } = plugin("codicons")
        const symbols = kernel.getCommands().filter((command) => command.id.startsWith("rerun.")).map((command) => command.icon.symbol)
        assert.equal(symbols.length, 2)
        for (const symbol of symbols) assert.ok(CODICONS[symbol], symbol)
    })

    it("runs the last command again with its arguments, without asking", async () => {
        const made = launcher()
        await made.pick("Plain")
        await made.checkout("topic", "slow")
        await made.last()
        assert.equal(made.host.visible, false)
        assert.equal(made.calls.length, 3)
        const [id, { branch, how }] = made.calls[2]
        assert.deepEqual([id, branch.id, how], ["demo.checkout", "topic", "slow"])
    })

    it("keeps a copy of the arguments, which neither the caller nor a run can change", async () => {
        const made = launcher()
        const args = { how: "slow" }
        made.got.declaration.picked({ command: "demo.plain", args })
        args.how = "fast"
        await made.last()
        await made.last()
        assert.deepEqual(made.calls, [["demo.plain", { how: "slow" }], ["demo.plain", { how: "slow" }]])
    })

    it("lists the commands picked, latest first, and runs the one picked", async () => {
        const made = launcher()
        await made.checkout("main", "fast")
        await made.pick("Plain")
        await made.checkout("topic", "slow")
        await made.recent()
        assert.deepEqual(made.shown(), [["Demo: Checkout", "topic · slow"], ["Plain", ""], ["Demo: Checkout", "main · fast"]])
        await made.host.pick(2)
        assert.deepEqual([made.calls.length, made.calls[3][1].branch.id, made.calls[3][1].how], [4, "main", "fast"])
    })

    it("finds a recent command by its arguments", async () => {
        const made = launcher()
        await made.checkout("main", "fast")
        await made.checkout("topic", "slow")
        await made.recent()
        await made.host.type("main")
        assert.deepEqual(made.shown(), [["Demo: Checkout", "main · fast"]])
    })

    it("shows typed text as it is, on one line, and a command without a title by its id", async () => {
        const made = launcher()
        await made.open()
        await made.host.type("two  words zz")
        await made.host.pick("Demo: Find two  words zz")
        await made.open()
        await made.host.pick("quiet row")
        await made.recent()
        assert.deepEqual(made.shown(), [["demo.silent", "3 · ls -l"], ["Demo: Find …", "two words zz"]])
        await made.host.pick("Demo: Find …")
        assert.deepEqual(made.calls.at(-1), ["demo.find", { query: "two  words zz" }])
    })

    it("moves the same command with the same arguments to the front", async () => {
        const branches = BRANCHES.map((branch) => ({ ...branch }))
        const made = launcher({ branches })
        await made.checkout("main", "fast")
        await made.checkout("topic", "fast")
        // The same branch still, though its row reads differently now.
        branches[0].description = "2 minutes ago"
        await made.checkout("main", "fast")
        await made.recent()
        assert.deepEqual(made.shown(), [["Demo: Checkout", "main · fast"], ["Demo: Checkout", "topic · fast"]])
    })

    it("keeps apart two items that share a label, and two selections that start with the same file", async () => {
        const made = launcher()
        const { picked } = made.got.declaration
        const file = { kind: "file", id: "/a/x", label: "x" }
        picked({ command: "demo.plain", args: { target: file } })
        picked({ command: "demo.plain", args: { target: { ...file, id: "/b/x" } } })
        picked({ command: "demo.plain", args: { target: { ...file, paths: ["/a/x", "/a/y"] } } })
        await made.recent()
        assert.equal(made.host.view.rows.length, 3)
    })

    it("keeps the latest twenty", async () => {
        const made = launcher()
        for (let size = 1; size <= 21; size++) made.got.declaration.picked({ command: "demo.plain", args: { size } })
        await made.recent()
        assert.equal(made.host.view.rows.length, 20)
        assert.deepEqual([made.shown()[0], made.shown()[19]], [["Plain", "21"], ["Plain", "2"]])
    })

    it("counts a command run many times as one of the twenty", async () => {
        const made = launcher()
        made.got.declaration.picked({ command: "demo.silent", args: {} })
        for (let time = 1; time <= 20; time++) made.got.declaration.picked({ command: "demo.plain", args: {} })
        await made.recent()
        assert.deepEqual(made.host.labels(), ["Plain", "demo.silent"])
    })

    it("leaves out its own commands and the picker's controls", async () => {
        const made = launcher()
        await made.pick("Plain")
        await made.last()
        made.got.declaration.picked({ command: "quickOpen", args: { query: "files " } })
        made.got.declaration.picked({ command: "quickOpen.showActions", args: {} })
        await made.recent()
        assert.deepEqual(made.host.labels(), ["Plain"])
    })

    it("leaves out an action on a row that leaves nothing behind, also among several", async () => {
        const made = launcher()
        await made.pick("Plain")
        const secret = { kind: "text", text: "secret", command: "quickOpen.acceptWithoutHistory" }
        made.got.declaration.picked({ command: "demo.find", args: { query: secret } })
        made.got.declaration.picked({ command: "demo.find", args: { query: [{ kind: "text", text: "open" }, secret] } })
        await made.recent()
        assert.deepEqual(made.host.labels(), ["Plain"])
    })

    it("says that nothing has been run yet: an alert, and a row that cannot be picked", async () => {
        const made = launcher()
        await made.last()
        assert.deepEqual(made.host.alerts, ["Nothing has been run yet"])
        await made.recent()
        await made.host.type("main")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.enabled]), [["Nothing has been run yet", false]])
    })

    it("leaves it to the kernel to say that a command is gone", async () => {
        const made = launcher()
        made.got.declaration.picked({ command: "gone.away", args: {} })
        await made.last()
        assert.deepEqual(made.host.alerts, ['There is no command "gone.away".'])
    })
})
