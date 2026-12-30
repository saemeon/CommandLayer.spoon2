"use strict"

const assert = require("node:assert/strict")
const { describe, it } = require("node:test")
const { setup, tick } = require("./fakehost.js")

describe("commands that overlap", () => {
    it("each give their own answer, whichever ends first", async () => {
        const done = {}
        const wait = (name) => () => new Promise((resolve) => { done[name] = resolve })
        const { kernel, problems } = setup([() => ({ name: "two", commands: [
            { id: "two.slow", title: "Slow", run: wait("slow") },
            { id: "two.quick", title: "Quick", run: wait("quick") },
        ] })])
        assert.deepEqual(problems, [])
        const answers = Promise.all([kernel.executeCommand("two.slow"), kernel.executeCommand("two.quick")])
        await tick()
        done.slow("slow")
        done.quick("quick")
        assert.deepEqual(await answers, ["slow", "quick"])
    })
})
