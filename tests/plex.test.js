"use strict"

const assert = require("node:assert/strict")
const { describe, it } = require("node:test")
const { setup, tick, plugin } = require("./fakehost.js")

const ADDRESS = "http://plex.example:32400"
const house = { type: "show", ratingKey: "10", title: "House", year: 2004 }
const cards = { type: "show", ratingKey: "20", title: "House of Cards", year: 2013 }
const film = { type: "movie", ratingKey: "30", title: "Inception", year: 2010 }
const page = (id) => `https://app.plex.tv/desktop/#!/server/abc/details?key=%2Flibrary%2Fmetadata%2F${id}`

describe("plex", () => {
    // Answers as a Plex server does; `found` is its search, `next` the episode that comes next.
    function world({ found = [], next = undefined, status = 200, token = "t0k", settings = {} } = {}) {
        const opened = []
        const browser = () => ({ name: "browser", commands: [{ id: "browser.open", title: "Open", palette: false, run: ({ page: { url } }) => { opened.push(url) } }] })
        const made = setup([plugin("workbench"), browser, plugin("plex")], { settings: JSON.stringify({ "plex.enabled": true, "plex.address": `${ADDRESS}/`, ...settings }) })
        assert.deepEqual(made.problems, [])
        const asked = []
        const hits = (path, type) => found.filter((each) => each.type === type && (!each.only || path.includes(`query=${each.only}&`)))
        made.host.answers = (program, args, options) => {
            if (program === "/usr/bin/security") return token ? { stdout: `${token}\n` } : { code: 44 }
            if (program !== "/usr/bin/curl") return null
            const path = /url = "http:\/\/plex\.example:32400(.*)"/.exec(options.input)[1]
            asked.push({ path, args, input: options.input })
            const content = path.startsWith("/hubs/search") ? { Hub: [{ type: "actor", Metadata: [{ title: "Hugh Laurie" }] }, { type: "show", Metadata: hits(path, "show") }, { type: "movie", Metadata: hits(path, "movie") }] }
                : path === "/identity" ? { machineIdentifier: "abc" } : { Metadata: [{ ...house, ...(next ? { OnDeck: { Metadata: next } } : {}) }] }
            return { stdout: `${JSON.stringify({ MediaContainer: content })}\n${status}` }
        }
        const watch = async (title) => { const done = made.kernel.executeCommand("plex.watch", { title }); for (let i = 0; i < 12; i++) await tick(); return done }
        return Object.assign(made, { opened, asked, watch })
    }

    it("opens the next episode of the series with this name", async () => {
        const made = world({ found: [cards, house], next: { ratingKey: "15", parentIndex: 3, index: 5 } })
        await made.watch("house")
        assert.deepEqual([made.opened, made.host.alerts], [[page(15)], ["House: season 3, episode 5"]])
        assert.deepEqual(made.asked.map(({ path }) => path), ["/hubs/search?query=house&limit=20", "/identity", "/library/metadata/10?includeOnDeck=1"])
    })

    it("opens a film, and a series without a next episode, at its own page", async () => {
        const made = world({ found: [film] })
        await made.watch("inception")
        assert.deepEqual(made.opened, [page(30)])
        const seen = world({ found: [house] })
        await seen.watch("Dr House")
        assert.deepEqual(seen.opened, [page(10)])
    })

    it("asks which one when several fit", async () => {
        const made = world({ found: [{ ...house, title: "Dr. House" }, cards, film] })
        made.watch("house")
        for (let i = 0; i < 12; i++) await tick()
        assert.deepEqual(made.host.view.rows.map((row) => row.label), ["Dr. House", "House of Cards"])
        await made.host.pick("House of Cards")
        for (let i = 0; i < 12; i++) await tick()
        assert.deepEqual(made.opened, [page(20)])
    })

    it("searches again with the last word when nothing fits", async () => {
        // The server finds House for "house" alone.
        const only = { ...house, only: "house" }
        const made = world({ found: [only, { ...cards, only: "house" }, { type: "show", ratingKey: "40", title: "Doctor Who" }] })
        await made.watch("Doctor House")
        assert.deepEqual(made.opened, [page(10)])
        assert.deepEqual(made.asked.filter(({ path }) => path.startsWith("/hubs")).length, 2)
        const german = world({ found: [{ ...house, title: "Dr. House" }, cards] })
        await german.watch("doctor house")
        assert.deepEqual(german.opened, [page(10)])
    })

    it("sends the token in curl's input only", async () => {
        const made = world({ found: [film] })
        await made.watch("inception")
        for (const { args, input } of made.asked) {
            assert.ok(!args.join(" ").includes("t0k"))
            assert.ok(input.includes('header = "X-Plex-Token: t0k"'))
            // An address such as file:/// reads nothing.
            assert.ok(input.includes('proto = "=http,https"'))
        }
    })

    it("says what is wrong", async () => {
        for (const [how, said] of [[{}, "Plex has nothing called “x”"], [{ status: 401 }, "Plex refused the token"], [{ status: 401, token: "" }, "Plex asks for a token: run Set Token…"],
            [{ status: 500 }, "Plex answered with the error 500"], [{ settings: { "plex.address": "" } }, "Set the address of Plex in the settings first"]]) {
            const made = world(how)
            await made.watch("x")
            assert.deepEqual([made.host.alerts, made.opened], [[said], []])
        }
    })
})
