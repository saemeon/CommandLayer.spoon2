"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const spoonsService = require("../CommandLayer.spoon2/host/services/spoons.js")

async function openPalette({ kernel }) {
    kernel.enter({ query: ">" })
    await tick()
}

describe("snippets of the person's own", () => {
    const SNIPPETS = [
        { title: "Signature", body: ["Kind regards", "Ada"] },
        { title: "Note", body: "${date:YYYY}: ${clipboard:/trim} (${selectedText})" },
        { title: "Greeting", body: "Dear ${input:Name}, $& ${input:Name:/upcase}" },
    ]

    function own({ snippets = SNIPPETS, clipboard = " copied; $(id) ${input:x} " } = {}) {
        const keys = []
        const written = []
        const made = setup([plugin("workbench"), plugin("system"), plugin("ambient"), plugin("selection"), plugin("snippets")], {
            settings: JSON.stringify({ "snippets.snippets": snippets }),
            services: {
                ambient: { clipboardText: () => clipboard, stopWatching() {} }, selection: { read: () => "it's" },
                clipboard: { write: (text) => { written.push(text) } }, after: (seconds, run) => { setImmediate(run) },
                keyStroke: (modifiers, key) => { keys.push([...modifiers, key].join("+")) },
            },
        })
        const wait = async () => { for (let i = 0; i < 8; i++) await tick() }
        const pick = async (label) => { made.kernel.enter(); await wait(); await made.host.pick(label); await wait() }
        return Object.assign(made, { keys, written, wait, pick })
    }

    it("are rows that paste their text after the launcher has closed", async () => {
        const made = own()
        assert.deepEqual(made.problems, [])
        await made.pick("Signature")
        assert.deepEqual([made.written, made.keys, made.host.visible], [["Kind regards\nAda"], ["cmd+v"], false])
    })

    it("are filled in once, as plain text", async () => {
        const made = own()
        await made.pick("Note")
        assert.deepEqual(made.written, [`${new Date().getFullYear()}: copied; $(id) \${input:x} (it's)`])
    })

    it("ask, and paste nothing when the question is left", async () => {
        const made = own()
        await made.pick("Greeting")
        assert.equal(made.host.view.placeholder, "Name")
        await made.host.type("Éva")
        await made.host.pick("Éva")
        await made.wait()
        assert.deepEqual(made.written, ["Dear Éva, $& ÉVA"])
        await made.pick("Greeting")
        await made.host.escape()
        await made.wait()
        assert.deepEqual([made.written.length, made.keys.length, made.host.alerts], [1, 1, []])
    })

    it("paste nothing and say so when a value or the snippet is missing", async () => {
        const made = own({ clipboard: null })
        await made.pick("Note")
        await made.kernel.executeCommand("snippets.insert", { snippet: "Gone" })
        assert.deepEqual([made.written, made.host.alerts], [[], ["There is no clipboard now, which the snippet needs", 'There is no snippet "Gone" in snippets.snippets']])
    })

    it("can be chosen from the command, and run by title from a key", async () => {
        const made = own()
        await openPalette(made)
        await made.host.pick("Snippets: Insert Snippet…")
        await made.wait()
        assert.deepEqual(made.host.labels().sort(), ["Greeting", "Note", "Signature"])
        await made.host.pick("Signature")
        await made.wait()
        await made.kernel.executeCommand("snippets.insert", { snippet: "Signature" })
        await made.wait()
        assert.deepEqual([made.written, made.keys], [["Kind regards\nAda", "Kind regards\nAda"], ["cmd+v", "cmd+v"]])
    })

    it("offer no command without a snippet", async () => {
        const made = own({ snippets: [] })
        await openPalette(made)
        assert.equal(made.host.labels().some((label) => /Snippet/.test(label)), false)
    })

    it("are rows that name their snippet, so a favorite of one saves no text", async () => {
        const made = own()
        let rowsOf
        made.kernel.use((cl) => { rowsOf = cl.getRows; return { name: "reader" } })
        made.kernel.start({ settings: JSON.stringify({ "snippets.snippets": SNIPPETS }) })
        const { kind, command, args } = (await rowsOf("snippets.list")).find((row) => row.label === "Signature")
        assert.deepEqual({ kind, command, args }, { kind: "snippet", command: "snippets.insert", args: { snippet: "Signature" } })
    })

    it("show a wrong entry as a problem and keep the others", async () => {
        const made = own({ snippets: [{ title: "Empty" }, SNIPPETS[0]] })
        assert.deepEqual(made.problems.map((each) => each.message), ["snippets.snippets, entry 1: needs a body"])
        await made.pick("Signature")
        assert.equal(made.written.length, 1)
    })
})

describe("the snippets of the Spoon Snippets", () => {
    const TEXTS = { ";sig": "Best ${date}", ";n": () => { made.count++; return `number ${made.count}` }, ";bad": () => { throw new Error("broken") }, Mine: "theirs", ";odd": 3 }
    const made = { count: 0 }

    function withSpoon(run, snippets = TEXTS) {
        return async () => {
            const before = globalThis.hs
            globalThis.hs = /** @type {any} */ ({ spoons: snippets ? { Snippets: { snippets } } : {} })
            made.count = 0
            const written = []
            try {
                const launcher = setup([plugin("workbench"), plugin("system"), plugin("snippets")], {
                    settings: JSON.stringify({ "snippets.snippets": [{ title: "Mine", body: "mine" }] }),
                    services: { ...spoonsService(), fs: { exists: () => false }, clipboard: { write: (text) => { written.push(text) } }, after() {} },
                })
                launcher.kernel.enter()
                await tick()
                await run({ ...launcher, written })
            } finally {
                globalThis.hs = before
            }
        }
    }
    const shown = (host) => host.view.rows.filter((row) => row.kind === "snippet").map(({ label, description }) => [label, description])

    it("are rows beside the person's own, which win, and no function is called for them", withSpoon(({ host, problems }) => {
        assert.deepEqual(problems, [])
        assert.deepEqual(shown(host).sort(), [[";bad", "Spoon Snippets"], [";n", "Spoon Snippets"], [";sig", "Spoon Snippets · Best ${date}"], ["Mine", "mine"]])
        assert.equal(made.count, 0)
    }))

    it("are pasted as the Spoon has them, and a function is called once at the pick", withSpoon(async ({ host, kernel, written }) => {
        await host.pick(";n")
        await tick()
        assert.deepEqual([written, made.count], [["number 1"], 1])
        for (const snippet of [";sig", "Mine"]) await kernel.executeCommand("snippets.insert", { snippet })
        assert.deepEqual(written, ["number 1", "Best ${date}", "mine"])
    }))

    it("paste nothing when the function fails", withSpoon(async ({ host, written }) => {
        await host.pick(";bad")
        await tick()
        assert.deepEqual([written, host.alerts.length], [[], 1])
        assert.match(host.alerts[0], /broken/)
    }))

    it("are not there without the Spoon", withSpoon(({ host }) => {
        assert.deepEqual(shown(host), [["Mine", "mine"]])
    }, null))
})
