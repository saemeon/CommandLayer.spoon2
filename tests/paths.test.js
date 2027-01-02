"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")
const { nameOf, parentOf, shortPath, withoutSlash } = require("../CommandLayer.spoon2/lib/paths.js")

describe("a path", () => {
    it("has a name and a folder, also with slashes at its end", () => {
        assert.deepEqual(["/a/b.md", "/a/b/", "/a/b//", "/a", "/"].map(nameOf), ["b.md", "b", "b", "a", "/"])
        assert.deepEqual(["/a/b.md", "/a/b//", "/a", "/"].map(parentOf), ["/a", "/a", "/", "/"])
        assert.deepEqual(["/a/", "/a//", "/a", "/", "//"].map(withoutSlash), ["/a", "/a", "/a", "/", "/"])
    })

    it("is short with the home folder, which is no beginning of another name", () => {
        assert.deepEqual(["/me", "/me/a", "/mercury", "/"].map((path) => shortPath(path, "/me")), ["~", "~/a", "/mercury", "/"])
    })

    it("is never an empty label, and the home folder is ~ everywhere", async () => {
        const { kernel, host } = setup([plugin("workbench"), plugin("files"), plugin("collection")], { services: {
            home: "/me", expand: (path) => path.replace(/^~/, "/me"), fs: { exists: () => true, isDirectory: () => true, list: () => [] },
            applications: { running: () => [], frontmost: () => ({ id: "x", name: "X" }) },
        } })
        await kernel.executeCommand("collection.add", { target: { kind: "folder", path: "/", paths: ["/", "/me"] } })
        kernel.enter({ picker: "collection" })
        for (let i = 0; i < 20; i++) await tick()
        assert.deepEqual(host.view.rows.filter(({ id }) => id?.startsWith("/")).map(({ label, description }) => [label, description]), [["/", "/"], ["me", "~"]])
    })
})
