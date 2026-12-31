"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async (turns = 25) => { for (let turn = 0; turn < turns; turn++) await tick() }

// Speakers that keep what they are told, by address.
function world({ names = ["Kitchen", "Office"], settings = {}, silent = [], extra = [] } = {}) {
    const devices = new Map(names.map((name, index) => [`10.0.0.${index + 1}`, { name, vol: 30, mute: 0, status: "play", mode: 31, eq: "Flat", eqOn: false }]))
    const told = []
    const answer = (address, command) => {
        const device = devices.get(address)
        if (command === "getPlayerStatus") return JSON.stringify({ vol: String(device.vol), mute: String(device.mute), status: device.status, mode: String(device.mode), loop: "4" })
        if (command === "getMetaInfo") return JSON.stringify({ metaData: { title: "So What", artist: "unknow" } })
        if (command === "EQGetBand") return JSON.stringify({ EQStat: device.eqOn ? "On" : "Off", Name: device.eq, source_name: "wifi" })
        if (command === "getNewAudioOutputHardwareMode") return '{"hardware":"2","source":"0","audiocast":"0"}'
        if (command === "getShutdown") return "0"
        if (command === "getAudioInputCapbility") return address === "10.0.0.1" ? '{"audioInput":[{"mode":"wifi"},{"mode":"HDMI"}]}' : "unknown command"
        if (command === "EQGetList") return '["Flat", "R&B"]'
        if (command === "getPresetInfo") return '{"preset_num":1,"preset_list":[{"number":6,"name":"Radio Paradise","source":"RadioParadise"}]}'
        told.push([device.name, command])
        const [, volume] = /vol:(\d+)/.exec(command) ?? []
        if (volume) device.vol = Number(volume)
        const [, mute] = /mute:(\d)/.exec(command) ?? []
        if (mute) device.mute = Number(mute)
        return "OK"
    }
    let stopped = 0
    let searches = 0
    const made = setup([plugin("workbench"), plugin("wiim"), ...extra], {
        settings: JSON.stringify({ "wiim.enabled": true, ...settings }),
        services: {
            after: () => {},
            network: { find: () => { searches++; return { list: () => [...devices].map(([address, { name }]) => ({ name, address })), retry() {}, stop: () => { stopped++ } } } },
        },
    })
    made.host.answers = (command, args) => {
        const urls = args.filter((each) => each.startsWith("https://"))
        const address = new URL(urls[0]).hostname
        if (silent.includes(address)) return { code: 28 }
        return { stdout: urls.map((url) => `${answer(address, url.split("command=")[1])}\u001e`).join("") }
    }
    return Object.assign(made, { told, devices, stopped: () => stopped, searches: () => searches, rows: () => made.host.view.rows.map((row) => [row.label, row.description]) })
}

describe("wiim", () => {
    it("looks for speakers only when it is used, and stops with the launcher", async () => {
        const { kernel, problems, searches, stopped } = world()
        assert.deepEqual([problems, searches()], [[], 0])
        kernel.enter({ query: "wiim " })
        await wait()
        kernel.stop()
        assert.deepEqual([searches(), stopped()], [1, 1])
    })

    it("lists each speaker with what it plays, and says which does not answer", async () => {
        const made = world({ silent: ["10.0.0.2"] })
        made.kernel.enter({ query: "wiim " })
        await wait()
        assert.deepEqual(made.rows(), [["Kitchen", "So What · Spotify · Volume 30"], ["Office", "Does not answer"]])
    })

    it("steers the speaker that was picked, and only that one", async () => {
        const made = world()
        made.kernel.enter({ query: "wiim " })
        await wait()
        await made.host.pick("Office")
        await wait()
        await made.host.pick("Volume: Increase")
        await wait()
        await made.host.pick("Mute")
        await wait()
        assert.deepEqual(made.told, [["Office", "setPlayerCmd:vol:35"], ["Office", "setPlayerCmd:mute:1"]])
        assert.equal(made.rows()[0][1], "So What · Spotify · Muted")
    })

    it("offers the inputs a speaker has, and all of them when it does not tell", async () => {
        const made = world()
        const ask = async (entry) => { made.kernel.executeCommand("wiim.source", { entry }); await wait(); return made.host.labels().sort() }
        assert.deepEqual(await ask("Kitchen"), ["HDMI", "Wi-Fi"])
        await made.host.pick("HDMI")
        await wait()
        assert.deepEqual(await ask("Office"), ["Bluetooth", "HDMI", "Line In", "Optical", "USB Disk", "Wi-Fi"])
        assert.deepEqual(made.told, [["Kitchen", "setPlayerCmd:switchmode:HDMI"]])
    })

    it("asks which speaker, unless one is chosen or there is only one", async () => {
        const two = world()
        two.kernel.executeCommand("wiim.playPause")
        await wait()
        assert.deepEqual(two.host.labels(), ["Kitchen", "Office"])
        await two.host.pick("Office")
        await wait()
        const chosen = world({ settings: { "wiim.defaultSpeaker": "Kitchen" } })
        await chosen.kernel.executeCommand("wiim.volume.decrease")
        const only = world({ names: ["Attic"] })
        await only.kernel.executeCommand("wiim.mute")
        assert.deepEqual([two.told, chosen.told, only.told], [[["Office", "setPlayerCmd:onepause"]], [["Kitchen", "setPlayerCmd:vol:25"]], [["Attic", "setPlayerCmd:mute:1"]]])
    })

    it("adds up steps that come faster than the speaker answers", async () => {
        const made = world({ names: ["Attic"] })
        await made.kernel.executeCommand("wiim.volume.increase")
        await Promise.all([1, 2, 3].map(() => made.kernel.executeCommand("wiim.volume.increase")))
        assert.equal(made.devices.get("10.0.0.1").vol, 50)
    })

    it("sends the right command for a preset, the sound, repeat, output and the timer", async () => {
        const made = world({ names: ["Attic"] })
        for (const [id, value] of [["preset", 6], ["equaliser", "R&B"], ["equaliser", "Off"], ["repeat", 4], ["output", 1], ["sleepTimer", 30], ["sleepTimer", 0]]) await made.kernel.executeCommand(`wiim.${id}`, { value })
        assert.deepEqual(made.told.map(([, command]) => command), ["MCUKeyShortClick:6", "EQLoad:R%26B", "EQOff", "setPlayerCmd:loopmode:4", "setAudioOutputHardwareMode:1", "setShutdown:1800", "setShutdown:-1"])
    })

    it("turns the repeat off with the number that the speaker answers for off", async () => {
        const made = world({ names: ["Attic"] })
        made.kernel.executeCommand("wiim.repeat")
        await wait()
        await made.host.pick("Off")
        await wait()
        assert.deepEqual(made.told, [["Attic", "setPlayerCmd:loopmode:4"]])
    })

    it("asks before it restarts a speaker", async () => {
        const made = world({ names: ["Attic"] })
        made.kernel.executeCommand("wiim.restart")
        await wait()
        assert.deepEqual([made.host.labels(), made.told], [["Yes", "No"], []])
    })

    it("takes a speaker by address, which wins over a found one of the same name", async () => {
        const made = world({ settings: { "wiim.speakers": [{ name: "Office", address: "10.0.0.1" }] } })
        await made.kernel.executeCommand("wiim.next", { entry: "Office" })
        assert.deepEqual(made.told, [["Kitchen", "setPlayerCmd:next"]])
    })

    it("shows its live rows in the panel of another plugin, in their place", async () => {
        const panel = require("../CommandLayer.spoon2/lib/panel.js")
        const collector = (cl) => {
            const { commands, sources, pickers } = panel(cl, { name: "home", title: "Home", prefix: "home ", items: [
                panel.status({ label: "Lamp", get: () => "On" }), panel.from("wiim.panel"), panel.status({ label: "Door", get: () => "Shut" }),
            ] })
            return { name: "home", commands, sources, pickers }
        }
        const made = world({ extra: [collector] })
        made.kernel.enter({ query: "home " })
        await wait()
        assert.deepEqual(made.problems, [])
        assert.deepEqual(made.rows(), [["Lamp", "On"], ["Kitchen", "So What · Spotify · Volume 30"], ["Office", "So What · Spotify · Volume 30"], ["Door", "Shut"]])
        await made.kernel.executeCommand("wiim.volume.increase", { entry: "Kitchen" })
        await wait()
        assert.equal(made.rows()[1][1], "So What · Spotify · Volume 35")
    })

    it("tells the source in the word that its command takes", async () => {
        const seen = []
        const reader = (cl) => ({ name: "reader", commands: [{ id: "reader.read", title: "Read", run: async (values, ctx) => { seen.push(await cl.contextValue(ctx, "wiimSource")) } }] })
        const made = world({ settings: { "wiim.defaultSpeaker": "Kitchen" }, extra: [reader] })
        for (const mode of [31, 43, 40]) {
            made.devices.get("10.0.0.1").mode = mode
            made.host.time += 5000
            await made.kernel.executeCommand("reader.read")
        }
        assert.deepEqual(seen, ["wifi", "optical", "line-in"])
    })
})
