"use strict"

// The launcher to try on the home page: its script is built, and run with a small page and nothing of Node.
const { describe, it, after } = require("node:test")
const assert = require("node:assert/strict")
const vm = require("node:vm")
const { bundle } = require("../tools/demo/bundle.js")
const sum = require("../tools/demo/sum.js")

/** As much of a page as the script uses. A selector is an id or one attribute. */
function createPage() {
    class Element {
        constructor(tag) { Object.assign(this, { tag, attributes: {}, children: [], listeners: {}, value: "", scrollTop: 0, offsetTop: 0, offsetHeight: 0, clientHeight: 0, selectionStart: 0, selectionEnd: 0 }) }
        setAttribute(name, value) { this.attributes[name] = value }
        removeAttribute(name) { delete this.attributes[name] }
        append(...all) { this.children.push(...all) }
        replaceChildren(...all) { this.children = all }
        get hidden() { return "hidden" in this.attributes }
        set hidden(is) { if (is) this.attributes.hidden = ""; else delete this.attributes.hidden }
        get dataset() { return { at: this.attributes["data-at"] } }
        get id() { return this.attributes.id }
        get firstElementChild() { return this.children[0] }
        get textContent() { return this.children.map((each) => typeof each === "string" ? each : each.textContent).join("") }
        set textContent(text) { this.children = [text] }
        querySelectorAll(selector) {
            const [, name, value] = /^\[([\w-]+)=(\w+)\]$/.exec(selector) ?? []
            assert.ok(name, selector)
            return this.children.filter((each) => typeof each !== "string").flatMap((each) => [...each.attributes[name] === value ? [each] : [], ...each.querySelectorAll(selector)])
        }
        querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null }
        addEventListener(name, listener) { this.listeners[name] = listener }
        focus() { page.focused = this }
    }
    const box = new Element("div")
    const page = { box, focused: null, document: { getElementById: () => box, createElement: (tag) => new Element(tag), createElementNS: (_, tag) => new Element(tag) } }
    return page
}

const SCRIPT = new vm.Script(bundle())
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms) })

// A command that waits, such as for an app to quit, does not go on after the tests.
const timers = new Set()
const timer = (run, ms) => { const made = setTimeout(() => { timers.delete(made); run() }, ms); timers.add(made); return made }
after(() => timers.forEach((each) => clearTimeout(each)))

async function start() {
    const page = createPage()
    const world = vm.createContext({ document: page.document, navigator: { platform: "MacIntel" }, setTimeout: timer, clearTimeout, AbortController, AbortSignal, URL, Intl })
    SCRIPT.runInContext(world)
    await wait(50)
    const [panel, closed] = page.box.children
    const [field] = panel.children
    return {
        problems: world.DEMO.problems, panel, closed, page, field,
        rows: () => panel.querySelectorAll("[role=option]").map((row) => row.children[1].textContent),
        async type(text) { field.value = text; field.selectionStart = field.selectionEnd = text.length; field.listeners.input(); await wait(200) },
        /** Gives back whether the page kept the key from the browser. */
        async press(key, modifiers = {}) {
            let isKept = false
            field.listeners.keydown({ key, ...modifiers, preventDefault: () => { isKept = true }, stopPropagation() {} })
            await wait(200)
            return isKept
        },
    }
}

describe("the launcher to try on the home page", { concurrency: true }, () => {
    it("starts without Node and without a problem, and finds what each plugin has", async () => {
        const demo = await start()
        assert.equal(demo.problems.length, 0, JSON.stringify(demo.problems))
        assert.ok(demo.rows().includes("Mail"))
        const has = (found, where) => assert.ok(demo.rows().some((label) => label.includes(found)), `${where}: ${demo.rows().slice(0, 8).join(" | ")}`)
        for (const [text, found] of [["saf", "Safari"], ["12*7", "84"], [">lock", "System: Lock Screen"], ["> checkout", "Git: Checkout"]]) {
            await demo.type(text)
            has(found, text)
        }
        // A list opens by its name.
        for (const [name, text, found] of [["Tabs", "", "Tickets to Lisbon"], ["Open Windows", "inb", "Inbox"], ["Emoji", "rocket", "rocket"], ["Files", "report", "Report 2026.pdf"], ["Projects", "the", "thesis"]]) {
            await demo.type(name)
            await demo.press("Enter")
            await demo.type(text)
            has(found, name)
            await demo.press("Escape")
            if (demo.panel.hidden) { demo.closed.children[1].listeners.click(); await wait(50) }
        }
    })

    it("has no command that fails", async () => {
        const first = await start()
        await first.type(">")
        const all = first.rows()
        assert.ok(all.length > 100)
        // Each in a launcher of its own, and return answers what it asks.
        const said = []
        const tryOne = async (label) => {
            const demo = await start()
            await demo.type(`>${label.replace(/…$/, "")}`)
            for (const row of demo.rows().slice(0, demo.rows().indexOf(label))) if (row) demo.field.listeners.keydown({ key: "ArrowDown", preventDefault() {}, stopPropagation() {} })
            for (let i = 0; i < 4 && !demo.panel.hidden; i++) await demo.press("Enter")
            said.push(`${label}: ${demo.panel.hidden ? demo.closed.children[0].textContent : "asks"}`)
        }
        // A few at the same time, so that a slow computer keeps up.
        while (all.length) await Promise.all(all.splice(0, 20).map(tryOne))
        assert.deepEqual(said.filter((text) => /Could not|There is no|is not|undefined|The launcher is closed/.test(text)), [])
        assert.ok(said.includes("Git: Pull: On your Mac, this runs git pull in your terminal."), said.join("\n"))
    })

    it("tells what a pick would do, and opens again", async () => {
        const demo = await start()
        await demo.type("saf")
        assert.equal(await demo.press("Enter"), true)
        assert.deepEqual([demo.panel.hidden, demo.closed.hidden, demo.closed.children[0].textContent], [true, false, "On your Mac, this opens Safari."])
        assert.equal(demo.page.focused, demo.closed.children[1])
        demo.closed.children[1].listeners.click()
        await wait(50)
        assert.deepEqual([demo.panel.hidden, demo.closed.hidden, demo.page.focused === demo.field], [false, true, true])
    })

    it("takes the keys of the launcher, and leaves the others to the browser", async () => {
        const demo = await start()
        await demo.type("saf")
        assert.equal(await demo.press("k", { metaKey: true }), true)
        assert.ok(demo.rows().includes("Quit"), demo.rows().join(" | "))
        assert.equal(await demo.press("Escape"), true)
        await demo.type("")
        assert.equal(await demo.press("p", { metaKey: true }), true)
        assert.ok(demo.rows().includes("Report 2026.pdf"), demo.rows().join(" | "))
        assert.equal(await demo.press("a"), false)
        assert.equal(await demo.press("c", { metaKey: true }), false)
    })
})

describe("the sums of the launcher to try", () => {
    it("are those of bc", () => {
        for (const [text, answer] of [["84*1.19+12", 111.96], ["2+3*4", 14], ["(2+3)*4", 20], ["-2^2", 4], ["2^3^2", 512], ["8/4/2", 1], ["sqrt(16)+1", 5], ["0.1+0.2", 0.3], [".5*4", 2], ["l(e(1))", 1]]) assert.equal(Number(sum(`${text}\n`).stdout), answer, text)
        for (const text of ["2+", "1/0", "2)", "x", "(2"]) assert.equal(sum(text).code, 1, text)
    })
})
