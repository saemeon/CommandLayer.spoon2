// A person at the launcher, without a window: what the kernel shows is kept, and a test types,
// picks and presses through it. The Node tests put this person in front of a host that is not
// real, and the checks in `tests/app/` in front of the real one, so nothing here needs Node.

"use strict"

/**
 * Puts a person in front of a host, in place of its window.
 * @param {Record<string, any>} host
 * @param {() => Promise<void>} tick Lets what is ready run
 */
function seat(host, tick) {
    return Object.assign(host, {
        visible: false,
        view: null,
        shows: 0,
        selected: 0,
        alerts: [],
        presenter: {
            onQuery: null, onPick: null, onDismiss: null,
            show(view) { host.visible = true; host.view = view; host.selected = view.selected; host.shows++ },
            update(view) { host.view = view; host.selected = view.selected },
            hide() { host.visible = false },
            highlighted: () => host.selected,
        },
        // The key panel keeps what it was given; a test picks through its `onPick`.
        presenters: Object.fromEntries(["keyPanel"].map((name) => [name, {
            onQuery: null, onPick: null, onDismiss: null, view: null, keysOnly: true,
            show(view) { this.view = view }, update(view) { this.view = view }, hide() { this.view = null }, highlighted: () => 0,
        }])),
        alert: (text) => host.alerts.push(text),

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
    })
}

/**
 * Puts a person who speaks in front of a host, in place of the Spoon VoiceInput and the microphone.
 * @param {Record<string, any>} host
 * @param {() => Promise<void>} tick Lets what is ready run
 */
function giveVoice(host, tick) {
    const real = host.spoons
    const methods = {
        isBuilt: () => true,
        build: async () => {},
        listen(options) {
            const over = (what) => { if (host.listening === options) { host.listening = null; what() } }
            host.listening = options
            return { finish: () => over(() => options.onResult({ text: "" })), cancel: () => over(() => options.onCancel()) }
        },
    }
    return Object.assign(host, {
        /** @type {any} What the launcher asked the listener for, while it listens */
        listening: null,
        spoons: {
            ...real,
            list: () => [...real.list().filter(({ name }) => name !== "VoiceInput"), { name: "VoiceInput", actions: [] }],
            call: (name, method, args) => name === "VoiceInput" ? { found: true, value: methods[method](...args) } : real.call(name, method, args),
        },
        /** Says a sentence to what listens now. `guesses` are other readings of it. */
        async say(text, guesses = [text]) {
            if (!host.listening) throw new Error(`nothing listens to "${text}"`)
            const { onResult } = host.listening
            host.listening = null
            onResult({ text, guesses })
            await tick()
        },
    })
}

module.exports = { seat, giveVoice }
