"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const PRESSING = [
    ["system.paste", { text: "word" }, "Copied, not pasted"],
    ["system.emojiAndSymbols", {}, "Emoji & Symbols did not open"],
    ["screenshots.captureScreen", {}, "Capture Entire Screen did not start"],
    ["screenshots.captureSelection", {}, "Capture Selected Portion did not start"],
    ["screenshots.copyScreen", {}, "Copy Entire Screen did not start"],
    ["screenshots.copySelection", {}, "Copy Selected Portion did not start"],
]

// A media key may get through Secure Input, so it is pressed all the same.
const PRESSED_ANYWAY = [
    ["media.playPause", {}, "Play/Pause may not have arrived"],
    ["media.nextTrack", {}, "Next Track may not have arrived"],
    ["media.previousTrack", {}, "Previous Track may not have arrived"],
]

// `held` is what the host answers: null while Secure Input is off.
function launcher(held, { settings } = {}) {
    const pressed = []
    const copied = []
    const timers = []
    const state = { held }
    const probe = () => ({
        name: "probe",
        commands: [
            { id: "probe.on", title: "On", when: "secureInput", run: () => {} },
            { id: "probe.app", title: "Bank", when: "secureInputApp == 'Bank'", run: () => {} },
            { id: "probe.off", title: "Off", when: "!secureInput", run: () => {} },
        ],
    })
    const made = setup([plugin("workbench"), plugin("system"), plugin("screenshots"), plugin("media"), plugin("secureinput"), probe], {
        settings,
        services: {
            secureInput: () => state.held,
            clipboard: { write: (text) => copied.push(text) },
            keyStroke: (modifiers, key) => pressed.push(key),
            systemKeyStroke: (key) => pressed.push(key),
            after: (seconds, fn) => timers.push([seconds, fn]),
        },
    })
    const elapse = () => { for (const [, fn] of timers.splice(0)) fn() }
    return Object.assign(made, { state, pressed, copied, timers, elapse })
}

describe("secureinput", () => {
    it("gives the context keys secureInput and secureInputApp to when clauses", async () => {
        const offered = async (held) => {
            const { host, kernel, problems } = launcher(held)
            assert.deepEqual(problems, [])
            kernel.enter({ query: ">" })
            await tick()
            return host.labels().filter((label) => ["On", "Bank", "Off"].includes(label)).sort()
        }
        assert.deepEqual(await offered(null), ["Off"])
        assert.deepEqual(await offered({ app: null }), ["On"])
        assert.deepEqual(await offered({ app: "Bank" }), ["Bank", "On"])
    })

    for (const [id, args, what, count] of [...PRESSING.map((each) => [...each, 0]), ...PRESSED_ANYWAY.map((each) => [...each, 1])]) {
        it(`${id} warns and presses ${count} keys while Secure Input is on, and presses without a warning while it is off`, async () => {
            const { host, kernel, state, pressed, elapse } = launcher({ app: "Bank" })
            await kernel.executeCommand(id, args)
            elapse()
            assert.deepEqual(host.alerts, [`${what}: Secure Input is on in Bank`])
            assert.equal(pressed.length, count)
            state.held = null
            await kernel.executeCommand(id, args)
            elapse()
            assert.equal(host.alerts.length, 1)
            assert.equal(pressed.length, count + 1)
        })

        it(`${id} presses as before when the plugin is switched off`, async () => {
            const { host, kernel, pressed, elapse } = launcher({ app: "Bank" }, { settings: '{ "secureinput.enabled": false }' })
            await kernel.executeCommand(id, args)
            elapse()
            assert.equal(pressed.length, 1)
            assert.deepEqual(host.alerts, [])
        })
    }

    it("names no app when macOS does not say which", async () => {
        const { host, kernel, elapse } = launcher({ app: null })
        await kernel.executeCommand("screenshots.captureScreen")
        await kernel.executeCommand("media.playPause")
        elapse()
        assert.deepEqual(host.alerts, [
            "Capture Entire Screen did not start: Secure Input is on", "Play/Pause may not have arrived: Secure Input is on",
        ])
    })

    it("still copies the text that is not pasted", async () => {
        const { kernel, copied, elapse } = launcher({ app: "Bank" })
        await kernel.executeCommand("system.paste", { text: "word" })
        elapse()
        assert.deepEqual(copied, ["word"])
    })

    // The field lets go of Secure Input while the launcher has the focus.
    for (const [label, count] of /** @type {[string, number][]} */ ([["Screenshot: Capture Entire Screen", 0], ["Media: Play/Pause", 1]])) {
        it(`asks once the launcher has closed and the focus is back: ${label}`, async () => {
            const { host, kernel, state, pressed, timers, elapse } = launcher(null)
            kernel.enter({ query: `>${label}` })
            await tick()
            await host.pick(label)
            assert.deepEqual(timers.map(([seconds]) => seconds), [0.1])
            state.held = { app: "Bank" }
            elapse()
            assert.equal(host.alerts.length, 1)
            assert.equal(pressed.length, count)
        })
    }
})

describe("the secureinput service", () => {
    afterEach(() => { delete globalThis.hs })

    function read({ on = true, pid = /** @type {number | null} */ (7), name = /** @type {string | null} */ ("Bank") } = {}) {
        globalThis.hs = /** @type {any} */ ({
            eventtap: { isSecureInputEnabled: () => on, secureInputPID: () => pid },
            application: { fromPID: (asked) => asked === 7 ? { name } : null },
        })
        return require("../CommandLayer.spoon2/host/services/secureinput.js")().secureInput()
    }

    it("gives null while Secure Input is off, also when a process is still named", () => {
        assert.equal(read({ on: false }), null)
    })

    it("names the app that holds it", () => {
        assert.deepEqual(read(), { app: "Bank" })
    })

    it("names none when macOS gives no process, or one that is no app", () => {
        assert.deepEqual(read({ pid: null }), { app: null })
        assert.deepEqual(read({ pid: 8 }), { app: null })
        assert.deepEqual(read({ name: null }), { app: null })
    })
})
