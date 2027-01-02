"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { readList, joinsWith, communitySpoons } = require("../tools/lib/spoons.js")
const { site } = require("../tools/generate-site.js")

// In the form of the real README of awesome-hs2, with made-up Spoons.
const LIST = `# Awesome
- [About](#about)
## Windows & Displays

- [Tiler](https://github.com/anna/spoons/tree/HEAD/Spoons/Tiler.spoon2) - Puts windows \`side\` by [side](https://x.example). From \`anna/spoons\`.
- [Dots](https://github.com/ben/Dots.spoon2) - Draws <b>dots</b>.
- [Evil](https://evil.example/a/b) - Is elsewhere.
- [Script](javascript:alert(1)) - Is no page.
`
const FILES = {
    "https://raw.githubusercontent.com/hugoh/awesome-hs2/main/README.md": LIST,
    "https://raw.githubusercontent.com/anna/spoons/HEAD/Spoons/Tiler.spoon2/spoon.json": '{ "author": "Anna <anna@x.example>", "version": "1.2.0" }',
    "https://raw.githubusercontent.com/anna/spoons/HEAD/Spoons/Tiler.spoon2/init.js": 'throw new Error("it is never run")\nmodule.exports = { bindings: { left() {}, right: { message: "Right", pressed() {} } } }',
    "https://raw.githubusercontent.com/ben/Dots.spoon2/HEAD/spoon.json": '{ "version": "0.0.0", "author": 3 }',
}
const get = async (url) => { if (!(url in FILES)) throw new Error("404"); return FILES[url] }

describe("the Spoons of others", () => {
    it("are read from the list of awesome-hs2, pages on GitHub only", () => {
        assert.deepEqual(readList(LIST).map(({ name, topic, description, files }) => [name, topic, description, files]), [
            ["Tiler", "Windows & Displays", "Puts windows side by side.", "https://raw.githubusercontent.com/anna/spoons/HEAD/Spoons/Tiler.spoon2/"],
            ["Dots", "Windows & Displays", "Draws <b>dots</b>.", "https://raw.githubusercontent.com/ben/Dots.spoon2/HEAD/"],
        ])
    })

    it("have the version and the author that they give, and their actions, without running them", async () => {
        const [tiler, dots] = await communitySpoons(get)
        assert.deepEqual([tiler.version, tiler.author, tiler.actions, tiler.hasPlugin], ["1.2.0", "Anna", 2, false])
        assert.deepEqual([dots.version, dots.author, dots.actions], ["", "ben", 0])
        assert.deepEqual(joinsWith("module.exports = { commandLayer: () => ({}) }"), { actions: 0, hasPlugin: true })
    })

    it("fail when the list has another form, so that no empty page looks right", async () => {
        await assert.rejects(communitySpoons(async () => "# Moved"), /form that is not known/)
    })

    it("have a card each, with their text as text", async () => {
        const page = site({}, await communitySpoons(get))["spoons.html"]
        assert.match(page, /href="https:\/\/github\.com\/anna\/spoons\/tree\/HEAD\/Spoons\/Tiler\.spoon2" target="_blank" rel="noopener" data-categories="In the launcher\|Windows &amp; Displays"/)
        assert.match(page, /by Anna · version 1\.2\.0 · 2 actions in the launcher/)
        assert.ok(page.includes("Draws &lt;b&gt;dots&lt;/b&gt;.") && !page.includes("<b>dots"))
    })
})
