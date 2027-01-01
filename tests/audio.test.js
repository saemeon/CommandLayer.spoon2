"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const OUTPUTS = [
    { uid: "usb-1", name: "Speakers" }, { uid: "built-in", name: "MacBook Pro Speakers" }, { uid: "usb-2", name: "Speakers" },
]
const INPUTS = [{ uid: "mic-usb", name: "Studio Mic" }, { uid: "mic-built-in", name: "MacBook Pro Microphone" }]

// As `hs.audiodevice` does it, a device without a mute reads as not muted whatever is set.
function launcher({ outputs = OUTPUTS, inputs = INPUTS, works = true, muted = [], noMute = [], stuck = false } = {}) {
    const state = { volume: 0.5, output: "built-in", input: "mic-usb", muted: new Set(muted) }
    const list = (devices, current) => devices.map((device) => ({ ...device, current: device.uid === current }))
    const audio = {
        outputs: () => list(outputs, state.output),
        inputs: () => list(inputs, state.input),
        setOutput(uid) { if (works) state.output = uid; return works },
        setInput(uid) { if (works) state.input = uid; return works },
        setVolume(share) { if (works) state.volume = share; return works },
        inputMuted: (uid) => state.muted.has(uid),
        setInputMuted(uid, value) {
            if (noMute.includes(uid) || stuck) return
            if (value) state.muted.add(uid)
            else state.muted.delete(uid)
        },
    }
    return Object.assign(setup([plugin("workbench"), plugin("audio")], { services: { audio } }), { state })
}

async function ask({ kernel, host }, title) {
    kernel.enter({ query: `>${title}` })
    await tick()
    await host.pick(`Audio: ${title}`)
}

const shown = (host) => host.view.rows.map((row) => [row.label, row.description])

async function toggle(options, args) {
    const made = launcher(options)
    await made.kernel.executeCommand("audio.toggleMicrophoneMute", args)
    return { alerts: made.host.alerts, muted: [...made.state.muted].sort() }
}

describe("audio", () => {
    it("says beside the command whether a microphone is muted", async () => {
        const { kernel, host } = launcher()
        const beside = async () => { kernel.hide(); kernel.enter({ query: ">Mute" }); await tick(); return host.view.rows[0].description }
        assert.equal(await beside(), "Off")
        await kernel.executeCommand("audio.toggleMicrophoneMute")
        assert.equal(await beside(), "On")
    })

    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("asks from the output devices by name, marks the current one, and sets the picked one", async () => {
        const made = launcher()
        await ask(made, "Set Output Device…")
        assert.deepEqual(shown(made.host), [["MacBook Pro Speakers", "Current"], ["Speakers", undefined], ["Speakers", undefined]])
        await made.host.pick(2)
        assert.equal(made.state.output, "usb-2")
        assert.equal(made.state.input, "mic-usb")
        assert.deepEqual(made.host.alerts, [])
    })

    it("asks from the input devices, marks the current one, and sets the picked one", async () => {
        const made = launcher()
        await ask(made, "Set Input Device…")
        assert.deepEqual(shown(made.host), [["MacBook Pro Microphone", undefined], ["Studio Mic", "Current"]])
        await made.host.pick("MacBook Pro Microphone")
        assert.equal(made.state.input, "mic-built-in")
        assert.equal(made.state.output, "built-in")
        assert.deepEqual(made.host.alerts, [])
    })

    it("asks when it runs by id, and takes a UID that is given", async () => {
        const made = launcher()
        made.kernel.executeCommand("audio.setOutputDevice")
        await tick()
        assert.equal(made.host.visible, true)
        assert.equal(made.host.labels().length, 3)
        await made.host.escape()
        await made.kernel.executeCommand("audio.setOutputDevice", { device: "usb-1" })
        assert.equal(made.state.output, "usb-1")
    })

    it("asks for the volume as a number, and refuses what is none", async () => {
        const made = launcher()
        await ask(made, "Set Volume to…")
        assert.equal(made.host.view.placeholder, "Volume from 0 to 100")
        await made.host.type("101")
        await made.host.pick("101")
        assert.deepEqual([made.host.view.rows[0].description, made.state.volume], ["A whole number from 0 to 100", 0.5])
        await made.host.type("30 %")
        await made.host.pick("30 %")
        assert.equal(made.state.volume, 0.3)
        assert.deepEqual(made.host.alerts, ["A whole number from 0 to 100"])
    })

    it("takes a volume from a key, and says when it is wrong or cannot be set", async () => {
        const { kernel, host, state } = launcher()
        await kernel.executeCommand("audio.setVolume", { percent: 0 })
        assert.equal(state.volume, 0)
        await kernel.executeCommand("audio.setVolume", { percent: "loud" })
        assert.deepEqual([state.volume, host.alerts], [0, ["Volume: a whole number from 0 to 100"]])
        const fixed = launcher({ works: false })
        await fixed.kernel.executeCommand("audio.setVolume", { percent: 20 })
        assert.deepEqual(fixed.host.alerts, ["macOS cannot change the volume of MacBook Pro Speakers"])
    })

    it("reads a percentage", () => {
        const read = ["0", "100", " 30% ", "101", "-5", "3.5", "", undefined].map(plugin("audio").parsePercent)
        assert.deepEqual(read, [0, 100, 30, null, null, null, null, null])
    })

    it("sets the volume of the current device, which plays again when it was muted", () => {
        const before = globalThis.hs
        const device = { volume: 0.5, muted: true }
        let current = /** @type {any} */ (device)
        globalThis.hs = /** @type {any} */ ({ audiodevice: { defaultOutputDevice: () => current } })
        try {
            const { audio } = require("../CommandLayer.spoon2/host/services/audio.js")()
            assert.deepEqual([audio.setVolume(0), device], [true, { volume: 0, muted: true }])
            assert.deepEqual([audio.setVolume(0.3), device], [true, { volume: 0.3, muted: false }])
            current = { volume: null, muted: false }
            assert.deepEqual([audio.setVolume(0.3), current.volume], [false, null])
            current = null
            assert.equal(audio.setVolume(0.3), false)
        } finally {
            globalThis.hs = before
        }
    })

    it("says when there are no devices", async () => {
        for (const kind of ["Output", "Input"]) {
            const made = launcher({ outputs: [], inputs: [] })
            await ask(made, `Set ${kind} Device…`)
            assert.deepEqual(made.host.labels(), [`No ${kind.toLowerCase()} devices`])
        }
    })

    it("says when a device cannot be set or is gone", async () => {
        const { kernel, host } = launcher({ works: false })
        await kernel.executeCommand("audio.setOutputDevice", { device: "usb-1" })
        await kernel.executeCommand("audio.setInputDevice", { device: "mic-built-in" })
        await kernel.executeCommand("audio.setOutputDevice", { device: "gone" })
        await kernel.executeCommand("audio.setInputDevice", { device: "gone" })
        assert.deepEqual(host.alerts, [
            "Could not switch to Speakers", "Could not switch to MacBook Pro Microphone", "No such output device", "No such input device",
        ])
    })

    it("mutes every microphone, then turns every one on, and says which", async () => {
        const { kernel, host, state } = launcher()
        await kernel.executeCommand("audio.toggleMicrophoneMute")
        assert.deepEqual([...state.muted].sort(), ["mic-built-in", "mic-usb"])
        await kernel.executeCommand("audio.toggleMicrophoneMute")
        assert.deepEqual([...state.muted], [])
        assert.deepEqual(host.alerts, ["Microphones muted", "Microphones on"])
    })

    it("mutes the rest while one microphone is still on", async () => {
        assert.deepEqual(await toggle({ muted: ["mic-usb"] }), { alerts: ["Microphones muted"], muted: ["mic-built-in", "mic-usb"] })
    })

    it("turns the microphones on again beside one that has no mute", async () => {
        assert.deepEqual(await toggle({ muted: ["mic-usb"], noMute: ["mic-built-in"] }), { alerts: ["Microphones on"], muted: [] })
    })

    it("says when no microphone can be muted, or unmuted", async () => {
        assert.deepEqual((await toggle({ noMute: ["mic-usb", "mic-built-in"] })).alerts, ["No microphone can be muted"])
        assert.deepEqual((await toggle({ inputs: [] })).alerts, ["No microphone can be muted"])
        assert.deepEqual((await toggle({ muted: ["mic-usb"], stuck: true })).alerts, ["Could not unmute the microphones"])
    })

    it("goes the way `muted` says", async () => {
        const both = ["mic-built-in", "mic-usb"]
        assert.deepEqual(await toggle({ muted: both }, { muted: true }), { alerts: ["Microphones muted"], muted: both })
        assert.deepEqual(await toggle({ muted: ["mic-usb"] }, { muted: false }), { alerts: ["Microphones on"], muted: [] })
        assert.deepEqual(await toggle({}, { muted: false }), { alerts: ["Microphones on"], muted: [] })
    })
})
