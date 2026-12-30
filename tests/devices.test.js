"use strict"

// The displays, the keyboard layouts, the effects, a key that is let go and AirDrop.

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async (turns = 25) => { for (let turn = 0; turn < turns; turn++) await tick() }

describe("displays", () => {
    const { best } = plugin("displays")
    const mode = (width, height, scale, frequency) => ({ width, height, scale, frequency })
    const MODES = [mode(1280, 720, 1, 60), mode(1280, 720, 2, 30), mode(1280, 720, 2, 60), mode(1920, 1080, 2, 60), mode(800, 600, 1, 75)]

    function world({ better = true, refuse = false } = {}) {
        const state = [
            { id: "in", name: "Built-in", main: true, mode: mode(1280, 720, 2, 60), brightness: 0.5 },
            { id: "ex", name: "Desk", main: false, mode: mode(1920, 1080, 2, 60), brightness: null },
        ]
        const done = []
        const timers = []
        const change = (what, field) => (id, value) => { done.push([what, id, value]); if (refuse) return false; state.find((each) => each.id === id)[field] = value; return true }
        const made = setup([plugin("workbench"), plugin("displays")], { services: {
            after: (seconds, fn) => { timers.push([seconds, fn]) }, hasProgram: () => better,
            displays: { list: () => state.map((each) => ({ ...each })), modes: () => MODES, setMode: change("mode", "mode"), setBrightness: change("brightness", "brightness"), setMain: change("main", "main") },
        } })
        made.host.answers = (command, args) => args[0] === "get" ? { stdout: "0.4\n" } : {}
        return Object.assign(made, { done, elapse: () => { for (const [seconds, fn] of timers.splice(0)) if (seconds === 15) fn() }, rows: () => made.host.view.rows.map((row) => [row.label, row.description]) })
    }
    const change = async (made, size) => {
        made.kernel.executeCommand("displays.resolution", { entry: "in" })
        await wait()
        await made.host.pick(size)
        await wait()
    }

    it("offers each size once, sharp before fast, the largest first", () => {
        assert.deepEqual(best(MODES), [MODES[3], MODES[2], MODES[4]])
    })

    it("lists the displays, and brightness from BetterDisplay for one that macOS cannot change", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        made.kernel.enter({ query: "displays " })
        await wait()
        assert.deepEqual(made.rows(), [["Built-in", "1280 × 720 · Retina · 60 Hz · Main display"], ["Desk", "1920 × 1080 · Retina · 60 Hz"]])
        await made.host.pick("Desk")
        await wait()
        assert.deepEqual(made.rows(), [["Resolution", "1920 × 1080"], ["Brightness: Increase", "40 %"], ["Brightness: Decrease", "40 %"], ["Make Main Display", ""]])
        await made.host.pick("Brightness: Increase")
        await wait()
        assert.deepEqual(made.host.execs.at(-1).args, ["set", "-UUID=ex", "-brightness=0.5"])
        assert.deepEqual(made.done, [])
    })

    it("says what is missing when nothing can change the brightness", async () => {
        const made = world({ better: false })
        await made.kernel.executeCommand("displays.brightness.increase", { entry: "ex" })
        assert.match(made.host.alerts.at(-1), /cannot change the brightness of Desk/)
        await made.kernel.executeCommand("displays.brightness.increase", { entry: "in" })
        assert.deepEqual(made.done, [["brightness", "in", 0.6]])
    })

    it("goes back to the size before, unless it is kept", async () => {
        const [before, after] = [MODES[2], MODES[3]]
        const kept = world()
        await change(kept, "1920 × 1080")
        await kept.host.pick("Keep")
        await wait()
        kept.elapse()
        assert.deepEqual(kept.done, [["mode", "in", after]])

        const blind = world()
        await change(blind, "1920 × 1080")
        blind.elapse()
        await wait()
        assert.deepEqual([blind.done, blind.host.visible], [[["mode", "in", after], ["mode", "in", before]], false])

        const left = world()
        await change(left, "1920 × 1080")
        await left.host.escape()
        await wait()
        left.elapse()
        assert.deepEqual(left.done.at(-1), ["mode", "in", before])

        const back = world()
        await change(back, "1920 × 1080")
        await back.host.pick("Go Back")
        await wait()
        back.elapse()
        assert.deepEqual(back.done, [["mode", "in", after], ["mode", "in", before]])
    })

    it("says when macOS refuses", async () => {
        const made = world({ refuse: true })
        await made.kernel.executeCommand("displays.makeMain", { entry: "ex" })
        assert.equal(made.host.alerts.at(-1), "Desk: could not make it the main display")
    })
})

describe("keyboard layouts", () => {
    function world(names) {
        let current = names[0]
        const made = setup([plugin("workbench"), plugin("layouts")], { services: { layouts: {
            list: () => names.map((name) => ({ name, method: name === "Kana", current: name === current })),
            select: ({ name }) => { current = name; return true },
        } } })
        return Object.assign(made, { current: () => current })
    }

    it("switches to the one picked, and to the next with the first after the last", async () => {
        const made = world(["U.S.", "Swiss German", "Kana"])
        made.kernel.executeCommand("layouts.select")
        await wait()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description ?? ""]), [["U.S.", "Current"], ["Swiss German", ""], ["Kana", ""]])
        await made.host.pick("Kana")
        await wait()
        assert.equal(made.current(), "Kana")
        await made.kernel.executeCommand("layouts.next")
        assert.equal(made.current(), "U.S.")
    })

    it("says so when there is only one", async () => {
        const made = world(["U.S."])
        await made.kernel.executeCommand("layouts.next")
        assert.match(made.host.alerts.at(-1), /only one keyboard layout/)
    })
})

describe("effects", () => {
    const { EFFECTS } = require("../CommandLayer.spoon2/host/services/effects.js")
    const SIZE = { w: 1000, h: 500 }
    const half = () => 0.5

    it("lets confetti start in the lower corners, fly up and end below the screen", () => {
        const { elements, changes: [up, down] } = EFFECTS.confetti(SIZE, half)
        assert.deepEqual([...new Set(elements.map(({ frame }) => `${frame.x},${frame.y}`))], ["0,500", "1000,500"])
        assert.ok(elements.every((_, index) => up.set(index).frame.y < 500 && down.set(index).frame.y > 500))
    })

    it("lets snow, rain and emoji fall from above the screen to below it", () => {
        const top = ({ frame, coordinates }) => frame ? frame.y : coordinates[0].y
        const bottom = ({ frame, coordinates }) => frame ? frame.y + frame.h : coordinates[1].y
        for (const name of ["snow", "rain", "emoji"]) for (const random of [() => 0, half, () => 0.999]) {
            const { elements, changes: [fall] } = EFFECTS[name](SIZE, random, "🎉")
            assert.ok(elements.length && elements.every((element) => bottom(element) < 0), `${name} starts in sight`)
            assert.ok(elements.every((_, index) => top(fall.set(index)) > SIZE.h), `${name} ends in sight`)
        }
    })

    it("takes the signs of a text whole, and none from an empty one", () => {
        const signs = EFFECTS.emoji(SIZE, half, "👩‍🚀 ❤️").elements.map(({ text }) => text)
        assert.deepEqual([...new Set(signs)], ["👩‍🚀", "❤️"])
        assert.deepEqual(EFFECTS.emoji(SIZE, half, " ").elements, [])
    })

    it("ends thunder and fireworks with nothing left to see", () => {
        const alphas = ({ fillColor, strokeColor, fillGradientColors }) => (fillGradientColors ?? [fillColor ?? strokeColor]).map(({ alpha }) => alpha)
        const above = ({ coordinates }) => coordinates?.every(({ y }) => y < 0)
        for (const name of ["thunder", "fireworks"]) for (const random of [() => 0, half, () => 0.999]) {
            const { elements, changes } = EFFECTS[name](SIZE, random)
            const last = elements.map((element) => ({ ...element }))
            for (const { set } of changes) last.forEach((element, index) => Object.assign(element, set(index)))
            assert.deepEqual(last.filter((element) => !above(element) && alphas(element).some((alpha) => alpha > 0)), [], name)
        }
    })

    it("lights the whole screen at most once a second, as fast flashing can harm", () => {
        for (const name of ["thunder", "fireworks"]) {
            const { elements, changes } = EFFECTS[name](SIZE, half)
            const lights = elements.flatMap((element, index) => element.type === "rectangle" && element.fillColor.hex === "#cfdcff" ? [index] : [])
            const times = changes.filter(({ set }) => lights.some((index) => set(index)?.fillColor.alpha > 0)).map(({ at }) => at)
            assert.equal(times.length, name === "thunder" ? 3 : 0)
            assert.ok(times.every((at, index) => !index || at - times[index - 1] > 1))
        }
    })

    it("plays the effect of a command, and asks for the emoji", async () => {
        const played = []
        const made = setup([plugin("workbench"), plugin("effects")], { services: { effects: { play: (...what) => { played.push(what) } } } })
        for (const { id } of made.kernel.getCommands().filter((command) => command.id.startsWith("effects.") && !command.args)) await made.kernel.executeCommand(id)
        await made.kernel.executeCommand("effects.emoji", { text: "🍕" })
        assert.deepEqual(played.map(([name]) => name).sort(), Object.keys(EFFECTS).sort())
        assert.deepEqual(played.at(-1), ["emoji", "🍕"])
    })
})

describe("a key that is let go", () => {
    it("tells the command it ran, once, and no other", async () => {
        const heard = []
        const keys = () => ({
            name: "keys", commands: ["a", "b"].map((id) => ({ id: `keys.${id}`, title: id, run: () => { heard.push(`${id} down`) }, released: () => { heard.push(`${id} up`) } })),
            keybindings: [{ key: "ctrl+alt+a", global: true, command: "keys.a" }, { key: "ctrl+alt+b", global: true, command: "keys.b" }],
        })
        const { kernel, problems } = setup([keys])
        assert.deepEqual(problems, [])
        kernel.press("ctrl+alt+a")
        await wait()
        kernel.release("alt+ctrl+a")
        kernel.release("ctrl+alt+a")
        kernel.release("ctrl+alt+b")
        assert.deepEqual(heard, ["a down", "a up"])
    })
})

describe("share", () => {
    const TEXT = { kind: "text", text: "hello" }
    const PAGE = { kind: "tab", id: "t", label: "Page", url: "https://example.com/a" }
    const FILES = { kind: "file", id: "f", label: "a.md", path: "/a.md", paths: ["/a.md", "/b.md"] }

    async function send({ command = "share.airdrop", item, context = {}, fail, settings = {}, pick } = {}) {
        const [sent, services, extras] = [[], [], []]
        const others = () => ({ name: "others", context: Object.fromEntries(["finderSelection", "selectedText", "activeTab"].map((key) => [key, async () => context[key]])) })
        const made = setup([plugin("workbench"), others, plugin("share")], { services: { sharing: { send: async (service, what, more) => { sent.push(what); services.push(service); extras.push(more); if (fail) throw new Error(fail) } } }, settings: JSON.stringify(settings) })
        assert.deepEqual(made.problems, [])
        if (pick) {
            made.kernel.enter()
            await wait()
            await made.host.type(pick)
            await made.host.pick(pick)
        } else await made.kernel.executeCommand(command, item ? { item } : {})
        await wait()
        return { sent, services, extras, alerts: made.host.alerts }
    }

    it("sends every selected file, a page's address, or a text", async () => {
        assert.deepEqual((await send({ item: FILES })).sent, [{ paths: ["/a.md", "/b.md"] }])
        assert.deepEqual((await send({ item: PAGE })).sent, [{ url: "https://example.com/a" }])
        assert.deepEqual((await send({ item: TEXT })).sent, [{ text: "hello" }])
        // Selected text that looks like a path is a text, never the file.
        assert.deepEqual((await send({ item: { kind: "text", text: "/etc/hosts" } })).sent, [{ text: "/etc/hosts" }])
        assert.deepEqual((await send({ item: { kind: "text", text: "see https://example.com" } })).sent, [{ text: "see https://example.com" }])
    })

    it("takes the selection first, then the page in front", async () => {
        assert.deepEqual((await send({ context: { selectedText: TEXT, activeTab: PAGE } })).sent, [{ text: "hello" }])
        assert.deepEqual((await send({ context: { activeTab: PAGE } })).sent, [{ url: "https://example.com/a" }])
        const nothing = await send()
        assert.deepEqual([nothing.sent, nothing.alerts], [[], ["Nothing is selected and no page is in front"]])
    })

    it("attaches the files selected in Finder to an email", async () => {
        const mail = await send({ command: "share.email", context: { finderSelection: FILES } })
        assert.deepEqual([mail.services, mail.sent], [["mail"], [{ paths: ["/a.md", "/b.md"] }]])
        assert.deepEqual((await send({ context: { finderSelection: FILES } })).services, ["airdrop"])
    })

    it("opens an email that was named in the settings, with its addresses and subject", async () => {
        const settings = { "share.mails": [{ title: "Send Mail to Work", to: "a@example.com, b@example.com", subject: "For work" }] }
        const mail = await send({ settings, context: { finderSelection: FILES }, pick: "Send Mail to Work" })
        assert.deepEqual([mail.services, mail.sent, mail.extras], [["mail"], [{ paths: ["/a.md", "/b.md"] }], [{ recipients: ["a@example.com", "b@example.com"], subject: "For work" }]])
    })

    it("says why it was not sent", async () => {
        assert.deepEqual((await send({ item: PAGE, fail: "it was cancelled" })).alerts, ["AirDrop: it was cancelled"])
    })
})
