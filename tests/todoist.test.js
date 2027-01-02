"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { curlConfig } = require("../CommandLayer.spoon2/lib/account.js")

const TOKEN = "made-up-token"
const NOON = new Date(2026, 11, 31, 12).getTime()
const task = (id, content, date, more = {}) => ({ id, content, project_id: "p1", priority: 1, due: date && { date, string: "today", is_recurring: false }, ...more })
const TASKS = [
    task("a", "Read [the paper](https://example.com/paper)", "2026-12-31"),
    task("b", "Call the office", "2026-12-31T15:30:00", { priority: 4 }),
    task("c", "Water the plants", "2026-12-28", { project_id: "gone" }),
]

/** Made-up answers, by what is in the request. */
function world({ settings = {}, token = TOKEN, answers = {}, code = 0 } = {}) {
    const requests = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("todoist")], { settings: JSON.stringify({ "todoist.enabled": true, ...settings }) })
    made.host.time = NOON
    if (token) made.host.kept.set("todoist.token", token)
    const opened = []
    made.host.open = async (target) => { opened.push(...[target].flat()); return { code: 0, stdout: "", stderr: "" } }
    made.host.answers = (program, args, options) => {
        if (program !== "/usr/bin/curl") return undefined
        requests.push({ args, input: options.input })
        const url = /^url = "(.*)"$/m.exec(options.input)?.[1] ?? ""
        const found = Object.entries({ "/tasks/filter": [200, { results: TASKS, next_cursor: null }], "/projects": [200, { results: [{ id: "p1", name: "Work" }], next_cursor: null }], ...answers }).find(([part]) => url.includes(part))
        const [status, body] = typeof found?.[1] === "function" ? found[1](url) : found?.[1] ?? [404, { error: "Not found" }]
        return { code, stdout: `${body === null ? "" : JSON.stringify(body)}\n${status}` }
    }
    const settle = async () => { for (let turn = 0; turn < 20; turn++) await tick() }
    const open = async () => { made.kernel.enter({ query: "todoist " }); await settle() }
    return { ...made, requests, opened, open, settle }
}

describe("todoist", () => {
    it("is off by default", () => {
        assert.ok(!setup([plugin("todoist")]).kernel.getCommands().some((command) => command.id.startsWith("todoist.")))
    })

    it("lists what is overdue and due today, with project and date", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        await made.open()
        assert.deepEqual(made.host.view.rows.map((row) => [row.section, row.label, row.description]), [
            ["Overdue", "Water the plants", "2026-12-28"], ["Today", "Call the office", "Work · Today 15:30"], ["Today", "Read the paper", "Work · Today"],
        ])
        assert.match(made.requests[0].input, /^url = "https:\/\/api\.todoist\.com\/api\/v1\/tasks\/filter\?query=today%20%7C%20overdue&limit=200"$/m)
    })

    it("gives the token to curl in its input only, with a time limit", async () => {
        const made = world()
        await made.open()
        for (const { args, input } of made.requests) {
            assert.deepEqual(args, ["--disable", "--silent", "--globoff", "--config", "-"])
            assert.match(input, new RegExp(`^header = "Authorization: Bearer ${TOKEN}"$`, "m"))
            assert.match(input, /^max-time = "15"$/m)
        }
        assert.ok(!JSON.stringify([made.host.logs, made.host.alerts, made.host.view]).includes(TOKEN))
    })

    it("reads every page", async () => {
        const page = (url) => [200, url.includes("cursor=n%2F2") ? { results: [TASKS[0]], next_cursor: null } : { results: [TASKS[1]], next_cursor: "n/2" }]
        const made = world({ answers: { "/tasks/filter": page } })
        await made.open()
        assert.deepEqual(made.host.labels(), ["Call the office", "Read the paper"])
    })

    it("completes a task, and the list is read again", async () => {
        let isDone = false
        const made = world({ answers: {
            "/tasks/c/close": () => { isDone = true; return [204, null] },
            "/tasks/filter": () => [200, { results: isDone ? TASKS.slice(0, 2) : TASKS, next_cursor: null }],
        } })
        await made.open()
        made.host.highlight("Water the plants")
        made.kernel.press("cmd+k")
        await made.settle()
        await made.host.pick("Complete")
        await made.settle()
        assert.match(made.requests.find(({ input }) => input.includes("/close")).input, /^request = "POST"$/m)
        assert.deepEqual([made.host.alerts, made.host.visible, made.host.labels()], [["Completed: Water the plants"], true, ["Call the office", "Read the paper"]])
    })

    it("opens a task in the browser, or in the app", async () => {
        for (const [openIn, target] of [["browser", "https://app.todoist.com/app/task/c"], ["app", "todoist://task?id=c"]]) {
            const made = world({ settings: { "todoist.openIn": openIn } })
            await made.open()
            await made.host.pick("Water the plants")
            await made.settle()
            assert.deepEqual(made.opened, [target])
        }
    })

    it("adds a task with Todoist's quick add, whatever is in the text", async () => {
        const made = world({ answers: { "/tasks/quick": [200, { content: "Say \"hi\"", due: { string: "tomorrow" } }] } })
        await made.kernel.executeCommand("todoist.addTask", { query: 'Say "hi" \\ tomorrow #Work' })
        const sent = /^data-raw = "(.*)"$/m.exec(made.requests[0].input)?.[1].replace(/\\(.)/g, "$1")
        assert.deepEqual(JSON.parse(sent), { text: 'Say "hi" \\ tomorrow #Work' })
        assert.deepEqual(made.host.alerts, ['Added: Say "hi" · tomorrow'])
    })

    it("asks for a token when there is none, or Todoist refuses it", async () => {
        const refused = { "/tasks/filter": [401, { error: "Unauthorized" }], "/projects": [401, { error: "Unauthorized" }] }
        for (const [options, reason] of /** @type {[any, string]} */ ([[{ token: "" }, "Todoist: no token is set"], [{ answers: refused }, "Todoist: the token is refused"]])) {
            const made = world(options)
            await made.open()
            assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Set Token…", reason]])
            await made.host.pick("Set Token…")
            assert.equal(made.host.asked.key, "todoist.token")
        }
        const none = world({ token: "" })
        await none.kernel.executeCommand("todoist.addTask", { query: "Tea" })
        assert.deepEqual([none.requests, none.host.alerts], [[], ["Todoist: no token is set"]])
    })

    it("says what else went wrong", async () => {
        const failing = (status, body) => ({ answers: { "/tasks/filter": [status, body], "/projects": [status, body] } })
        for (const [options, label] of /** @type {[any, string]} */ ([
            [{ code: 6 }, "Todoist: no connection"], [{ code: 28 }, "Todoist: no answer in time"], [{ code: 60 }, "Todoist: curl ended with 60"],
            [failing(429, null), "Todoist: too many requests, try again in a minute"], [failing(400, { error: "Bad filter" }), "Todoist: Bad filter"], [failing(503, null), "Todoist: it answered with 503"],
        ])) {
            const made = world(options)
            await made.open()
            assert.deepEqual(made.host.labels(), [label])
            assert.equal(made.host.view.rows[0].enabled, false)
        }
    })

    it("reads the three forms of a date", () => {
        const { dueAt } = plugin("todoist")
        const utc = new Date("2026-12-31T10:05:00Z")
        assert.deepEqual(dueAt("2026-12-31"), { day: "2026-12-31", time: "" })
        assert.deepEqual(dueAt("2026-12-31T09:05:00"), { day: "2026-12-31", time: "09:05" })
        assert.equal(dueAt("2026-12-31T10:05:00Z").time, `${String(utc.getHours()).padStart(2, "0")}:${String(utc.getMinutes()).padStart(2, "0")}`)
    })
})

describe("the input for curl", () => {
    it("lets no value add an option", () => {
        assert.equal(curlConfig([["header", 'a"\nurl = "b']]), 'header = "a\\"url = \\"b"')
    })
})
