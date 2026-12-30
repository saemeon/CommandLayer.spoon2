// Requirements: what has to be there before a command runs. Each has a check, and a way to put it
// right: something that is started, or only a hint for the person. A program that a plugin requires
// is one that cannot be started. Nothing is watched: a check runs when it is asked for.

"use strict"

const EVERY = 1
// A check that says nothing for this long has failed, and so has a start.
const CHECK_SECONDS = 5
const START_SECONDS = 30

/**
 * @typedef {object} Requirement
 * @property {string} name
 * @property {string | (() => boolean)} [check] A command line that succeeds when it is met, or a function
 * @property {string} [when] In place of `check`: a `when` clause that holds when it is met
 * @property {string} [start] A command line that puts it right
 * @property {string} [command] In place of `start`: a command that does
 * @property {Record<string, any>} [args]
 * @property {string} [stop] A command line that undoes it
 * @property {string[]} [requires] The names of what has to be met first
 * @property {boolean} [ask] The person is asked before it is started
 * @property {string} [hint] What the person can do about it
 * @property {boolean} [program] It is installed, not started
 */

const LINE = { type: "string", minLength: 1 }

/** What a person writes for one, as JSON Schema. */
const PROPERTIES = {
    name: { ...LINE, description: "What to call it." },
    check: { ...LINE, description: "A command line that succeeds when the requirement is met." },
    when: { type: "string", format: "when", description: "In place of a check: a when clause that holds when it is met, such as wiimSource == 'HDMI'." },
    start: { ...LINE, description: "A command line that puts it right." },
    command: { type: "string", format: "command", description: "In place of a start: a command of the launcher that puts it right." },
    args: { type: "object", description: "The arguments of that command." },
    stop: { ...LINE, description: "A command line that undoes it, for the list of requirements." },
    requires: { type: "array", items: { type: "string" }, description: "The names of what has to be met first." },
    ask: { type: "boolean", description: "Asks you before it is started." },
    hint: { type: "string", description: "What you are told when it is not met and cannot be started." },
}

const lastLine = (text) => text.trim().split("\n").pop()

/** @param {Requirement} requirement */
const canStart = ({ start, command }) => Boolean(start || command)

/** @param {Requirement} requirement */
const missingText = ({ name, hint, program }) => `This needs ${name}, which is not ${program ? "installed" : "ready"}${hint ? `: ${hint}` : ""}`

/**
 * @param {object} using
 * @param {() => Requirement[]} using.all
 * @param {(command: string, args: string[], options?: object) => Promise<{ code: number, stdout: string, stderr: string }>} using.exec
 * @param {(seconds: number, fn: () => void) => any} using.after
 * @param {() => number} using.now
 * @param {(text: string) => void} using.alert
 * @param {(clause: string) => Promise<boolean>} using.holds
 * @param {(id: string, args?: Record<string, any>) => Promise<boolean>} using.run Whether the command ran to its end
 * @param {(question: string) => Promise<boolean>} using.ask
 */
function create({ all, exec, after, now, alert, holds, run, ask }) {
    /** @type {Map<string, boolean>} What the last check said */
    const met = new Map()
    /** @type {Map<string, Promise<string>>} What is being started, so that two commands wait for one start */
    const starting = new Map()

    const find = (name) => all().find((each) => each.name === name)
    const pause = (seconds) => new Promise((resolve) => { after(seconds, () => resolve(undefined)) })

    async function shell(line, seconds) {
        const stopper = new AbortController()
        if (seconds) after(seconds, () => stopper.abort())
        const { code, stdout, stderr } = await exec("/bin/sh", ["-c", line], { signal: stopper.signal })
        return code === 0 ? "" : lastLine(stderr || stdout) || `it ended with ${code}`
    }

    /** @param {Requirement} requirement */
    async function check({ name, check: how, when }) {
        const isMet = when ? await holds(when) : typeof how === "function" ? how() : !await shell(how ?? "false", CHECK_SECONDS)
        met.set(name, isMet)
        return isMet
    }

    // What went wrong, or nothing once it is met.
    async function meet(name, above) {
        const requirement = find(name)
        if (!requirement) return `There is no requirement “${name}”`
        if (above.includes(name)) return `${name} requires itself`
        for (const required of requirement.requires ?? []) {
            const wrong = await meet(required, [...above, name])
            if (wrong) return wrong
        }
        if (await check(requirement)) return ""
        if (!canStart(requirement)) return missingText(requirement)
        if (!starting.has(name)) starting.set(name, start(requirement).finally(() => { starting.delete(name) }))
        return starting.get(name) ?? ""
    }

    /** @param {Requirement} requirement */
    async function start(requirement) {
        const { name } = requirement
        if (requirement.ask && !await ask(`${name} is not ready. Start it?`)) return missingText(requirement)
        alert(`Starting ${name}…`)
        let failed = ""
        // Not waited for: a start may stay for as long as what it started runs.
        const started = requirement.command ? run(requirement.command, requirement.args).then((done) => done ? "" : `${requirement.command} did not run`) : shell(requirement.start ?? "")
        started.then((wrong) => { failed = wrong })
        const end = now() + START_SECONDS * 1000
        while (now() < end) {
            await pause(EVERY)
            if (await check(requirement)) return ""
            if (failed) return `${name}: ${failed}`
        }
        return `${name} was not ready within ${START_SECONDS} seconds`
    }

    /**
     * Meets requirements one after the other, and tells the person about the first that cannot be.
     * @param {string[]} names
     * @returns {Promise<boolean>}
     */
    async function ensure(names) {
        for (const name of names) {
            const wrong = await meet(name, [])
            if (wrong) { alert(wrong); return false }
        }
        return true
    }

    async function stop(name) {
        const requirement = find(name)
        if (!requirement?.stop) return
        const wrong = await shell(requirement.stop)
        if (wrong) alert(`${name}: ${wrong}`)
        await check(requirement)
    }

    // `met` is undefined until the first check.
    const list = () => all().map((each) => ({
        name: each.name, hint: each.hint, program: Boolean(each.program), canStart: canStart(each), canStop: Boolean(each.stop),
        met: met.get(each.name), starting: starting.has(each.name),
    }))

    return { ensure, stop, list, check: async () => { await Promise.all(all().map(check)) } }
}

module.exports = { create, missingText, PROPERTIES }
