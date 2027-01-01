"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const command = (id, title, more = {}) => ({ id, title, run() {}, ...more })
const mail = () => ({
    name: "mail", context: { mailInstalled: () => false },
    commands: [
        command("mail.add", "Add Task ${query}", { category: "Mail", keywords: ["new"], args: { query: { text: true } } }),
        command("mail.new", "New Note ${query}", { category: "Mail", args: { query: { text: true } } }),
        command("mail.news", "Newsletter", { category: "Mail" }),
        command("mail.hidden", "New Secret", { palette: false }),
        command("mail.off", "New Account", { when: "mailInstalled" }),
        { id: "mail.untitled", keywords: ["new"], run() {} },
    ],
})

async function list(plugins, settings) {
    const made = setup([plugin("workbench"), plugin("help"), plugin("new"), ...plugins], { settings })
    assert.deepEqual(made.problems, [])
    made.kernel.enter({ query: "new " })
    await tick()
    return made
}

describe("the list of new things", () => {
    it("has the commands that say they make something new, and no other", async () => {
        const { host } = await list([mail])
        assert.deepEqual(host.view.rows.map(({ label, description }) => [label, description]), [["New Note …", "Mail"], ["Add Task …", "Mail"]])
    })

    it("runs the one that is picked, which asks for what it needs", async () => {
        const made = []
        const notes = () => ({ name: "notes", commands: [{ id: "notes.make", title: "New Note ${query}", args: { query: { text: true, placeholder: "What" } }, run: ({ query }) => { made.push(query) } }] })
        const { host } = await list([notes])
        await host.pick("New Note …")
        assert.equal(host.view.placeholder, "What")
        await host.type("milk")
        await host.pick("milk")
        assert.deepEqual(made, ["milk"])
    })

    it("leaves out what the person switched off, and is found by typing its name", async () => {
        const { host, kernel } = await list([mail], '{ "quickOpen.without": ["mail.new"] }')
        assert.deepEqual(host.labels(), ["Add Task …"])
        await host.escape()
        kernel.enter({ query: "new" })
        await tick()
        assert.ok(host.labels().includes("New"), host.labels().join())
    })

    it("has the new things of the shipped plugins", async () => {
        const names = ["files", "notes", "obsidian", "todoist", "linear", "calendar", "browser"]
        const { host } = await list(names.map(plugin), JSON.stringify(Object.fromEntries(names.map((name) => [`${name}.enabled`, true]))))
        const ids = host.view.rows.map(({ id }) => id)
        for (const id of ["files.newFile", "files.newFolder", "notes.newNote", "obsidian.newNote", "todoist.addTask", "linear.newIssue", "calendar.addReminder", "browser.newTab"]) assert.ok(ids.includes(id), `${id}: ${ids}`)
    })
})
