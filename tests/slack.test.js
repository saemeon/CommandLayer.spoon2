"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { plain } = require("../CommandLayer.spoon2/plugins/slack.js")

const TOKEN = "made-up-token"
const ANSWERS = {
    "auth.test": () => ({ ok: true, team_id: "T1" }),
    "users.conversations": ({ cursor }) => cursor
        ? { ok: true, channels: [{ id: "C2", name: "board", is_private: true }] }
        : { ok: true, channels: [{ id: "C1", name: "general", is_private: false }], response_metadata: { next_cursor: "more=" } },
    "users.list": () => ({ ok: true, members: [
        { id: "U00000001", name: "kim", profile: { real_name: "Kim Poe", display_name: "kimmy" } }, { id: "U00000002", name: "left", deleted: true, profile: {} },
        { id: "U00000003", name: "bot", is_bot: true, profile: {} }, { id: "USLACKBOT", name: "slackbot", profile: { real_name: "Slackbot" } },
    ] }),
    "search.messages": () => ({ ok: true, messages: { matches: [
        { text: "See <https://example.com|the plan> &amp; ask <@U00000001>", user: "U00000001", username: "kim", channel: { id: "C1", name: "general" }, permalink: "https://acme.slack.com/archives/C1/p1", ts: "1798700000.0001" },
        { text: "Lunch?", username: "kim", channel: { id: "D1", name: "U00000001" }, permalink: "https://acme.slack.com/archives/D1/p2", ts: "1798700000.0002" },
    ] } }),
}

function world({ token = TOKEN, answers = {} } = {}) {
    const requests = []
    const opened = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("slack")], { settings: JSON.stringify({ "slack.enabled": true }) })
    if (token) made.host.kept.set("slack.token", token)
    made.host.open = async (target) => { opened.push(...[target].flat()); return { code: 0, stdout: "", stderr: "" } }
    made.host.answers = (program, args, options) => {
        if (program !== "/usr/bin/curl") return undefined
        const url = new URL(/^url = "(.*)"$/m.exec(options.input)?.[1] ?? "")
        const method = url.pathname.split("/").pop() ?? ""
        const parameters = Object.fromEntries(url.searchParams)
        requests.push([method, parameters])
        return { stdout: `${JSON.stringify({ ...ANSWERS, ...answers }[method](parameters))}\n200` }
    }
    const settle = async () => { for (let turn = 0; turn < 40; turn++) await tick() }
    const open = async (query = "") => { made.kernel.hide(); made.kernel.enter({ query: `slack ${query}` }); await settle() }
    return { ...made, requests, opened, open, settle }
}

describe("slack", () => {
    it("is off by default", () => {
        assert.ok(!setup([plugin("slack")]).kernel.getCommands().some((command) => command.id.startsWith("slack.")))
    })

    it("lists all pages of channels, and the people without bots and those who left", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        await made.open()
        assert.deepEqual(made.host.labels().sort(), ["Kim Poe", "board", "general"])
        assert.deepEqual(made.requests.filter(([method]) => method === "users.conversations").map(([, { cursor }]) => cursor), [undefined, "more="])
    })

    it("reads the list again only after an hour", async () => {
        const made = world()
        await made.open()
        const first = made.requests.length
        await made.open()
        assert.equal(made.requests.length, first)
        made.host.time += 61 * 60 * 1000
        await made.open()
        assert.equal(made.requests.length, 2 * first)
    })

    it("opens a channel and a person in Slack's app", async () => {
        const made = world()
        for (const label of ["general", "Kim Poe"]) { await made.open(); await made.host.pick(label); await made.settle() }
        assert.deepEqual(made.opened, ["slack://channel?team=T1&id=C1", "slack://user?team=T1&id=U00000001"])
    })

    it("searches messages under a prefix of its own, and only there", async () => {
        const made = world()
        await made.open("general")
        assert.ok(!made.requests.some(([method]) => method === "search.messages"))
        await made.open("search the plan")
        assert.deepEqual(made.requests.at(-1), ["search.messages", { query: "the plan", count: "30", sort: "timestamp" }])
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description.split(" · ").slice(0, 2).join(" · ")]), [["See the plan & ask @Kim Poe", "Kim Poe · #general"], ["Lunch?", "kim · Direct message"]])
        await made.host.pick("Lunch?")
        await made.settle()
        assert.deepEqual(made.opened, ["https://acme.slack.com/archives/D1/p2"])
    })

    it("asks for a token when there is none, or Slack refuses it", async () => {
        const refused = { answers: { "auth.test": () => ({ ok: false, error: "invalid_auth" }) } }
        for (const [options, reason] of /** @type {[any, string]} */ ([[{ token: "" }, "Slack: no token is set"], [refused, "Slack: the token is refused"]])) {
            const made = world(options)
            await made.open()
            assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Set Token…", reason]])
        }
    })

    it("names a permission that the token lacks", async () => {
        const made = world({ answers: { "search.messages": () => ({ ok: false, error: "missing_scope", needed: "search:read" }) } })
        await made.open("search plan")
        assert.deepEqual(made.host.labels(), ["Slack: the token lacks the permission search:read"])
    })

    it("shows a message as a person reads it", () => {
        assert.equal(plain("<!here> <#C1|general>\n<https://a.example> 1 &lt; 2 &amp;amp; <@U9>"), "@here #general https://a.example 1 < 2 &amp; @someone")
    })
})
