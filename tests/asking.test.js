// What happens around a question: a wrong answer taken twice, a row that does not fit, a
// question over an open list, and a mistake in the code that asks.

"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async () => { for (let i = 0; i < 12; i++) await tick() }

function world(commands, more = {}) {
    const ran = []
    const own = (cl) => ({ name: "t", commands: commands(ran, cl), ...more })
    return Object.assign(setup([plugin("workbench"), own]), { ran })
}

async function open({ kernel, host }, query) {
    kernel.enter()
    await wait()
    await host.type(query)
    await wait()
}

describe("asking", () => {
    it("asks again after No, and does not take the first text for the second argument", async () => {
        const made = world((ran) => [{ id: "t.two", title: "Two ${first}", args: { first: { text: true }, second: { text: true, placeholder: "Second" } }, confirm: "Sure?", run: (values) => ran.push(values) }])
        const { host, ran } = made
        await open(made, "foo")
        await host.pick(host.labels().findIndex((label) => label.includes("Two")))
        await wait()
        await host.type("bar")
        await host.pick("bar")
        await wait()
        await host.pick("No")
        await wait()
        assert.equal(host.view.placeholder, "Second")
        await host.type("baz")
        await host.pick("baz")
        await wait()
        await host.pick("Yes")
        await wait()
        assert.deepEqual(ran, [{ first: "foo", second: "baz" }])
    })

    it("does not take what is in front when the highlighted row cannot be used", async () => {
        const app = (id, running) => ({ kind: "app", id, label: id, running })
        const made = setup([plugin("workbench"), (cl) => ({
            name: "t",
            commands: [{ id: "t.hide", title: "Hide", args: { app: { when: "viewItem == 'app' && running", current: "front", preferCurrent: true } }, run: ({ app: { id } }) => cl.alert(`hid ${id}`) }],
            sources: { "t.apps": { mode: "list", kinds: ["app"], pickers: ["root"], rows: () => [app("Mail", true), app("Code", false)] } },
            context: { front: () => app("Brave", true) },
            keybindings: [{ key: "ctrl+alt+h", command: "t.hide", global: true }],
        })])
        const { host, kernel } = made
        for (const [query, said] of [["Code", "Hide does not work on Code now"], ["Mail", "hid Mail"]]) {
            host.alerts.length = 0
            await open(made, query)
            kernel.press("ctrl+alt+h")
            await wait()
            assert.deepEqual(host.alerts, [said])
            kernel.hide()
            await wait()
        }
        host.alerts.length = 0
        kernel.press("ctrl+alt+h")
        await wait()
        assert.deepEqual(host.alerts, ["hid Brave"])
    })

    for (const [when, before] of [["at once", async () => {}], ["later", wait]]) {
        it(`shows a question over a list that stays open, asked ${when}, and the list comes back`, async () => {
            const made = world((ran, cl) => [{ id: "t.ask", title: "Ask Me", after: "stay", run: async () => { if (when === "later") await before(); ran.push(await cl.executeCommand("quickOpen.input", { placeholder: "Name?" })) } }])
            const { host, ran } = made
            for (const answer of ["Ann", null]) {
                await open(made, "Ask Me")
                await host.pick(0)
                await wait()
                await wait()
                assert.equal(host.view.placeholder, "Name?")
                if (answer) { await host.type(answer); await host.pick(answer) } else await host.escape()
                await wait()
                assert.equal(host.view.query, "Ask Me")
                await host.escape()
                await wait()
                assert.equal(host.visible, false)
            }
            assert.deepEqual(ran, ["Ann", undefined])
        })
    }

    it("says what went wrong in the code that asks, and keeps the list", async () => {
        const broken = () => { throw new Error("broken") }
        const made = world((ran) => [
            { id: "t.confirm", title: "Bad Confirm", confirm: broken, run: () => ran.push("confirm") },
            { id: "t.options", title: "Bad Options", args: { one: { options: broken } }, run: () => ran.push("options") },
            { id: "t.late", title: "Bad Late", args: { one: { options: async () => broken() } }, run: () => ran.push("late") },
        ])
        const { host, kernel, ran } = made
        for (const title of ["Bad Confirm", "Bad Options", "Bad Late"]) {
            host.alerts.length = 0
            await open(made, title)
            await host.pick(0)
            await wait()
            assert.deepEqual(host.alerts, [`Could not run ${title}: broken`])
            assert.equal(kernel.hide() ?? host.visible, false)
            await wait()
        }
        assert.deepEqual(ran, [])
    })

    it("shows a mistake in the check of a text under the field", async () => {
        const made = world((ran) => [{ id: "t.check", title: "Check", args: { one: { text: true, validate: () => { throw new Error("broken") } } }, run: () => ran.push(1) }])
        const { host, kernel, ran } = made
        kernel.executeCommand("t.check")
        await wait()
        await host.type("x")
        assert.equal(host.view.rows[0].description, "Could not check this: broken")
        await host.pick(0)
        await wait()
        assert.deepEqual(ran, [])
    })
})
