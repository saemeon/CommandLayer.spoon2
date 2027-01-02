// Runs inside Hammerspoon 2, started by `run.js`. Each check gets a launcher of its own.
/* global hs */

"use strict"

const hostModule = require("../../CommandLayer.spoon2/host/index.js")
const kernelModule = require("../../CommandLayer.spoon2/core/kernel.js")
const { seat } = require("../person.js")
const checks = require("./checks.js")

const ROOT = __dirname.replace(/\/tests\/app$/, "")
const files = `${ROOT}/files`

const sleep = (seconds) => new Promise((resolve) => { hs.timer.doAfter(seconds, () => resolve()) })

/** Waits until `read` gives something, and returns it. What it throws until then is no row yet. */
async function until(what, read, seconds = 5) {
    const end = Date.now() + seconds * 1000
    for (;;) {
        const got = read()
        if (got) return got
        if (Date.now() > end) throw new Error(`waited ${seconds} s for ${what}`)
        await sleep(0.02)
    }
}

/**
 * A launcher with the real Mac behind it. It loads the plugins that are named and no others, so
 * that nothing watches the Mac twice. A command runs only if the check names it in `runs`; what
 * else is picked is noted in `host.picked`.
 * @param {string[]} plugins
 * @param {{ settings?: Record<string, any>, runs?: string[] }} [options]
 */
function launch(plugins, { settings = {}, runs = [] } = {}) {
    const host = seat(hostModule.create({ version: "test", userDir: `${ROOT}/user` }), () => sleep(0))
    host.picked = []
    // No check gets a password or a token.
    host.secrets = { get: async () => null, keys: () => [], ask: async () => false, delete: () => false }
    const kernel = kernelModule.create(host)
    kernel.use(() => ({ name: "presenters", presenters: host.presenters }))
    for (const name of plugins) {
        const factory = require(`../../CommandLayer.spoon2/plugins/${name}.js`)
        kernel.use((cl) => {
            const made = factory(cl)
            const commands = made.commands?.map((command) => runs.includes(command.id) ? command : { ...command, run: (args) => { host.picked.push({ id: command.id, args }) } })
            return commands ? { ...made, commands } : made
        })
    }
    const problems = kernel.start({ settings: JSON.stringify(settings), keybindings: null })
    if (problems.length) throw new Error(problems.map(({ source, message }) => `${source}: ${message}`).join("; "))

    /** Waits for a row by its label. */
    const row = (label) => until(`the row "${label}"`, () => host.view?.rows.find((each) => each.label === label))
        .catch((error) => { throw new Error(`${error.message} among: ${host.view?.rows.slice(0, 8).map((each) => each.label).join(" | ")}`) })
    return { host, kernel, row }
}

async function run() {
    const only = JSON.parse(hs.fs.read(`${ROOT}/only.json`))
    const results = []
    for (const [name, check] of Object.entries(checks).filter(([each]) => each.includes(only))) {
        const started = Date.now()
        const open = []
        let error = ""
        try {
            await check({ launch: (...given) => { const made = launch(...given); open.push(made.kernel); return made }, until, files })
        } catch (thrown) {
            error = String(thrown?.message ?? thrown)
        }
        for (const kernel of open) kernel.stop()
        results.push({ name, ms: Date.now() - started, error })
    }
    hs.fs.write(`${ROOT}/part.json`, JSON.stringify(results))
    // The runner looks for the file, so it is there only once it is whole.
    hs.fs.move(`${ROOT}/part.json`, `${ROOT}/result.json`)
}

run()
