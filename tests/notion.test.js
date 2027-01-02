"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const TOKEN = "made-up-token"
const text = (...parts) => parts.map((part) => ({ type: "text", plain_text: part }))
const page = (id, title, more = {}) => ({ object: "page", id, url: `https://app.notion.com/p/${id}`, last_edited_time: "2026-12-30T10:00:00.000Z", in_trash: false, properties: { Name: { id: "title", type: "title", title: title } }, ...more })
const RESULTS = [
    page("a", text("Bug ", "bash")),
    { object: "data_source", id: "b", url: "https://app.notion.com/p/b", title: text("Reading list"), last_edited_time: "2026-12-01T10:00:00.000Z", properties: {} },
    page("c", []), page("d", text("Old"), { in_trash: true }), { object: "page", id: "e" },
]

function world({ settings = {}, token = TOKEN, answer = [200, { object: "list", results: RESULTS }], code = 0 } = {}) {
    const requests = []
    const opened = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("notion")], { settings: JSON.stringify({ "notion.enabled": true, ...settings }) })
    if (token) made.host.kept.set("notion.token", token)
    made.host.open = async (target) => { opened.push(...[target].flat()); return { code: 0, stdout: "", stderr: "" } }
    made.host.answers = (program, args, options) => {
        if (program !== "/usr/bin/curl") return undefined
        requests.push({ args, input: options.input, data: JSON.parse(/^data-raw = "(.*)"$/m.exec(options.input)?.[1].replace(/\\(.)/g, "$1") ?? "null") })
        return { code, stdout: `${JSON.stringify(answer[1])}\n${answer[0]}` }
    }
    const settle = async () => { for (let turn = 0; turn < 20; turn++) await tick() }
    const open = async (query = "") => { made.kernel.enter({ query: `notion ${query}` }); await settle() }
    return { ...made, requests, opened, open, settle }
}

describe("notion", () => {
    it("is off by default", () => {
        assert.ok(!setup([plugin("notion")]).kernel.getCommands().some((command) => command.id.startsWith("notion.")))
    })

    it("finds pages and databases by title", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        await made.open("bug ")
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Bug bash", "Page · 2026-12-30"], ["Reading list", "Database · 2026-12-01"], ["Untitled", "Page · 2026-12-30"]])
        const [{ args, input, data }] = made.requests
        assert.deepEqual(data, { page_size: 25, query: "bug" })
        assert.match(input, /^url = "https:\/\/api\.notion\.com\/v1\/search"$/m)
        assert.match(input, /^header = "Notion-Version: 2026-12-01"$/m)
        assert.match(input, new RegExp(`^header = "Authorization: Bearer ${TOKEN}"$`, "m"))
        assert.ok(!args.join(" ").includes(TOKEN))
    })

    it("lists what was edited last while nothing is typed", async () => {
        const made = world()
        await made.open()
        assert.deepEqual(made.requests[0].data, { page_size: 25, sort: { timestamp: "last_edited_time", direction: "descending" } })
    })

    it("opens a page in the browser, or in the app", async () => {
        for (const [openIn, target] of [["browser", "https://app.notion.com/p/a"], ["app", "notion://app.notion.com/p/a"]]) {
            const made = world({ settings: { "notion.openIn": openIn } })
            await made.open("bug")
            await made.host.pick("Bug bash")
            await made.settle()
            assert.deepEqual(made.opened, [target])
        }
    })

    it("asks for a token when there is none, or Notion refuses it", async () => {
        const refused = { answer: [401, { object: "error", status: 401, code: "unauthorized", message: "API token is invalid." }] }
        for (const [options, reason] of /** @type {[any, string]} */ ([[{ token: "" }, "Notion: no token is set"], [refused, "Notion: the token is refused"]])) {
            const made = world(options)
            await made.open("bug")
            assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Set Token…", reason]])
            await made.host.pick("Set Token…")
            assert.equal(made.host.asked.key, "notion.token")
        }
    })

    it("says what else went wrong", async () => {
        for (const [options, label] of /** @type {[any, string]} */ ([
            [{ code: 6 }, "Notion: no connection"], [{ answer: [400, { object: "error", message: "body failed validation" }] }, "Notion: body failed validation"],
        ])) {
            const made = world(options)
            await made.open("bug")
            assert.deepEqual(made.host.labels(), [label])
        }
    })
})
