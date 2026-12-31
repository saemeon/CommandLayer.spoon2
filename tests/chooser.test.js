"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const open = async (settings, services) => {
    const made = setup(["workbench", "chooser", "media"].map(plugin), { settings: JSON.stringify(settings), services })
    made.kernel.enter()
    await tick()
    return { ...made, messages: made.problems.map((problem) => problem.message) }
}

describe("the presenters as plugins", () => {
    it("gives the chooser its own settings over the style all presenters share", async () => {
        const { host, messages } = await open({ "quickOpen.style": { borderWidth: 3 }, "chooser.width": 0.5, "chooser.queryColor": "#FF9500" })
        assert.deepEqual(messages, [])
        assert.equal(host.view.style.borderWidth, 3)
        assert.equal(host.view.style.width, 0.5)
        assert.equal(host.view.style.visibleRows, 10)
        assert.equal(host.view.style.queryColor, "#FF9500")
        assert.ok(!("placeholderColor" in host.view.style))
    })

    it("keeps those settings from the key panel", async () => {
        const { host, kernel } = await open({ "quickOpen.style": { borderWidth: 3 }, "chooser.width": 0.5 })
        kernel.enter({ picker: "media.controls" })
        await tick()
        assert.deepEqual(host.presenters.keyPanel.view.style, { borderWidth: 3 })
    })

    it("shows a value that cannot be drawn, and draws the default", async () => {
        const { host, messages } = await open({ "chooser.width": 2, "chooser.textSize": 0, "chooser.queryColor": "red" })
        assert.deepEqual(messages, ['chooser.width: is too large', 'chooser.textSize: is too small', 'chooser.queryColor: must be a colour such as #FF9500 or #FF950080'])
        assert.equal(host.view.style.width, 0.4)
    })

    it("has no switch, as the kernel falls back on it", async () => {
        const { kernel, host, messages } = await open({ "chooser.enabled": false })
        assert.deepEqual(messages, ['"chooser.enabled" is not a setting'])
        assert.equal(kernel.settingsSchema().properties["chooser.enabled"], undefined)
        assert.equal(host.visible, true)
    })

    it("draws a panel as a list, and says nothing, when the key panel is off", async () => {
        const { host, kernel, messages } = await open({}, { presenters: {} })
        kernel.enter({ picker: "media.controls" })
        await tick()
        assert.deepEqual(messages, [])
        assert.equal(host.visible, true)
    })

    it("draws a panel's rows in the list while the panel cannot draw", async () => {
        const { host, kernel } = await open({}, {})
        kernel.executeCommand("quickOpen.hide")
        const { keyPanel } = host.presenters
        keyPanel.isAvailable = () => false
        kernel.executeCommand("quickOpen", { picker: "media.controls" })
        await tick()
        assert.equal(keyPanel.view, null)
        assert.ok(host.labels().includes("Mute"))
        kernel.executeCommand("quickOpen.hide")
        keyPanel.isAvailable = () => true
        kernel.executeCommand("quickOpen", { picker: "media.controls" })
        await tick()
        assert.ok(keyPanel.view)
    })

    it("ships the key panel as a plugin that can be off, with the theme of the list", () => {
        const [keyPanel, richChooser] = [{}, { style: () => ({ theme: "Violet", lightTheme: "", width: 700 }) }]
        const made = setup([(cl) => plugin("keypanel")({ ...cl, host: { ...cl.host, presenters: { keyPanel, richChooser } } })], { services: { presenters: {} } })
        assert.deepEqual(made.problems, [])
        assert.deepEqual(made.kernel.settingsSchema().properties["quickOpen.guidePresenter"].enum, ["keyPanel"])
        assert.ok(made.kernel.settingsSchema().properties["keypanel.enabled"])
        assert.deepEqual(/** @type {any} */ (keyPanel).style(), { theme: "Violet", lightTheme: "" })
    })
})
