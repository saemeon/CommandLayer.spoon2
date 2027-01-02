"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { parse, examplesIn, play, svgOf, writer, shippedExamples } = require("../tools/lib/examples.js")
const { drawExamples, site } = require("../tools/generate-site.js")

const noWriter = !writer() && "the repository Spoons2 is not beside this one, nor in SPOONS2"
const last = async (name, text) => (await play(name, parse(text))).at(-1)

describe("the examples of the plugins", () => {
    it("are read from a code block, with a title and steps", () => {
        assert.deepEqual(examplesIn("Text.\n\n```launcher\n# A sum\ntype 1 + 1\npress return\n```\n\n```js\ntype no\n```\n"),
            [{ title: "A sum", steps: [{ does: "type", what: "1 + 1" }, { does: "press", what: "return" }] }])
        assert.throws(() => parse("click here"), /"click here" in an example must be/)
        assert.throws(() => parse("# Only a title"), /needs a step/)
    })

    it("each end with a list that has rows", async () => {
        const all = Object.entries(shippedExamples())
        assert.ok(all.length >= 3)
        for (const [name, examples] of all) for (const example of examples) {
            assert.ok(example.title, `${name}: an example needs a title, for those who cannot see the picture`)
            const views = await play(name, example)
            assert.ok(views.at(-1).rows.length, name)
        }
    })

    it("show what the launcher shows", async () => {
        assert.deepEqual((await last("git", "type checkout\npress return\npress return\npress down")).rows.map(({ label }) => label), ["main", "new-search", "dark-mode", "fix-links"])
        const emoji = await last("emoji", "type emoji\npress return\ntype congrats")
        assert.deepEqual((await play("git", parse("type checkout\npress return\npress down"))).slice(-3).map(({ press }) => press), ["↩ return", "↓", undefined])
        assert.deepEqual([emoji.layout, emoji.text, emoji.rows.map(({ icon }) => icon.glyph).sort()], ["grid", "congrats", ["🎉", "🏆", "🥳"].sort()])
    })

    it("say what is wrong with a step", async () => {
        await assert.rejects(play("git", parse("press cmd+0")), /the key "cmd\+0" does nothing here/)
        await assert.rejects(play("emoji", parse("type emoji & sym\npress return\ntype a")), /the launcher is closed/)
    })

    it("are drawn with an icon for each row, and are pictures on the website", { skip: noWriter }, async () => {
        const svg = svgOf([await last("git", "type checkout\npress return")], "Folders")
        assert.ok(svg.includes("<title>Folders</title>") && svg.includes(">website</text>") && svg.includes("<use "))
        const files = site(await drawExamples())
        assert.match(files["plugin-git.html"], /<img src="example-git-1\.svg" alt="[^"]+">/)
        assert.match(files["example-git-1.svg"], /^<svg /)
        // Without the pictures the steps are there as text.
        assert.match(site()["plugin-git.html"], /type checkout/)
    })

    it("have the warnings of GitHub as warnings", () => {
        const page = site()["automate-events.html"]
        assert.match(page, /<blockquote class="warning">\s*<p><strong>Warning<\/strong><\/p>/)
        assert.ok(!page.includes("[!WARNING]"))
    })
})
