// A host with no Hammerspoon behind it: it records what the kernel shows, and the tests
// type, pick and press through it.

"use strict"

const path = require("node:path")
const kernelModule = require("../CommandLayer.spoon2/core/kernel.js")

const PLUGINS = path.join(__dirname, "..", "CommandLayer.spoon2", "plugins")

/** Lets every promise that is ready run. */
const tick = () => new Promise((resolve) => setImmediate(resolve))

function createHost(services = {}) {
    const host = {
        visible: false,
        view: null,
        shows: 0,
        selected: 0,
        alerts: [],
        logs: [],
        execs: [],
        saved: null,
        time: 1_000_000,
        presenter: {
            onQuery: null, onPick: null, onDismiss: null,
            show(view) { host.visible = true; host.view = view; host.selected = view.selected; host.shows++ },
            update(view) { host.view = view; host.selected = view.selected },
            hide() { host.visible = false },
            highlighted: () => host.selected,
        },
        // The key panels keep what they were given; a test picks through its `onPick`.
        presenters: Object.fromEntries(["keyPanel", "keyGuide"].map((name) => [name, {
            onQuery: null, onPick: null, onDismiss: null, view: null, keysOnly: true,
            show(view) { this.view = view }, update(view) { this.view = view }, hide() { this.view = null }, highlighted: () => 0,
        }])),
        now: () => host.time,
        alert: (text) => host.alerts.push(text),
        log: (level, text) => host.logs.push(`${level}: ${text}`),
        exec: async (command, args, options) => {
            host.execs.push({ command, args, options })
            // A program never answers in the turn it was started in.
            await tick()
            const answer = await host.answers?.(command, args, options)
            return { code: 0, stdout: "", stderr: "", ...(answer ?? {}) }
        },
        hasProgram: () => true,
        // The Keychain; `typed` is what the person enters in the dialog, and nothing is Cancel.
        kept: new Map(),
        typed: "",
        secrets: {
            get: async (key) => { await tick(); return host.kept.get(key) ?? null },
            keys: () => [...host.kept.keys()],
            ask: async (key, title, description) => { host.asked = { key, title, description }; if (host.typed) host.kept.set(key, host.typed); return Boolean(host.typed) },
            delete: (key) => host.kept.delete(key),
        },
        saveState: (state) => { host.saved = state },
        ...services,

        // What a person does.
        labels: () => host.view.rows.map((row) => row.label),
        async type(text) { host.view.query = text; host.presenter.onQuery(text); await tick() },
        async pick(label, modifiers = []) {
            const index = typeof label === "number" ? label : host.view.rows.findIndex((row) => row.label === label)
            if (index < 0) throw new Error(`no row "${label}" among: ${host.labels().join(" | ")}`)
            // hs.chooser hides itself before it reports a pick of a row that can be picked.
            if (host.view.rows[index].enabled) host.visible = false
            host.presenter.onPick(index, modifiers)
            await tick()
        },
        async escape() { host.visible = false; host.presenter.onDismiss("escape"); await tick() },
        async away() { host.visible = false; host.presenter.onDismiss("away"); await tick() },
        highlight(label) { host.selected = host.view.rows.findIndex((row) => row.label === label) },
    }
    return host
}

/**
 * Creates a kernel on a fake host with the given plugins loaded.
 * @param {((cl: object) => object)[]} plugins
 * @param {{ settings?: string, keybindings?: string, state?: object, services?: object }} [options]
 */
function setup(plugins, options = {}) {
    const host = createHost(options.services)
    const kernel = kernelModule.create(host, { state: options.state })
    // A presenter comes with a plugin; the tests need its presenter, not the plugin's settings.
    if (Object.keys(host.presenters).length) kernel.use(() => ({ name: "presenters", presenters: host.presenters }))
    for (const plugin of plugins) kernel.use(plugin)
    const problems = kernel.start({ settings: options.settings ?? null, keybindings: options.keybindings ?? null })
    return { host, kernel, problems }
}

const plugin = (name) => require(path.join(PLUGINS, `${name}.js`))

module.exports = { createHost, setup, tick, plugin }
