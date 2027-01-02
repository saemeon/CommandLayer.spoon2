"use strict"

const { describe, it, afterEach } = require("node:test")
const assert = require("node:assert/strict")
const { mayTakeKeyboard, handsAt, textEdit, Stopped } = require("./app/realhands.js")

// A Mac that notes the keys it is given. `front` is the app in front.
function fakeMac({ front = { bundleID: "com.apple.TextEdit", focusedWindow: { title: "checks.txt" } } } = {}) {
    const mac = { front, keys: [], dialog: null, timeout: null }
    const field = { attributeValue: () => mac.keys.join("") }
    const hs = {
        appinfo: { pid: 1 },
        application: { frontmost: () => mac.front, fromPID: () => ({}) },
        ax: { applicationElement: () => ({ attributeValue: () => field }) },
        eventtap: { keyStrokes: (text) => mac.keys.push(text), keyStroke: (modifiers, key) => mac.keys.push([...modifiers, key].join("+")) },
        timer: { doAfter: (seconds, fn) => { mac.timeout = fn; return { stop() { mac.timeout = null } } } },
        ui: { dialog: () => {
            const dialog = mac.dialog = { closed: false, labels: [], informativeText: () => dialog, style: () => dialog, buttons: (labels) => { dialog.labels = labels; return dialog }, onButton: (fn) => { dialog.answer = fn; return dialog }, show: () => dialog, close() { dialog.closed = true } }
            return dialog
        } },
    }
    Object.assign(globalThis, { hs })
    return mac
}

describe("the checks with real keys", () => {
    afterEach(() => { delete /** @type {any} */ (globalThis).hs })
    const sleep = async () => {}
    const until = async (what, read) => { const got = read(); if (!got) throw new Error(what); return got }

    it("ask each time, with no as the first button and as no answer", async () => {
        const mac = fakeMac()
        const answers = []
        for (const index of [0, 1]) {
            const answer = mayTakeKeyboard()
            assert.equal(mac.dialog.labels[0], "No")
            mac.dialog.answer(index)
            answers.push(await answer)
        }
        const late = mayTakeKeyboard()
        mac.timeout()
        answers.push(await late)
        assert.deepEqual([answers, mac.dialog.closed], [[false, true, false], true])
    })

    it("press nothing more once another app is in front, or the person has stopped them", async () => {
        const mac = fakeMac()
        let isStopped = false
        const check = () => { if (isStopped) throw new Stopped("by the person") }
        const editor = textEdit("/t/checks.txt", { sleep, until, exec: async () => {}, check })
        const hands = handsAt({ kernel: { isOpen: () => true } }, { sleep, until, check, editor })
        await hands.type("ab")
        assert.deepEqual(mac.keys, ["a", "b"])
        // Another app, and another document of TextEdit.
        for (const front of [{ bundleID: "com.apple.mail" }, { bundleID: "com.apple.TextEdit", focusedWindow: { title: "Letter.txt" } }]) {
            mac.front = front
            for (const does of [() => hands.type("c"), () => hands.press("return"), () => hands.pressGlobal("cmd+k"), () => editor.press(["cmd"], "z"), () => editor.write("x")]) await assert.rejects(does, Stopped)
        }
        mac.front = { bundleID: "com.apple.TextEdit", focusedWindow: { title: "checks.txt" } }
        isStopped = true
        for (const does of [() => hands.type("c"), () => hands.press("return"), () => hands.tap(56, "leftShift")]) await assert.rejects(does, Stopped)
        assert.deepEqual(mac.keys, ["a", "b"])
    })

    it("press nothing while the launcher is closed", async () => {
        const mac = fakeMac()
        const editor = textEdit("/t/checks.txt", { sleep, until, exec: async () => {}, check() {} })
        const hands = handsAt({ kernel: { isOpen: () => false } }, { sleep, until, check() {}, editor })
        await assert.rejects(() => hands.type("c"))
        assert.deepEqual(mac.keys, [])
    })
})
