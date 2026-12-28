"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { setup, tick, plugin } = require("./fakehost.js")

const COMMANDS = [
    ["media.playPause", "Media: Play/Pause", "PLAY"],
    ["media.nextTrack", "Media: Next Track", "NEXT"],
    ["media.previousTrack", "Media: Previous Track", "PREVIOUS"],
]

function launcher() {
    const pressed = []
    const services = { systemKeyStroke: (key) => { pressed.push(key) }, after: (seconds, fn) => fn() }
    return Object.assign(setup([plugin("workbench"), plugin("media")], { services }), { pressed })
}

describe("media", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    for (const [id, label, key] of COMMANDS) {
        it(`presses ${key} once for ${label}, by id and from the palette`, async () => {
            const { kernel, host, pressed } = launcher()
            await kernel.executeCommand(id)
            assert.deepEqual(pressed, [key])
            kernel.enter({ query: ">Media: " })
            await tick()
            await host.pick(label)
            assert.deepEqual(pressed, [key, key])
            assert.equal(host.visible, false)
            assert.deepEqual(host.alerts, [])
        })
    }
})

describe("the media service", () => {
    afterEach(() => { delete globalThis.hs })

    it("hands the key to Hammerspoon's system key stroke", () => {
        const strokes = []
        globalThis.hs = { eventtap: { systemKeyStroke: (...args) => { strokes.push(args) } } }
        require("../CommandLayer.spoon2/host/services/media.js")().systemKeyStroke("NEXT")
        assert.deepEqual(strokes, [["NEXT"]])
    })

    // An unknown name does nothing and raises no error, so a wrong one would go unseen.
    it("is given only key names Hammerspoon 2 documents", async (t) => {
        const types = path.join(__dirname, "../types/hammerspoon.d.ts")
        if (!fs.existsSync(types)) { t.skip("types/hammerspoon.d.ts is not downloaded: run npm run typecheck"); return }
        const comment = fs.readFileSync(types, "utf8").split("const systemKeys:")[0].split("/**").at(-1)
        const names = [...comment.matchAll(/`([A-Z_]+)`/g)].map((found) => found[1])
        const { kernel, pressed } = launcher()
        for (const command of kernel.getCommands().filter((each) => each.id.startsWith("media."))) await kernel.executeCommand(command.id)
        assert.equal(pressed.length, 3)
        assert.deepEqual(pressed.filter((key) => !names.includes(key)), [])
    })
})
