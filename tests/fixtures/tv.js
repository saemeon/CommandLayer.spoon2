// A remote control over made-up state: the proof that a live panel needs no workaround.

"use strict"

const panel = require("../../CommandLayer.spoon2/lib/panel.js")

module.exports = (device) => (cl) => {
    const tv = device.state
    const parts = panel(cl, {
        name: "tv", title: "TV", prefix: "tv ", root: true, every: 5,
        value: () => tv.on ? `On · ${tv.input}` : "Off",
        refresh: () => device.read(),
        items: [
            panel.toggle({ id: "power", label: "Power", get: () => tv.on, set: (on) => device.send("on", on) }),
            panel.stepper({ id: "volume", label: "Volume", when: () => tv.on, min: 0, max: 30, get: () => tv.volume, set: (volume) => device.send("volume", volume) }),
            panel.choice({ id: "input", label: "Input", when: () => tv.on, get: () => tv.input, set: (input) => device.send("input", input), options: () => device.inputs() }),
            panel.action({ id: "mute", label: "Mute", when: () => tv.on, value: () => tv.muted ? "Muted" : "", run: () => device.send("muted", !tv.muted) }),
            panel.sub({ id: "picture", label: "Picture", when: () => tv.on, value: () => tv.mode, items: [
                panel.choice({ id: "mode", label: "Mode", get: () => tv.mode, set: (mode) => device.send("mode", mode), options: () => ["Cinema", "Game"] }),
                panel.stepper({ id: "brightness", label: "Brightness", min: 0, max: 10, get: () => tv.brightness, set: (value) => device.send("brightness", value) }),
            ] }),
            panel.each({ id: "apps", when: () => tv.on, entries: () => tv.apps, label: (app) => app.name, value: (app) => app.running ? "Running" : "", items: [
                panel.action({ id: "launch", label: "Open", run: (app) => device.send("app", app.id) }),
                panel.toggle({ id: "pin", label: "Pinned", get: (app) => app.pinned, set: (pinned, app) => { app.pinned = pinned } }),
            ] }),
            panel.each({ id: "channel", when: () => tv.on, entries: () => tv.channels, label: (name) => `Channel ${name}`, run: (name) => device.send("channel", name) }),
        ],
    })
    return { name: "tv", commands: parts.commands, sources: parts.sources, pickers: parts.pickers }
}
