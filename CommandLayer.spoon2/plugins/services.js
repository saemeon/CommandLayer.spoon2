// Services that the person names, such as a VPN or a server: whether each one is on, and how to
// switch it. A command can require some: they are started before it runs. A program that a plugin
// requires is the same kind of thing, only that it cannot be started. Nothing is watched meanwhile.

"use strict"

const panel = require("../lib/panel.js")

const EVERY = 1
// A check that says nothing for this long counts as off, and a start that long as failed.
const CHECK_SECONDS = 5
const START_SECONDS = 30

/** @typedef {{ title: string, check: string, start?: string, stop?: string, requires?: string[] }} Service */

module.exports = (cl) => {
    /** @type {Map<string, boolean>} By title; without an entry it was not looked at yet */
    const on = new Map()
    /** @type {Map<string, Promise<string>>} What is being started, so that two commands wait for one start */
    const starting = new Map()

    /** @type {() => Service[]} */
    const services = () => cl.setting("list")
    /** What the plugins require, each once. */
    const programs = () => [...new Map(cl.getPlugins().filter(({ requires }) => requires).map(({ requires }) => [requires.name, requires])).values()].sort((a, b) => a.name.localeCompare(b.name))
    const hint = ({ name, install }) => `${name} is not installed${install ? `: ${install}` : ""}`
    const pause = (seconds) => new Promise((resolve) => { cl.host.after(seconds, () => resolve(undefined)) })
    const lastLine = (text) => text.trim().split("\n").pop()

    async function run(line, seconds) {
        const stopper = new AbortController()
        if (seconds) cl.host.after(seconds, () => stopper.abort())
        return cl.exec("/bin/sh", ["-c", line], { signal: stopper.signal })
    }

    async function check({ title, check: line }) {
        const isOn = (await run(line, CHECK_SECONDS)).code === 0
        on.set(title, isOn)
        return isOn
    }

    /**
     * Starts a service that is off, and first what it requires.
     * @param {string} title
     * @param {string[]} [above] What waits for it already
     * @returns {Promise<string>} What went wrong, or nothing once it is on
     */
    async function ensure(title, above = []) {
        const service = services().find((each) => each.title === title)
        if (!service) {
            const program = programs().find(({ name }) => name === title)
            return program ? program.installed ? "" : hint(program) : `There is no service “${title}” in the settings`
        }
        if (above.includes(title)) return `${title} requires itself`
        for (const required of service.requires ?? []) {
            const problem = await ensure(required, [...above, title])
            if (problem) return problem
        }
        if (await check(service)) return ""
        if (!service.start) return `${title} is not running`
        if (!starting.has(title)) starting.set(title, start(service).finally(() => { starting.delete(title) }))
        return starting.get(title) ?? ""
    }

    async function start(service) {
        cl.alert(`Starting ${service.title}…`)
        let failed = ""
        // Not waited for: a start may stay for as long as its service runs.
        run(service.start).then(({ code, stdout, stderr }) => { if (code !== 0) failed = lastLine(stderr || stdout) || `it ended with ${code}` })
        const end = cl.host.now() + START_SECONDS * 1000
        while (cl.host.now() < end) {
            await pause(EVERY)
            if (await check(service)) return ""
            if (failed) return `${service.title}: ${failed}`
        }
        return `${service.title} did not start within ${START_SECONDS} seconds`
    }

    async function stop(service) {
        if (!service.stop) { cl.alert(`${service.title} has no stop in the settings`); return }
        const { code, stdout, stderr } = await run(service.stop)
        if (code !== 0) cl.alert(`${service.title}: ${lastLine(stderr || stdout) || `it ended with ${code}`}`)
        await check(service)
    }

    async function ensureAll(titles) {
        for (const title of titles) {
            const problem = await ensure(title)
            if (problem) { cl.alert(problem); return false }
        }
        return true
    }

    const parts = panel(cl, {
        name: "services", title: "Services", prefix: "services ", placeholder: "Pick a service to start or stop it, or a program to see how to install it", every: 3,
        description: "Your services, and whether each one is on, then the programs that plugins require.",
        refresh: () => Promise.all(services().map(check)),
        items: [
            panel.status({ id: "none", label: "No services yet", when: () => !services().length, get: () => "Add one in the settings, under Services" }),
            panel.each({
                id: "toggle", entries: services, key: ({ title }) => title, label: ({ title }) => title, icon: { symbol: "powerplug" },
                value: ({ title }) => starting.has(title) ? "Starting…" : on.has(title) ? on.get(title) ? "On" : "Off" : "…",
                run: (service) => on.get(service.title) ? stop(service) : ensureAll([service.title]),
            }),
            panel.each({
                id: "program", entries: programs, key: ({ name }) => name, label: ({ name }) => name, icon: { symbol: "terminal" },
                value: ({ installed }) => installed ? "Installed" : "Not installed", run: (program) => cl.alert(program.installed ? `${program.name} is installed` : hint(program)),
            }),
        ],
    })

    return {
        name: "services", displayName: "Services",
        description: "Starts what a command requires before it runs, such as a VPN or a server. You name the services in the settings, each with a check and a start. A list switches them, and shows which programs are installed.",
        configuration: {
            list: { type: "array", items: { type: "object", additionalProperties: false, required: ["title", "check"], properties: {
                title: { type: "string", description: "The name of the service." },
                check: { type: "string", description: "A command line that succeeds while the service is on." },
                start: { type: "string", description: "A command line that starts it. Without one you are told that it is off." },
                stop: { type: "string", description: "A command line that stops it." },
                requires: { type: "array", items: { type: "string" }, description: "Services that have to be on first, or programs that have to be installed, by name." },
            } }, default: [], description: "Your services. The command lines run in sh." },
            requires: { type: "object", additionalProperties: { type: "array", items: { type: "string" } }, default: {}, description: "What a command requires: its id, and the names of the services. They are started before it runs." },
        },
        configurationDefaults: { "services.enabled": false },
        commands: [
            ...parts.commands.map((command) => command.id === "services.toggle" ? { ...command, confirm: ({ entry }) => on.get(entry) && services().find(({ title }) => title === entry)?.stop ? `Stop ${entry}?` : null } : command),
            {
                id: "services.ensure", title: "Start Service…", category: "Services", icon: { symbol: "powerplug" }, when: "servicesListed",
                args: { service: { placeholder: "Which service", options: () => services().map(({ title }) => ({ label: title, value: title })) } },
                // With a code, so that runCommands stops when it did not start.
                run: async ({ service }) => ({ code: await ensureAll([service]) ? 0 : 1 }),
            },
        ],
        sources: parts.sources,
        pickers: parts.pickers,
        context: { servicesListed: () => services().length > 0 },
        beforeRun: ({ command }) => {
            const required = cl.setting("requires")[command]
            return required?.length ? ensureAll(required) : undefined
        },
    }
}
