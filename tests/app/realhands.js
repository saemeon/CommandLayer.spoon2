// Hands that press real keys in the launcher's real window, with the same functions as those of
// `hands.js`. Only `npm run test:keys` uses them, after a person has allowed it in a dialog on this
// Mac. There is no way around the dialog, and nothing of this is in the Spoon.
//
// What keeps the keys from going elsewhere: a file of the checks in TextEdit is in front for the
// whole run, and before every letter it is looked up that it still is, and that the launcher has
// the keyboard. If not, the run stops.
/* global hs */

"use strict"

const TEXTEDIT = "com.apple.TextEdit"
const ANSWER_SECONDS = 60
const PAUSE = 0.05
// A fast typist. Without a pause, Hammerspoon gets no moment to take the letters.
const LETTER = 0.03
// Nobody types sooner after the launcher has opened. A text from last time is selected by then.
const OPENED = 0.15
// A real keyboard says that fn is held with these, and macOS looks for that.
const WITH_FN = ["up", "down", "left", "right"]

/** The run ends here, and no more keys are pressed. */
class Stopped extends Error {}

const inFront = () => {
    const app = hs.application.frontmost()
    const title = app?.focusedWindow?.title
    // Only whether it has a title, as that can be the person's own.
    return `${app?.name ?? "no app"}, ${app?.focusedWindow ? title ? "with another window" : "with a window without a title" : "without a window"}`
}
const own = () => hs.application.fromPID(hs.appinfo.pid)
const focusedIn = (app) => app ? hs.ax.applicationElement(app)?.attributeValue("AXFocusedUIElement") ?? null : null
const partsOf = (chord) => { const parts = chord.split("+"); const last = /** @type {string} */ (parts.pop()); const key = last === "backspace" ? "delete" : last; return { key, modifiers: WITH_FN.includes(key) ? [...parts, "fn"] : parts } }

/**
 * Asks the person at this Mac. Return, escape and no answer all mean no.
 * @returns {Promise<boolean>}
 */
function mayTakeKeyboard() {
    return new Promise((resolve) => {
        /** @type {HSUIDialog | null} */
        let dialog = null
        const timer = hs.timer.doAfter(ANSWER_SECONDS, () => { dialog?.close(); resolve(false) })
        dialog = hs.ui.dialog("May the checks of Command Layer take the keyboard?")
            .informativeText("They press real keys for a minute or two. They write in a file of their own in TextEdit, and move its window, and use the clipboard; what you copied last comes back, and a clipboard history keeps their texts.\n\nPlease do not type meanwhile. ctrl+alt+escape stops them, and so does a click on another app.")
            .style("warning")
            .buttons(["No", "Take the Keyboard"])
            .onButton((index) => { timer.stop(); resolve(index === 1) })
            .show()
    })
}

/**
 * The file in TextEdit, which the launcher reads the selection of and pastes into.
 * @param {string} path
 * @param {{ sleep: (seconds: number) => Promise<void>, until: Function, exec: Function, check: () => void }} tools
 *   `check` throws when the person has stopped the run
 */
function textEdit(path, { sleep, until, exec, check }) {
    const name = path.slice(path.lastIndexOf("/") + 1)
    const isFront = () => {
        const app = hs.application.frontmost()
        return app?.bundleID === TEXTEDIT && Boolean(app.focusedWindow?.title?.startsWith(name.replace(/\.txt$/, "")))
    }
    const text = () => isFront() ? focusedIn(hs.application.frontmost()) : null
    let isOpen = false
    // The window of the launcher gives the keyboard back a moment after it closes.
    const mustBeFront = async (read = isFront) => {
        check()
        await until("the file", read, 1).catch(() => { throw new Stopped(`the file in TextEdit is not in front, but ${inFront()}`) })
        check()
    }
    const press = async (modifiers, key) => {
        await mustBeFront()
        hs.eventtap.keyStroke(modifiers, key)
        await sleep(0.3)
    }
    return {
        isFront, mustBeFront, press,
        async open() {
            const { code, stderr } = await exec("/usr/bin/open", ["-b", TEXTEDIT, path])
            if (code !== 0) throw new Error(`TextEdit did not open the file: ${stderr.trim()}`)
            await until("the file in TextEdit", text, 10).catch((error) => { throw new Error(`${error.message}; in front is ${hs.application.frontmost()?.title ?? "no app"}`) })
            isOpen = true
        },
        async write(given, [from, to] = [0, given.length]) {
            await mustBeFront(text)
            const field = text()
            field.setAttributeValue("AXValue", given)
            field.setAttributeValue("AXSelectedTextRange", { location: from, length: to - from })
            await until("the text in TextEdit", () => (field.attributeValue("AXSelectedText") ?? "") === given.slice(from, to))
        },
        read: () => text()?.attributeValue("AXValue") ?? "",
        /** Where the cursor is, or the selection starts. */
        cursor: () => text()?.attributeValue("AXSelectedTextRange")?.location,
        /** Where its window is on the screen. */
        frame() {
            const { x, y, w, h } = (isFront() && hs.application.frontmost()?.focusedWindow?.frame) || { x: 0, y: 0, w: 0, h: 0 }
            return { x, y, w, h }
        },
        /** Closes the window of the file, and no other. TextEdit itself stays open. */
        async close() {
            if (!isOpen || !isFront()) return
            // Saved first, so that TextEdit does not ask.
            hs.eventtap.keyStroke(["cmd"], "s")
            await sleep(0.5)
            if (isFront()) hs.eventtap.keyStroke(["cmd"], "w")
            await sleep(0.3)
        },
    }
}

/**
 * @param {{ kernel: any }} launcher
 * @param {{ sleep: (seconds: number) => Promise<void>, until: Function, check: () => void, editor: ReturnType<typeof textEdit> }} tools
 */
function handsAt({ kernel }, { sleep, until, check, editor }) {
    const isReady = () => { check(); return kernel.isOpen() && editor.isFront() && focusedIn(own()) }
    async function look() {
        await editor.mustBeFront()
        await until("the keyboard in the launcher", isReady, 2)
    }
    const stroke = async (chord) => {
        const { key, modifiers } = partsOf(chord)
        hs.eventtap.keyStroke(modifiers, key)
        await sleep(PAUSE)
    }
    const hands = {
        async open(request) {
            if (kernel.isOpen()) kernel.hide()
            kernel.enter(request)
            await look()
            await sleep(OPENED)
        },
        field: () => focusedIn(own())?.attributeValue("AXValue"),
        selected: () => focusedIn(own())?.attributeValue("AXSelectedText") ?? "",
        async type(text) {
            for (const letter of text) {
                await look()
                hs.eventtap.keyStrokes(letter)
                await sleep(LETTER)
            }
            await until(`"${text}" in the field`, () => hands.field()?.endsWith(text), 2).catch((error) => { throw new Error(`${error.message}, which has "${hands.field()}"`) })
        },
        async press(chord) { await look(); await stroke(chord) },
        /** A key that works everywhere. If nothing takes it, it ends in the file in TextEdit. */
        async pressGlobal(chord) {
            await editor.mustBeFront()
            await stroke(chord)
            // Let go, as a command waits for that before it presses a key itself.
            hs.eventtap.makeKeyEventWithCode(56, false, [])?.post()
        },
        /** A modifier by its key code, alone, or with a letter or a click while it is held. */
        async tap(code, name, letter = "", meanwhile = () => {}) {
            check()
            hs.eventtap.makeKeyEventWithCode(code, true, [name])?.post()
            await sleep(0.04)
            if (letter) {
                if (!editor.isFront()) throw new Stopped(`another app came in front: ${inFront()}`)
                hs.eventtap.keyStroke(["shift"], letter)
            }
            meanwhile()
            hs.eventtap.makeKeyEventWithCode(code, false, [])?.post()
            await sleep(0.06)
        },
        /** Fills the form of the launcher, a window of Hammerspoon. */
        async fillForm(answers) {
            const isForm = () => { check(); const app = hs.application.frontmost(); return app?.pid === hs.appinfo.pid && app.focusedWindow?.title === "Command Layer Form" }
            const texts = Object.values(answers)
            for (const [index, answer] of texts.entries()) {
                await until("the form", isForm, 3)
                // The page has its field a moment after its window.
                await sleep(0.4)
                if (!isForm()) throw new Stopped("the form lost the keyboard")
                hs.eventtap.keyStrokes(answer)
                await stroke(index === texts.length - 1 ? "return" : "tab")
            }
            await until("the focus back in TextEdit", editor.isFront, 3)
        },
    }
    return hands
}

module.exports = { Stopped, mayTakeKeyboard, textEdit, handsAt }
