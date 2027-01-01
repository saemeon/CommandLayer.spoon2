"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, plugin } = require("./fakehost.js")

describe("sending several items", () => {
    const file = (path, more) => ({ kind: "file", path, ...more })
    const link = (url) => ({ kind: "url", url })

    async function sent(item) {
        const sends = []
        const { kernel } = setup([plugin("share")], { services: { sharing: { send: async (service, content) => { sends.push([service, content]) } } } })
        await kernel.executeCommand("share.airdrop", { item })
        return sends
    }

    it("sends all files at once, with those of a selection in Finder", async () => {
        assert.deepEqual(await sent([file("/a"), file("/b", { paths: ["/b", "/c"] })]), [["airdrop", { paths: ["/a", "/b", "/c"] }]])
    })

    it("sends links as a text with one on each line, and one as a link", async () => {
        assert.deepEqual(await sent([link("https://a.example/"), link("https://b.example/")]), [["airdrop", { text: "https://a.example/\nhttps://b.example/" }]])
        assert.deepEqual(await sent(link("https://a.example/")), [["airdrop", { url: "https://a.example/" }]])
    })

    it("sends a text as it is", async () => {
        assert.deepEqual(await sent("two words"), [["airdrop", { text: "two words" }]])
    })
})
