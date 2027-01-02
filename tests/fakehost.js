// A host with no Hammerspoon behind it: it records what the kernel shows, and the tests
// type, pick and press through it.

"use strict"

const path = require("node:path")
const { seat } = require("./person.js")
const kernelModule = require("../CommandLayer.spoon2/core/kernel.js")

const PLUGINS = path.join(__dirname, "..", "CommandLayer.spoon2", "plugins")

/** Lets every promise that is ready run. */
const tick = () => new Promise((resolve) => setImmediate(resolve))

function createHost(services = {}) {
    const host = {
        logs: [],
        execs: [],
        saved: null,
        time: 1_000_000,
        now: () => host.time,
        log: (level, text) => host.logs.push(`${level}: ${text}`),
        exec: async (command, args, options) => {
            host.execs.push({ command, args, options })
            // As in Hammerspoon, where anything else ends the call.
            if (options?.signal !== undefined && !(options.signal instanceof AbortSignal)) throw new Error(`${command} was given something that is no signal`)
            // A program never answers in the turn it was started in.
            await tick()
            const answer = await host.answers?.(command, args, options)
            return { code: 0, stdout: "", stderr: "", ...(answer ?? {}) }
        },
        hasProgram: () => true,
        userName: (name) => name,
        userPath(name) { return `${this.userDir?.() ?? ""}/${name}` },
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
    }
    return Object.assign(seat(host, tick), services)
}

/**
 * Creates a kernel on a fake host with the given plugins loaded.
 * @param {((cl: object) => object)[]} plugins
 * @param {{ settings?: string, keybindings?: string, state?: object, services?: object, hasLimit?: boolean }} [options] `hasLimit` keeps the timer for a source that does not answer
 */
function setup(plugins, options = {}) {
    const host = createHost(options.services)
    if (host.after && !options.hasLimit) host.after = withoutLimit(host.after)
    const kernel = kernelModule.create(host, { state: options.state })
    // A presenter comes with a plugin; the tests need its presenter, not the plugin's settings.
    if (Object.keys(host.presenters).length) kernel.use(() => ({ name: "presenters", presenters: host.presenters }))
    for (const plugin of plugins) kernel.use(plugin)
    const problems = kernel.start({ settings: options.settings ?? null, keybindings: options.keybindings ?? null })
    return { host, kernel, problems }
}

/**
 * Timers for a test that runs or counts those of a plugin: without the kernel's limit for a source
 * that does not answer, which would else end at once.
 */
const withoutLimit = (after) => (seconds, fn) => seconds === kernelModule.ANSWER_SECONDS ? undefined : after(seconds, fn)

const plugin = (name) => require(path.join(PLUGINS, `${name}.js`))

module.exports = { createHost, setup, tick, plugin }
