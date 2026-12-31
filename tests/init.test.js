// The Spoon's own file, with a kernel and a host that only note what they get.

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup } = require("./fakehost.js")

const FILES = ["init.js", "core/kernel.js", "host/index.js"].map((name) => require.resolve(`../CommandLayer.spoon2/${name}`))

// What the Spoon gives the kernel when it starts with this config.
function started(config) {
    const given = []
    const [init, kernel, host] = FILES
    const stub = (file, exports) => { require.cache[file] = /** @type {any} */ ({ id: file, filename: file, loaded: true, exports }) }
    delete require.cache[init]
    stub(kernel, { create: () => ({ use: (factory) => given.push(factory), start: () => [], chords: () => ({ global: [], open: [] }), settingsSchema: () => ({}) }) })
    stub(host, { create: () => ({ fs: { list: () => [] }, userDir: () => "/user", userFiles: () => "", readUserFile: () => null, writeUserFile: () => {}, alert: () => {}, log: () => {} }) })
    const quiet = { enable: () => true, disable() {}, destroy() {}, start() {}, stop() {}, setCallback() {} }
    globalThis.hs = /** @type {any} */ ({ fs: { isDirectory: () => true, createPathWatcher: () => quiet }, hotkey: { create: () => quiet } })
    Object.assign(require(init), config).start()
    return given
}

afterEach(() => {
    for (const file of FILES) delete require.cache[file]
    delete globalThis.hs
})

describe("plugins in init.js", () => {
    const wave = { id: "mine.wave", title: "Wave" }

    it("takes a plugin as an object, and as a function that gets cl", async () => {
        const ran = []
        const given = started({ plugins: [
            { name: "mine", commands: [{ ...wave, run: () => { ran.push("object") } }] },
            (cl) => ({ name: "other", commands: [{ id: "other.wave", title: "Wave", run: () => cl.alert("function") }] }),
        ] })
        const { kernel, host, problems } = setup(given)
        assert.deepEqual(problems, [])
        await kernel.executeCommand("mine.wave")
        await kernel.executeCommand("other.wave")
        assert.deepEqual(ran, ["object"])
        assert.deepEqual(host.alerts, ["function"])
    })

    it("takes one plugin without a list, and none", () => {
        assert.equal(started({ plugins: { name: "mine", commands: [{ ...wave, run() {} }] } }).length, 1)
        assert.equal(started({}).length, 0)
    })

    it("shows a mistake as a problem", () => {
        const { problems } = setup(started({ plugins: ["mine.js", null] }))
        assert.deepEqual(problems.map((problem) => problem.message), ["a plugin has no name", "a plugin has no name"])
    })
})
