// The hands of a person at a launcher without a window, for the checks in `keys.js`: a letter, a
// key and the text field. They press no real key and take nothing from the person at the Mac.

"use strict"

/**
 * A letter, return, escape and the arrow keys do what they do in the list; every other key goes
 * where a hotkey would bring it.
 * @param {{ host: any, kernel: any }} launcher The host has a person in front of it (`tests/person.js`)
 * @param {(seconds: number) => Promise<void>} sleep
 * @param {Function} until
 */
function handsAt({ host, kernel }, sleep, until) {
    /** The chords that the launcher takes from the list now. @type {string[]} */
    let taken = []
    host.onListKeys = (chords) => { taken = chords }
    // A text from last time is selected, so the next letter takes its place.
    let isSelected = false
    const { show } = host.presenter
    host.presenter.show = (view) => { isSelected = Boolean(view.selectQuery); show(view) }

    const hands = {
        async open(request) {
            if (kernel.isOpen()) kernel.hide()
            kernel.enter(request)
            await sleep(0)
        },
        field: () => host.view.query,
        /** What is selected in the field, which the next letter replaces. */
        selected: () => isSelected ? host.view.query : "",
        async type(text) {
            for (const letter of text) {
                const before = isSelected ? "" : host.view.query
                isSelected = false
                await host.type(before + letter)
            }
        },
        async press(chord) {
            const parts = chord.split("+")
            const key = parts.pop()
            const step = { down: 1, up: -1 }[chord]
            if (chord === "escape") await host.escape()
            else if (key === "backspace" && parts.length === 0 && host.view.query) { isSelected = false; await host.type(host.view.query.slice(0, -1)) }
            else if (key === "return") await host.pick(host.selected, parts)
            else if (step && !taken.includes(chord)) host.selected = Math.min(Math.max(host.selected + step, 0), host.view.rows.length - 1)
            // These four edit the text, unless the launcher has a use for them.
            else if (["space", "backspace", "left", "right"].includes(chord)) {
                const text = host.view.query
                const isTaken = kernel.pressInField(chord, { text, from: text.length, length: isSelected ? text.length : 0 })
                if (!isTaken && chord === "space") await host.type(`${isSelected ? "" : text} `)
            } else kernel.press(chord)
            await sleep(0)
        },
        /** Answers the questions of a command, by what each asks. Without a window they come one after the other. */
        async fillForm(answers) {
            for (const [question, answer] of Object.entries(answers)) {
                await until(`the question ${question}`, () => host.view.placeholder.includes(question))
                await hands.type(answer)
                await hands.press("return")
            }
        },
    }
    return hands
}

/** An app with a text in it, which the launcher reads the selection of and pastes into. */
function editor() {
    let text = ""
    let range = [0, 0]
    return {
        write(given, [from, to] = [0, given.length]) { text = given; range = [from, to] },
        read: () => text,
        selected: () => text.slice(...range),
        paste(given) { text = text.slice(0, range[0]) + given + text.slice(range[1]); range = [range[0] + given.length, range[0] + given.length] },
    }
}

module.exports = { handsAt, editor }
