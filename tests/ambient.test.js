"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const service = require("../CommandLayer.spoon2/host/services/ambient.js")

const KEYS = ["clipboard", "hostName", "online"]

/** A launcher with a picker `<key>` for each key, whose source reads that key alone. */
function launcher({ clipboard = "copied", online = true, settings, extra = [], scutil = { stdout: "Test Mac\n" } } = {}) {
    const state = { clipboard: 0, online: 0, stopped: 0, types: null, seen: [] }
    const services = {
        ambient: {
            clipboardText: (types) => { state.clipboard++; state.types = types; return clipboard },
            online: () => { state.online++; return online },
            stopWatching: () => { state.stopped++ },
        },
        clipboard: { read: () => { throw new Error("read without a look at the types") } },
    }
    const reader = () => ({
        name: "reader",
        sources: Object.fromEntries(KEYS.map((key) => [`reader.${key}`, {
            mode: "list", pickers: [key], rows: (query, ctx) => { state.seen.push(ctx[key]); return [] },
        }])),
        pickers: [...KEYS, "none"].map((name) => ({ name })),
    })
    const made = setup([plugin("workbench"), plugin("ambient"), reader, ...extra], { services, settings })
    made.host.answers = () => scutil
    const reads = () => ({ clipboard: state.clipboard, hostName: made.host.execs.length, online: state.online })
    return Object.assign(made, { state, reads })
}

async function open(made, options) {
    made.kernel.enter(options)
    for (let i = 0; i < 4; i++) await tick()
}

describe("ambient", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("computes no key when nothing reads one", async () => {
        const made = launcher()
        await open(made)
        await open(made, { picker: "none" })
        assert.deepEqual(made.reads(), { clipboard: 0, hostName: 0, online: 0 })
    })

    for (const [key, value] of [["clipboard", "copied"], ["hostName", "Test Mac"], ["online", true]]) {
        it(`computes only ${key} for a source that reads it, once per open`, async () => {
            const made = launcher()
            await open(made, { picker: key })
            await made.host.type("x")
            assert.deepEqual(made.reads(), { clipboard: 0, hostName: 0, online: 0, [key]: 1 })
            assert.equal(made.state.seen.at(-1), value)
        })

        it(`computes only ${key} for a clause that reads it`, async () => {
            const clauses = () => ({
                name: "clauses",
                commands: [
                    { id: "clauses.is", title: "Key Holds", when: value === true ? key : `${key} == '${value}'`, run: () => {} },
                    { id: "clauses.not", title: "Key Fails", when: `!${key}`, run: () => {} },
                ],
            })
            const made = launcher({ extra: [clauses] })
            await open(made, { query: ">key" })
            assert.deepEqual(made.reads(), { clipboard: 0, hostName: 0, online: 0, [key]: 1 })
            assert.ok(made.host.labels().includes("Key Holds"))
            assert.ok(!made.host.labels().includes("Key Fails"))
        })
    }

    it("leaves clipboard unset for a private or an empty one", async () => {
        for (const clipboard of [null, ""]) {
            const made = launcher({ clipboard })
            await open(made, { picker: "clipboard" })
            assert.deepEqual(made.state.seen, [undefined])
        }
    })

    it("hands the person's own private types to the service", async () => {
        const made = launcher({ settings: '{ "ambient.privateTypes": ["com.example.secret"] }' })
        await open(made, { picker: "clipboard" })
        assert.deepEqual(made.state.types, ["com.example.secret"])
    })

    it("reads the clipboard again on the next open", async () => {
        const made = launcher()
        await open(made, { picker: "clipboard" })
        await made.host.escape()
        await open(made, { picker: "clipboard" })
        assert.equal(made.state.clipboard, 2)
    })

    it("asks scutil for the name once, and keeps it", async () => {
        const made = launcher()
        await open(made, { picker: "hostName" })
        await made.host.escape()
        made.state.seen.length = 0
        await open(made, { picker: "hostName" })
        assert.deepEqual(made.state.seen, ["Test Mac"])
        assert.deepEqual(made.host.execs.map(({ command, args }) => [command, ...args]), [["/usr/sbin/scutil", "--get", "ComputerName"]])
    })

    it("leaves hostName unset when scutil fails, and asks again on the next open", async () => {
        const made = launcher({ scutil: { code: 1, stderr: "not set" } })
        await open(made, { picker: "hostName" })
        assert.equal(made.state.seen.at(-1), undefined)
        assert.deepEqual(made.host.logs, ["error: ambient: scutil: not set"])
        await made.host.escape()
        await open(made, { picker: "hostName" })
        assert.equal(made.host.execs.length, 2)
    })

    it("gives online once the first report is there", async () => {
        const made = launcher({ online: Promise.resolve(false) })
        await open(made, { picker: "online" })
        assert.deepEqual(made.state.seen, [undefined, false])
    })

    it("stops the watcher when it is unloaded", () => {
        const made = launcher()
        made.kernel.stop()
        assert.equal(made.state.stopped, 1)
    })

    it("writes the clipboard's text to no log and to no history", async () => {
        const secret = () => ({
            name: "secret",
            commands: [{ id: "secret.use", title: "Use Copy", when: "clipboard", run: (args, ctx) => { used.push(ctx.clipboard) } }],
        })
        const used = []
        const made = launcher({ clipboard: "s3cret", extra: [secret] })
        await open(made, { query: ">use copy" })
        await made.host.pick("Use Copy")
        assert.deepEqual(used, ["s3cret"])
        assert.ok(made.host.saved)
        assert.ok(!JSON.stringify([made.host.logs, made.host.alerts, made.host.saved]).includes("s3cret"))
    })
})

describe("the ambient service", () => {
    afterEach(() => { delete globalThis.hs })

    // `during` runs while the text is read, as another app that copies at that moment.
    function clipboard({ types = ["public.utf8-plain-text"], text = "word", more, how = "clipboardText", during = () => {} } = {}) {
        let reads = 0
        const pasteboard = {
            changeCount: 5,
            types: () => types,
            readString: () => { reads++; during(pasteboard); return text },
        }
        globalThis.hs = /** @type {any} */ ({ pasteboard })
        const ask = () => service().ambient[how](more)
        return { value: ask(), reads }
    }

    it("gives the clipboard's text, and null for one without text", () => {
        assert.equal(clipboard().value, "word")
        assert.equal(clipboard({ types: ["public.png"], text: null }).value, null)
    })

    it("never reads a copy that is marked private", () => {
        for (const type of [
            "org.nspasteboard.ConcealedType", "org.nspasteboard.TransientType", "org.nspasteboard.AutoGeneratedType",
            "com.agilebits.onepassword", "de.petermaurer.TransientPasteboardType", "com.typeit4me.clipping", "Pasteboard generator type",
        ]) {
            assert.deepEqual(clipboard({ types: ["public.utf8-plain-text", type] }), { value: null, reads: 0 }, type)
        }
    })

    it("adds the types it is given to the ones it knows", () => {
        const more = ["com.example.secret"]
        assert.deepEqual(clipboard({ types: ["com.example.secret"], more }), { value: null, reads: 0 })
        assert.deepEqual(clipboard({ types: ["org.nspasteboard.ConcealedType"], more }), { value: null, reads: 0 })
    })

    it("gives nothing when another copy came in while it read", () => {
        assert.equal(clipboard({ during: (pasteboard) => { pasteboard.changeCount++ } }).value, null)
    })

    it("says what is on the clipboard, and reads no text of a private copy or of files", () => {
        const content = (world) => { const { value, reads } = clipboard({ how: "clipboardContent", ...world }); return [value, reads] }
        assert.deepEqual(content(), [{ kind: "text", text: "word" }, 1])
        assert.deepEqual(content({ types: ["public.utf8-plain-text", "org.nspasteboard.ConcealedType"] }), [{ kind: "private" }, 0])
        assert.deepEqual(content({ types: ["public.utf8-plain-text", "com.example.secret"], more: ["com.example.secret"] }), [{ kind: "private" }, 0])
        assert.deepEqual(content({ types: ["public.file-url", "public.utf8-plain-text"], text: "a.pdf" }), [{ kind: "files" }, 0])
        assert.deepEqual(content({ types: ["public.png"], text: null }), [{ kind: "other" }, 1])
        assert.deepEqual(content({ types: [], text: null }), [{ kind: "empty" }, 1])
        assert.deepEqual(content({ during: (pasteboard) => { pasteboard.changeCount++ } }), [{ kind: "changing" }, 1])
    })

    // Bits as in SCNetworkReachabilityFlags: reachable is 2, connectionRequired 4, isDirect 131072.
    function network() {
        const world = { made: 0, running: 0, report: null }
        globalThis.hs = /** @type {any} */ ({
            network: {
                reachabilityFlags: { reachable: 2, connectionRequired: 4, isDirect: 131072 },
                reachabilityInternet() {
                    world.made++
                    return {
                        // As macOS does before its first report, whatever the network is.
                        status: () => 0,
                        setCallback(callback) { world.report = (flags) => callback(this, flags); return this },
                        start() { world.running++; return this },
                        stop() { world.running--; return this },
                    }
                },
            },
        })
        return { world, ambient: service().ambient }
    }

    it("starts no watcher until online is asked", () => {
        const { world, ambient } = network()
        assert.equal(world.made, 0)
        ambient.stopWatching()
        assert.equal(world.running, 0)
    })

    it("waits for the first report, then answers at once from one watcher", async () => {
        const { world, ambient } = network()
        const first = ambient.online()
        const second = ambient.online()
        assert.equal(second, first)
        world.report(131074)
        assert.equal(await first, true)
        assert.equal(ambient.online(), true)
        world.report(0)
        assert.equal(ambient.online(), false)
        world.report(4)
        assert.equal(ambient.online(), false)
        world.report(2)
        assert.equal(ambient.online(), true)
        assert.deepEqual([world.made, world.running], [1, 1])
    })

    it("stops the watcher, and starts a new one when asked again", async () => {
        const { world, ambient } = network()
        ambient.online()
        world.report(2)
        ambient.stopWatching()
        assert.equal(world.running, 0)
        const again = ambient.online()
        world.report(0)
        assert.equal(await again, false)
        assert.deepEqual([world.made, world.running], [2, 1])
    })
})
