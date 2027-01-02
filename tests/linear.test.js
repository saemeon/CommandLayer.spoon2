"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const KEY = "made-up-key"
const issue = (number, title, type, more = {}) => ({ id: `id-${number}`, identifier: `ENG-${number}`, title, url: `https://linear.app/acme/issue/ENG-${number}`, branchName: `kim/eng-${number}`, state: { name: type === "started" ? "In Progress" : "Done", type }, team: { name: "Engine" }, project: null, ...more })
const MINE = { data: { viewer: { assignedIssues: { nodes: [issue(1, "Fix the login", "started"), issue(2, "Write the notes", "started", { project: { name: "Release" } })] } } } }
const FOUND = { data: { searchIssues: { nodes: [issue(3, "Old login", "completed")] } } }

function world({ token = KEY, answer } = {}) {
    const requests = []
    const opened = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("linear")], { settings: JSON.stringify({ "linear.enabled": true }) })
    if (token) made.host.kept.set("linear.token", token)
    made.host.open = async (target) => { opened.push(...[target].flat()); return { code: 0, stdout: "", stderr: "" } }
    made.host.answers = (program, args, options) => {
        if (program !== "/usr/bin/curl") return undefined
        const data = JSON.parse(/^data-raw = "(.*)"$/m.exec(options.input)?.[1].replace(/\\(.)/g, "$1") ?? "null")
        requests.push({ args, input: options.input, data })
        const [status, body] = answer ?? [200, data.variables.term ? FOUND : MINE]
        return { stdout: `${JSON.stringify(body)}\n${status}` }
    }
    const settle = async () => { for (let turn = 0; turn < 20; turn++) await tick() }
    const open = async (query = "") => { made.kernel.enter({ query: `linear ${query}` }); await settle() }
    return { ...made, requests, opened, open, settle }
}

describe("linear", () => {
    it("is off by default", () => {
        assert.ok(!setup([plugin("linear")]).kernel.getCommands().some((command) => command.id.startsWith("linear.")))
    })

    it("lists the open issues of the person, with the key as Linear wants it", async () => {
        const made = world()
        assert.deepEqual(made.problems, [])
        await made.open()
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Fix the login", "ENG-1 · In Progress · Engine"], ["Write the notes", "ENG-2 · In Progress · Release"]])
        const [{ args, input, data }] = made.requests
        assert.match(data.query, /assignedIssues\(.*nin: \["completed", "canceled", "duplicate"\]/)
        assert.match(input, new RegExp(`^header = "Authorization: ${KEY}"$`, "m"))
        assert.ok(!args.join(" ").includes(KEY))
    })

    it("searches all issues for a text, which is no part of the query's code", async () => {
        const made = world()
        await made.open('lo"gin ')
        assert.deepEqual(made.host.labels(), ["Old login"])
        assert.equal(made.requests[0].data.variables.term, 'lo"gin')
        assert.ok(!made.requests[0].data.query.includes("gin"))
    })

    it("opens an issue, and starts a new one with its title", async () => {
        const made = world()
        await made.open()
        await made.host.pick("Fix the login")
        await made.settle()
        made.kernel.executeCommand("linear.newIssue", { query: "Tea & cake" })
        await made.settle()
        assert.deepEqual(made.opened, ["https://linear.app/acme/issue/ENG-1", "https://linear.new?title=Tea%20%26%20cake"])
    })

    it("asks for a key when there is none, or Linear refuses it", async () => {
        const refused = [401, { errors: [{ message: "Authentication required, not authenticated", extensions: { code: "AUTHENTICATION_ERROR" } }] }]
        for (const [options, reason] of /** @type {[any, string]} */ ([[{ token: "" }, "Linear: no token is set"], [{ answer: refused }, "Linear: the token is refused"]])) {
            const made = world(options)
            await made.open()
            assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description]), [["Set Token…", reason]])
        }
    })

    it("says what else is wrong, also when the status is 200", async () => {
        const made = world({ answer: [200, { data: null, errors: [{ message: "Internal", extensions: { userPresentableMessage: "The search is too long" } }] }] })
        await made.open()
        assert.deepEqual(made.host.labels(), ["Linear: The search is too long"])
        const busy = world({ answer: [400, { errors: [{ message: "x", extensions: { code: "RATELIMITED" } }] }] })
        await busy.open()
        assert.deepEqual(busy.host.labels(), ["Linear: too many requests, try again in a minute"])
    })
})
