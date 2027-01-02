"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const wait = async (times = 10) => { for (let i = 0; i < times; i++) await tick() }

function launcher({ selection } = {}) {
    const there = new Set(["/me/Git", "/me/a.txt", "/x/b.pdf"])
    const copied = []
    const others = () => ({
        name: "others", context: { finderSelection: () => selection },
        sources: { others: { mode: "list", pickers: ["found"], rows: () => [...there].map((path) => ({ kind: path.includes(".") ? "file" : "folder", id: path, path, label: path.split("/").pop(), command: "files.open" })) } },
        pickers: [{ name: "found", prefix: "found " }],
    })
    const made = setup([...["workbench", "apps", "system"].map(plugin), others, plugin("collection"), (cl) => ({ ...plugin("files")(cl), context: {} })], { services: {
        home: "/me", expand: (path) => path.replace(/^~/, "/me"), fs: { exists: (path) => there.has(path), isDirectory: (path) => there.has(path) && !path.includes("."), list: () => [] },
        applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) }, clipboard: { writeFiles: (paths) => { copied.push(paths); return true } },
    } })
    const act = async (label, action) => { made.host.highlight(label); made.kernel.press("cmd+k"); await wait(); await made.host.pick(action); await wait() }
    const open = async (query) => { made.kernel.enter({ query }); await wait() }
    return Object.assign(made, { there, copied, act, open })
}

describe("collection", () => {
    it("stays when a setting changes, and is empty in another Hammerspoon", async () => {
        const made = launcher()
        await made.kernel.executeCommand("collection.add", { target: { kind: "file", path: "/me/a.txt" } })
        made.kernel.start({ settings: '{ "quickOpen.compact": false }' })
        await made.kernel.executeCommand("collection.add", { target: { kind: "file", path: "/x/b.pdf" } })
        assert.equal(made.host.alerts.at(-1), "The collection has 2 items")
        const other = launcher()
        await other.kernel.executeCommand("collection.add", { target: { kind: "file", path: "/x/b.pdf" } })
        assert.equal(other.host.alerts.at(-1), "The collection has 1 item")
    })

    it("takes files from a list, which stays open for the next one, and runs an action on all", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await made.open("found ")
        for (const label of ["Git", "a.txt", "b.pdf"]) {
            await made.act(label, "Add to Collection")
            assert.equal(made.host.visible, true)
            assert.ok(made.host.labels().includes("b.pdf"))
        }
        assert.deepEqual(made.host.alerts, ["The collection has 1 item", "The collection has 2 items", "The collection has 3 items"])
        await made.host.type("collection ")
        await wait()
        assert.deepEqual(made.host.labels(), ["All 3 Items", "Git", "a.txt", "b.pdf", "Clear Collection"])
        await made.host.pick("All 3 Items")
        await wait()
        await made.host.pick("Copy")
        // A file is first, so that an action for files only is offered.
        assert.deepEqual(made.copied, [["/me/a.txt", "/me/Git", "/x/b.pdf"]])
    })

    it("adds everything selected in Finder, and each path once", async () => {
        const made = launcher({ selection: { kind: "file", id: "/me/a.txt", path: "/me/a.txt", label: "a.txt", paths: ["/me/a.txt", "/x/b.pdf"] } })
        await made.kernel.executeCommand("collection.add", { target: { kind: "folder", path: "~/Git/" } })
        await made.kernel.executeCommand("collection.add")
        await made.kernel.executeCommand("collection.add", { target: "/me/a.txt" })
        await made.kernel.executeCommand("collection.show")
        await wait()
        assert.deepEqual(made.host.labels(), ["All 3 Items", "Git", "a.txt", "b.pdf", "Clear Collection"])
    })

    it("closes after it took the Finder selection from the list of commands", async () => {
        const made = launcher({ selection: { kind: "file", id: "/me/a.txt", path: "/me/a.txt", label: "a.txt" } })
        await made.open(">Add to Collection")
        await made.host.pick("Collection: Add to Collection")
        await wait()
        assert.deepEqual(made.host.alerts, ["The collection has 1 item"])
        assert.equal(made.host.visible, false)
    })

    it("offers to add what is not collected, and to remove what is", async () => {
        const made = launcher()
        await made.kernel.executeCommand("collection.add", { target: "/me/a.txt" })
        await made.kernel.executeCommand("collection.add", { target: "/x/b.pdf" })
        await made.open("found ")
        const offered = async (label) => { made.host.highlight(label); made.kernel.press("cmd+k"); await wait(); return made.host.labels().filter((each) => / (to|from) Collection/.test(each)) }
        assert.deepEqual(await offered("a.txt"), ["Remove from Collection"])
        await made.open("found ")
        assert.deepEqual(await offered("Git"), ["Add to Collection"])
        await made.open("collection ")
        await made.act("a.txt", "Remove from Collection")
        assert.deepEqual(made.host.labels(), ["b.pdf", "Clear Collection"])
    })

    it("leaves out a file that is gone, and is empty after Clear", async () => {
        const made = launcher()
        for (const target of ["/me/a.txt", "/x/b.pdf"]) await made.kernel.executeCommand("collection.add", { target })
        made.there.delete("/me/a.txt")
        await made.open("collection ")
        assert.deepEqual(made.host.labels(), ["b.pdf", "Clear Collection"])
        await made.host.pick("Clear Collection")
        await wait()
        await made.open("collection ")
        assert.ok(!made.host.labels().includes("b.pdf"))
        assert.equal(made.host.saved ? JSON.stringify(made.host.saved).includes("/x/b.pdf") : false, false)
    })
})
