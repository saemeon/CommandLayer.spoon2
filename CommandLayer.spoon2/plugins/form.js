/**
 * ## Changelog
 *
 * - 0.3.0 (2027-01-02): A field can have several lines, and the form a note and a name for its button.
 * - 0.2.0 (2027-01-02): A field can have a value at first, and can be optional.
 *
 * ## For keys and plugins of your own
 *
 * - `form.open` with `{ title, note, button, fields: [{ name, placeholder, options, value, optional, multiline }] }` gives the answers by name, or nothing when it was left. `value` stands in the field at first, and an `optional` field may stay empty. In a `multiline` field return sends the form, and shift+return begins a new line. `lib/fill.js` uses it for more than one question, and for one with either of these.
 */

// Several questions in one window, for a command that needs more than one answer.

"use strict"

const { askEach } = require("../lib/fill.js")

// The app in front is getting the focus back, and the command may type into it.
const BACK_SECONDS = 0.15

function plugin(cl) {
    /** @type {{ id: number, title: string, note?: string, button?: string, fields: any[], finish: (answers?: any) => void } | null} The form on screen */
    let shown = null
    let count = 0

    const optionOf = (option) => typeof option === "object" && option !== null ? option : { label: String(option), value: option }

    /**
     * Asks for several values.
     * @param {{ title?: string, note?: string, button?: string, fields: { name: string, placeholder?: string, options?: any[], value?: string, optional?: boolean, multiline?: boolean }[] }} form
     *   `value` stands in the field at first, and an `optional` field may stay empty
     * @returns {Promise<Record<string, any> | undefined>} The answers by name, or nothing when the form was left
     */
    async function open({ title = "Command Layer", note, button, fields }) {
        shown?.finish()
        await cl.executeCommand("quickOpen.hide")
        /** @type {(answers?: any) => void} */
        let answer = () => {}
        const answered = new Promise((resolve) => { answer = resolve })
        const mine = {
            id: ++count, title, note, button, fields,
            finish(answers) {
                if (shown !== mine) return
                shown = null
                cl.host.formWindow.close()
                cl.host.after(BACK_SECONDS, () => answer(answers))
            },
        }
        shown = mine
        if (!cl.host.formWindow?.open(() => mine.finish())) {
            shown = null
            // The launcher asks where there is no window for a form.
            return askEach(cl, fields)
        }
        return answered
    }

    const does = {
        submit({ values }) {
            const { fields, finish } = /** @type {any} */ (shown)
            const answers = {}
            fields.forEach(({ name, placeholder, options, optional }, index) => {
                const value = options ? options.map(optionOf)[Number(values?.[index])]?.value : values?.[index]
                if (value === undefined || (!optional && String(value).trim() === "")) throw new Error(`"${placeholder ?? name}" is empty`)
                answers[name] = value
            })
            finish(answers)
        },
        cancel: () => shown?.finish(),
    }

    /** Answers one message of the page. */
    function handle(text) {
        try {
            const message = JSON.parse(text)
            if (!shown) return { done: true }
            if (message?.do === "state") {
                const { id, title, note, button, fields } = shown
                return { state: JSON.stringify({ id, title, note, button, fields: fields.map(({ name, placeholder, options, value, optional, multiline }) => ({ label: placeholder ?? name, value, optional, multiline, options: options?.map((option) => optionOf(option).label) })) }) }
            }
            if (!Object.hasOwn(does, message?.do)) throw new Error("The page asked for something unknown")
            does[message.do](message)
            return { done: true }
        } catch (error) {
            return { error: error.message }
        }
    }

    cl.host.formWindow?.connect(handle)

    return {
        name: "form", displayName: "Forms", version: "0.3.0",
        description: "Asks for several values in one window, when a command, link, script or task of yours needs more than one. When this is off, the launcher asks one after the other.",
        categories: ["The Launcher"],
        commands: [{ id: "form.open", run: open }],
        dispose() {
            shown?.finish()
            cl.host.formWindow?.disconnect(handle)
        },
    }
}

module.exports = plugin
