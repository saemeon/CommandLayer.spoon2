"use strict"

const fs = require("node:fs")
const path = require("node:path")
const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { parse, examplesIn, play, svgOf, writer, shippedExamples, spoonExamples } = require("../tools/lib/examples.js")
const { pictures, textsOf } = require("../tools/lib/pictures.js")
const { drawExamples, site } = require("../tools/generate-site.js")

const noWriter = !writer() && "the repository Spoons2 is not beside this one, nor in SPOONS2"
const last = async (name, text) => (await play(name, parse(text))).at(-1)

describe("the examples of the plugins", () => {
    it("are read from a code block, with a title and steps", () => {
        assert.deepEqual(examplesIn("Text.\n\n```launcher\n# A sum\ntype 1 + 1\npress return\n```\n\n```js\ntype no\n```\n"),
            [{ title: "A sum", steps: [{ does: "type", what: "1 + 1" }, { does: "press", what: "return" }] }])
        assert.throws(() => parse("click here"), /"click here" in an example must be/)
        assert.throws(() => parse("# Only a title"), /needs a step/)
        assert.throws(() => parse("result a.jpg\ntype a"), /is its last step/)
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
        await assert.rejects(play("git", parse("press cmd+j")), /the key "cmd\+j" does nothing here/)
        await assert.rejects(play("emoji", parse("type emoji & sym\npress return\ntype a")), /the launcher is closed/)
    })

    it("are drawn with an icon for each row, and are pictures on the website", { skip: noWriter }, async () => {
        const svg = svgOf([await last("git", "type checkout\npress return")], "Folders")
        assert.ok(svg.includes("<title>Folders</title>") && svg.includes(">website</text>") && svg.includes("<use "))
        const files = site(await drawExamples())
        assert.match(files["plugin-git.html"], /<img src="example-git-1\.svg" alt="[^"]+">/)
        assert.match(files["example-git-1.svg"], /^<svg /)
        // All of them are together on the page of the extensions, each with the page it is from.
        const all = Object.keys(files).filter((name) => /^example-.*\.svg$/.test(name))
        const shown = [...files["extensions.html"].matchAll(/<a class="shot" href="([^"]+)"[^>]*><strong>[^<]+<\/strong><span>[^<]+<\/span><img src="([^"]+)"/g)].map(([, page, picture]) => { assert.ok(files[page].includes(`<img src="${picture}"`), picture); return picture })
        assert.ok(all.length > 50)
        assert.deepEqual(shown.sort(), all.sort())
        assert.ok(files["extensions.html"].includes('data-view="pictures"') && !site()["extensions.html"].includes('data-view="pictures"'))
        // Without the pictures the steps are there as text.
        assert.match(site()["plugin-git.html"], /type checkout/)
    })

    it("show the commands on a row as a panel over the list", { skip: noWriter }, async () => {
        const views = await play("docker", parse("type docker containers\npress return\npress down\npress cmd+k"))
        // The second container has no page for a browser, so its logs come first.
        const { over, rows } = views.at(-1)
        assert.deepEqual([over.rows.map(({ label }) => label), over.selected, rows[0].label], [["website", "database", "cache", "old-website"], 1, "Show Logs"])
        assert.equal(views.at(-2).over, undefined)
        const svg = svgOf(views.slice(-1), "")
        assert.ok([">old-website</text>", ">Show Logs</text>"].every((text) => svg.includes(text)))
    })

    it("end with a picture of the result, once the launcher has closed", { skip: noWriter }, async () => {
        const run = (text) => play("apps", parse(text), { folder: "/pictures", services: { apps: { list: () => [{ name: "Notes", path: "/Applications/Notes.app" }] } } })
        await assert.rejects(run("type qu\nresult a.jpg"), /the launcher is still open/)
        const { ScreenEffects: [confetti] } = spoonExamples()
        const views = await play("spoons", confetti, confetti.made)
        assert.deepEqual(views.at(-2).rows[0].label, "ScreenEffects: Confetti")
        assert.deepEqual([views.at(-2).press, views.at(-1).seconds], ["↩ return", 3])
        assert.match(views.at(-1).result, /ScreenEffects\.spoon2\/pictures\/effects\/confetti\.jpg$/)
        const svg = svgOf(views, "Confetti")
        const step = views.length - 1
        assert.match(svg, new RegExp(`<g class="s${step}"><image width="[\\d.]+" height="[\\d.]+" href="data:image/jpeg;base64,[\\w+/=]+"/></g>\\n</svg>\\n$`))
        assert.ok(svg.includes(`.light>.s${step},.dark>.s${step}{display:none}`) && svg.includes(`@keyframes s${step}{`) && !svg.includes(`@keyframes s${step + 1}{`))
        assert.throws(() => svgOf([...views.slice(0, -1), { result: "/a.txt" }], ""), /must be a picture/)
    })

    it("and the pictures of a Spoon are on its page", { skip: noWriter }, async () => {
        const files = site(await drawExamples())
        const page = files["spoon-ScreenEffects.html"]
        assert.match(page, /<img src="example-spoon-ScreenEffects-1\.svg" alt="Confetti flies over the screen">/)
        const pictures = [...page.matchAll(/<img src="(spoon-ScreenEffects\/[^"]+)"/g)].map(([, name]) => name)
        assert.equal(pictures.length, 6)
        for (const name of pictures) assert.ok(Buffer.isBuffer(files[name]) && files[name].length > 1000, name)
    })

    it("have the warnings of GitHub as warnings", () => {
        const page = site()["automate-events.html"]
        assert.match(page, /<blockquote class="warning">\s*<p><strong>Warning<\/strong><\/p>/)
        assert.ok(!page.includes("[!WARNING]"))
    })
})

describe("the pictures of the README", () => {
    it("show what the launcher shows, or `npm run pictures` draws them again", { skip: noWriter }, async () => {
        const all = await pictures()
        for (const [name, { options }] of Object.entries(all)) {
            const kept = fs.readFileSync(path.join(__dirname, "..", "assets", name), "utf8")
            assert.deepEqual(textsOf(kept), textsOf(/** @type {any} */ (writer()).draw(options)), name)
            assert.ok(kept.includes("data:image/png;base64,"), `${name} has the icons of the Mac`)
        }
        assert.ok(textsOf(fs.readFileSync(path.join(__dirname, "..", "assets/theme-amber.svg"), "utf8")).includes("weather-app"))
    })

    it("are each in the README", () => {
        const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8")
        const used = [...readme.matchAll(/assets\/([\w-]+\.\w+)/g)].map(([, name]) => name)
        assert.deepEqual([...new Set(used)].sort(), fs.readdirSync(path.join(__dirname, "..", "assets")).filter((name) => !name.startsWith(".")).sort())
    })
})
