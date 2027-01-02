// The Spoon's own file, with a kernel and a host that only note what they get.

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup } = require("./fakehost.js")
const spoonsService = require("../CommandLayer.spoon2/host/services/spoons.js")

const FILES = ["init.js", "core/kernel.js", "host/index.js"].map((name) => require.resolve(`../CommandLayer.spoon2/${name}`))

// What the Spoon gives the kernel when it starts with this config. `given.loads` has the plugins of
// the other Spoons at each load, and `given.later` runs what waits for the end of `init.js`.
function started(config, spoons = {}) {
    const given = /** @type {any} */ ([])
    const timers = []
    given.loads = []
    given.alerts = []
    given.later = () => { for (const run of timers.splice(0)) run() }
    const [init, kernel, host] = FILES
    const stub = (file, exports) => { require.cache[file] = /** @type {any} */ ({ id: file, filename: file, loaded: true, exports }) }
    delete require.cache[init]
    stub(kernel, { create: (host, options) => (Object.assign(given, { host, options }), { use: (factory) => given.push(factory), start: ({ plugins, without, ...files }) => { given.loads.push(plugins); given.without = without; given.files = files; return given.loads.length === 1 ? config.mistakes ?? [] : [] }, isOpen: () => false, enter: () => {}, stop: () => {}, chords: () => config.chords ?? { global: [], open: [], taps: [], field: [] }, settingsSchema: () => ({}), fileSchemas: () => [], getPlugins: () => [], getProblems: () => [], ...config.kernel }) })
    stub(host, { create: () => ({ ...spoonsService(), fs: { list: () => [] }, userDir: () => "/user", userName: (name) => name, userFiles: () => "", readUserFile: () => null, writeUserFile: () => {}, ...config.host, alert: (text) => given.alerts.push(text), log: () => {} }) })
    const quiet = { enable: () => true, disable() {}, destroy() {}, start() {}, stop() {}, setCallback() {} }
    globalThis.hs = /** @type {any} */ ({ spoons, timer: { doAfter: (seconds, run) => { timers.push(run); return quiet } }, fs: { isDirectory: () => true, createPathWatcher: () => quiet }, hotkey: { create: (mods, key) => config.keys?.(mods, key) === null ? null : quiet } })
    given.spoon = Object.assign(require(init), config).start()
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

describe("the plugin of another Spoon", () => {
    const lamp = { name: "lamp", commands: [{ id: "lamp.on", title: "Lamp On", run() {} }] }

    it("takes what a loaded Spoon exports as commandLayer, with the Spoon as this", async () => {
        const said = []
        const Radio = {
            station: "Jazz",
            commandLayer(cl) { return { name: "radio", commands: [{ id: "radio.play", title: "Play", run: () => { said.push(this.station, typeof cl.exec) } }] } },
        }
        const { loads } = started({}, { Lamp: { commandLayer: lamp }, Plain: { bindings: {} }, Radio })
        const { kernel, problems } = setup(loads[0])
        assert.deepEqual(problems, [])
        assert.deepEqual(kernel.getCommands().map(({ id }) => id).filter((id) => /^(lamp|radio)/.test(id)), ["lamp.on", "radio.play"])
        await kernel.executeCommand("radio.play")
        assert.deepEqual(said, ["Jazz", "function"])
    })

    it("names the Spoon in a mistake, and loads the others", () => {
        const { loads } = started({}, { Broken: { commandLayer() { throw new Error("no lamp") } }, Lamp: { commandLayer: lamp }, Text: { commandLayer: "lamp" } })
        const { kernel, problems } = setup(loads[0])
        assert.deepEqual(problems.map((problem) => problem.message), [
            "a plugin did not load: the Spoon Broken: no lamp", "a plugin did not load: the Spoon Text: commandLayer must give a plugin with a name",
        ])
        assert.equal(kernel.getCommands().map(({ id }) => id).includes("lamp.on"), true)
    })

    it("takes a list, each a plugin of its own, and a mistake in one stays there", async () => {
        const said = []
        const Stack = {
            station: "Jazz",
            commandLayer: [
                lamp, function (cl) { return { name: "radio", commands: [{ id: "radio.play", title: "Play", run: () => { said.push(this.station, cl.setting("volume")) } }], configuration: { volume: { type: "number", default: 3, description: "How loud." } } } },
                () => { throw new Error("no fan") }, { title: "Fan" }, { ...lamp, name: "heater", commands: [] },
            ],
        }
        const { loads } = started({}, { Stack, Empty: { commandLayer: [] } })
        assert.equal(loads[0].length, 5)
        const { kernel, problems } = setup(loads[0], { settings: JSON.stringify({ "lamp.enabled": false }) })
        assert.deepEqual(problems.map((problem) => problem.message), [
            "a plugin did not load: the Spoon Stack: no fan", "a plugin did not load: the Spoon Stack: commandLayer[3] must give a plugin with a name",
        ])
        const ids = kernel.getCommands().map(({ id }) => id)
        assert.deepEqual([ids.includes("lamp.on"), ids.includes("radio.play")], [false, true])
        await kernel.executeCommand("radio.play")
        assert.deepEqual(said, ["Jazz", 3])
    })

    it("leaves a name to the person's own plugin, and says that a Spoon has it too", async () => {
        const ran = []
        const given = started({ plugins: { ...lamp, commands: [{ ...lamp.commands[0], run: () => { ran.push("mine") } }] } }, { Lamp: { commandLayer: lamp } })
        const { kernel, problems } = setup([...given, ...given.loads[0]])
        await kernel.executeCommand("lamp.on")
        assert.deepEqual(ran, ["mine"])
        assert.deepEqual(problems.map(({ source, message }) => [source, message]), [["plugin lamp", "the name is used twice"]])
    })

    it("loads again once when a Spoon came later: at the end of init.js, or before it opens", () => {
        const spoons = /** @type {any} */ ({})
        const { loads, later, spoon } = started({}, spoons)
        spoons.Lamp = { commandLayer: lamp }
        later()
        assert.deepEqual(loads.map((plugins) => plugins.length), [0, 1])
        spoon.enter()
        assert.equal(loads.length, 2)
        spoons.Radio = { commandLayer: { ...lamp, name: "radio" } }
        spoon.enter()
        assert.deepEqual(loads.map((plugins) => plugins.length), [0, 1, 2])
    })

    it("shows the mistakes of the start at the end of init.js, unless a Spoon that came later mends them", () => {
        const mistakes = [{ source: "settings.json", message: '"lamp.size" is not a setting' }]
        const plain = started({ mistakes })
        assert.deepEqual(plain.alerts, [])
        plain.later()
        assert.equal(plain.alerts.length, 1)
        const spoons = /** @type {any} */ ({})
        const mended = started({ mistakes }, spoons)
        spoons.Lamp = { size: 3 }
        mended.later()
        assert.deepEqual(mended.alerts, [])
    })

    it("does nothing at the end of init.js when it was stopped", () => {
        const spoons = /** @type {any} */ ({})
        const { loads, later, spoon } = started({}, spoons)
        spoon.stop()
        spoons.Lamp = { commandLayer: lamp }
        later()
        assert.equal(loads.length, 1)
    })
})

describe("a reload without the person's own plugins", () => {
    it("leaves out those of the folder, of init.js and of other Spoons, until the next plain reload", () => {
        const Lamp = { commandLayer: { name: "lamp" } }
        const given = started({ mistakes: [], plugins: [{ name: "mine" }] }, { Lamp })
        const [mine] = given
        assert.deepEqual([given.without, given.loads[0].length], [[], 1])
        given.host.restart(true)
        assert.deepEqual([given.without, given.loads[1]], [[mine], []])
        assert.deepEqual(given.alerts, ["Command Layer: your own extensions are off. Reload brings them back"])
        given.host.restart()
        assert.deepEqual(given.without, [mine], "a change in the settings window leaves it so")
        given.host.restart(false)
        assert.deepEqual([given.without, given.loads[3].length], [[], 1])
    })

    it("keeps the shipped ones in the kernel", () => {
        const say = (name) => () => ({ name, commands: [{ id: `${name}.say`, title: "Say", run() {} }] })
        const mine = say("mine")
        const { kernel } = setup([say("lamp"), mine])
        const ids = () => kernel.getCommands().map(({ id }) => id).filter((id) => id.endsWith(".say"))
        kernel.start({ without: [mine] })
        assert.deepEqual(ids(), ["lamp.say"])
        kernel.start({})
        assert.deepEqual(ids(), ["lamp.say", "mine.say"])
    })
})

describe("the keys", () => {
    it("have the names of hs.hotkey, and one that the keyboard does not have is shown", () => {
        const bound = []
        const keys = (mods, key) => { bound.push([...mods, key].join("+")); return key === "?" ? null : undefined }
        const { alerts } = started({ keys, chords: { global: ["ctrl+enter"], open: ["cmd+backspace", "cmd+?"], field: [], taps: [] } })
        assert.deepEqual(bound, ["ctrl+return", "cmd+delete", "cmd+?", "escape"])
        assert.deepEqual(alerts, ["Command Layer: the key cmd+? could not be bound"])
    })
})

describe("plugins given to one start", () => {
    it("come after the others and are gone at the next start without them", () => {
        const say = (title) => () => ({ name: "lamp", commands: [{ id: "lamp.on", title, run() {} }] })
        const { kernel } = setup([say("Mine")])
        const titles = () => kernel.getCommands().filter(({ id }) => id === "lamp.on" || id === "radio.play").map(({ title }) => title)
        const radio = () => ({ name: "radio", commands: [{ id: "radio.play", title: "Play", run() {} }] })
        assert.deepEqual(kernel.start({ plugins: [say("A Spoon's"), radio] }).map(({ message }) => message), ["the name is used twice"])
        assert.deepEqual(titles(), ["Mine", "Play"])
        assert.deepEqual(kernel.start({}), [])
        assert.deepEqual(titles(), ["Mine"])
    })
})

describe("status.json", () => {
    it("says after each load when it was, what is wrong, which files count and which plugins are on", () => {
        const { kernel } = setup([() => ({ name: "lamp", version: "1.2.0" }), () => ({ name: "radio", version: "0.3.0" })], { settings: '{ "radio.enabled": false, "lamp.color": 1 }' })
        const written = []
        const given = started({ kernel: { getPlugins: () => kernel.getPlugins().filter(({ version }) => version), getProblems: kernel.getProblems }, host: { version: "9.9.9", userName: (name) => name === "settings.json" ? "profiles/Work/settings.json" : name, writeUserFile: (name, text) => { if (name === "status.json") written.push(JSON.parse(text)) } } })
        assert.deepEqual(written, [], "a plugin can still find a mistake")
        given.later()
        const [{ loadedAt, ...rest }] = written
        assert.ok(Math.abs(Date.parse(loadedAt) - Date.now()) < 5000)
        assert.deepEqual(rest, {
            version: "9.9.9", problems: [{ source: "settings.json", message: '"lamp.color" is not a setting' }],
            files: ["profiles/Work/settings.json", "keybindings.json", "tasks.json"],
            plugins: { on: { lamp: "1.2.0" }, off: { radio: "0.3.0" } },
        })
        given.spoon.stop()
        given.later()
        assert.equal(written.length, 1, "not once it is stopped")
    })
})

describe("the files of a profile", () => {
    function withProfile(parts) {
        const written = []
        const userName = (name) => parts.includes(name) ? `profiles/Work/${name}` : name
        const given = started({ host: { userName, readUserFile: (name, profile) => `${profile ?? "active"} ${name}`, writeUserFile: (name) => { written.push(name) } } })
        return { files: given.files, written }
    }

    it("give the kernel the settings of Default beside its own, and have their schema beside them", () => {
        assert.deepEqual(withProfile(["settings.json"]), {
            files: { state: undefined, settings: "active settings.json", defaultSettings: " settings.json", keybindings: "active keybindings.json" }, written: ["settings.schema.json", "profiles/Work/settings.schema.json"],
        })
        assert.deepEqual(withProfile([]), { files: { state: undefined, settings: "active settings.json", defaultSettings: undefined, keybindings: "active keybindings.json" }, written: ["settings.schema.json"] })
    })

    it("give the kernel another history with another profile, and keep nothing in the wrong one", () => {
        const saved = []
        let history = "state.json"
        const files = { "state.json": '{"inputs":["a"]}', "profiles/Work/state.json": '{"inputs":["b"]}' }
        const own = { userName: (name) => name === "state.json" ? history : name, readUserFile: (name) => name === "state.json" ? files[history] ?? null : null, saveState: (state) => { saved.push(state) } }
        const given = started({ host: own })
        assert.deepEqual([given.options.state, given.files.state], [{ inputs: ["a"] }, undefined])
        history = "profiles/Work/state.json"
        given.host.saveState({ inputs: ["lost"] })
        assert.deepEqual(saved, [])
        given.host.restart()
        assert.deepEqual(given.files.state, { inputs: ["b"] })
        given.host.saveState({ inputs: ["b", "c"] })
        assert.deepEqual(saved, [{ inputs: ["b", "c"] }])
        given.host.restart()
        assert.equal(given.files.state, undefined)
        history = "profiles/New/state.json"
        given.host.restart()
        assert.deepEqual(given.files.state, {})
    })
})
