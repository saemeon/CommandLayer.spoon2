"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { home } = require("../tools/generate-home.js")
const { latest } = require("../tools/generate-news.js")
const { site } = require("../tools/generate-site.js")

const README = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8")

describe("the home page", () => {
    const page = site({ windows: [{ title: "Halves", svg: "<svg/>" }] })["index.html"]
    const main = /<main>([\s\S]*)<\/main>/.exec(page)?.[1] ?? ""

    it("has its chapters in this order", () => {
        assert.deepEqual([...main.matchAll(/<h2 id="[^"]+">(.*?)<\/h2>/g)].map(([, title]) => title.replace("&#39;", "'")),
            ["What it does", "What do you want to do?", "Quick start", "Make it yours", "How it works", "Coming from another tool", "What's new", "About"])
        assert.ok(main.indexOf('class="buttons"') < main.indexOf("assets/launcher.gif") && main.indexOf("assets/launcher.gif") < main.indexOf('class="shots"'))
    })

    it("has extensions, recipes, tools and news from where they are", () => {
        assert.match(main, /<a class="shot" href="plugin-windows\.html"><strong>Windows<\/strong><span>[^<]{20,}<\/span><img src="example-windows-1\.svg"/)
        assert.ok([...main.matchAll(/class="shot"/g)].length >= 5)
        assert.equal([...main.matchAll(/href="use-recipes\.html#/g)].length, 6)
        assert.deepEqual([...main.matchAll(/href="start-coming-from\.html#([\w-]+)"/g)].map(([, name]) => name), ["raycast", "alfred", "spotlight", "vs-code"])
        const news = /id="what[^"]*new">[\s\S]*?<ul>([\s\S]*?)<\/ul>/.exec(main)?.[1] ?? ""
        assert.equal([...news.matchAll(/<li>/g)].length, 3)
    })

    it("has the steps and the warning together, and leaves out what only the README has", () => {
        const start = /id="quick-start">([\s\S]*?)<h2/.exec(main)?.[1] ?? ""
        assert.match(start, /hs\.spoons|hljs/)
        assert.match(start, /<\/ol>\s*<blockquote class="warning">/)
        assert.ok(!main.includes("First keys") && !main.includes("The same pages on GitHub"))
    })

    it("loads the launcher to try only when someone starts it", () => {
        assert.match(main, /<p id="try" hidden><button type="button">Try it here<\/button>[^<]*demo[^<]*made-up/)
        assert.ok(!page.includes("demo.js"))
        // Nothing comes from another server.
        assert.deepEqual([...page.matchAll(/<(?:script|link|img)[^>]+(?:src|href)="(https?:[^"]+)"/g)], [])
    })

    it("says which chapter the README no longer has", () => {
        assert.throws(() => home(README.replace("## Make it yours", "## Change it"), { cards: [], news: "", links: [] }), /no chapter "Make it yours"/)
    })
})

describe("the latest changes", () => {
    it("are the newest, and of one day those with something new first", () => {
        const plugin = (name, ...changes) => ({ name: name.toLowerCase(), displayName: name, source: { changes: changes.map(([version, date]) => ({ version, date, text: `See [it](${name.toLowerCase()}.md).` })) } })
        const text = latest([plugin("Apps", ["0.1.1", "2027-01-02"]), plugin("Files", ["0.2.0", "2027-01-02"], ["0.1.0", "2026-12-01"]), plugin("Git", ["0.3.0", "2027-01-01"])], 3)
        assert.deepEqual([...text.matchAll(/\*\*\[(\w+)\]/g)].map(([, name]) => name), ["Files", "Apps", "Git"])
        assert.match(text, /^- \*\*\[Files\]\(plugins\/files\.md\)\*\*, 2 January 2027: See \[it\]\(plugins\/files\.md\)\.$/m)
    })
})
