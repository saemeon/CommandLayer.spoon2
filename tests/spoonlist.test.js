"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { readList, joinsWith, communitySpoons } = require("../tools/lib/spoons.js")
const { site } = require("../tools/generate-site.js")

// In the form of the real README of awesome-hs2, with made-up Spoons.
const LIST = `# Awesome
- [About](#about)
## Windows & Displays

- [Tiler](https://github.com/anna/spoons/tree/HEAD/Spoons/Tiler.spoon2) - Puts <i>windows</i> \`side\` by [side](https://x.example). From \`anna/spoons\`.
- [Dots](https://github.com/ben/Dots.spoon2) - Draws <b>dots</b>.
- [Caffeine](https://github.com/cleo/spoons/tree/HEAD/Caffeine.spoon2) - Keeps awake.
- [Evil](https://evil.example/a/b) - Is elsewhere.
- [Script](javascript:alert(1)) - Is no page.
`
const FILES = {
    "https://raw.githubusercontent.com/hugoh/awesome-hs2/main/README.md": LIST,
    "https://raw.githubusercontent.com/anna/spoons/HEAD/Spoons/Tiler.spoon2/spoon.json": '{ "author": "Anna <anna@x.example>", "version": "1.2.0" }',
    "https://raw.githubusercontent.com/anna/spoons/HEAD/Spoons/Tiler.spoon2/init.js": 'throw new Error("it is never run")\nmodule.exports = { bindings: { leftHalf() {}, right: { message: "Right", pressed() {} } } }',
    "https://api.github.com/search/repositories?q=topic:hammerspoon2-spoon&per_page=100": '{ "items": [{ "full_name": "Anna/Spoons", "stargazers_count": 12 }] }',
    "https://api.github.com/repos/ben/dots.spoon2": '{ "stargazers_count": 3 }',
    "https://raw.githubusercontent.com/ben/Dots.spoon2/HEAD/spoon.json": '{ "version": "0.0.0", "author": 3 }',
}
const IN_CAFFEINE = "https://raw.githubusercontent.com/cleo/spoons/HEAD/Caffeine.spoon2/"
FILES[`${IN_CAFFEINE}init.js`] = 'const layer = require("./commandlayer.js")\nmodule.exports = { commandLayer: (cl) => layer(cl), bindings: { toggle() {} } }'
FILES[`${IN_CAFFEINE}commandlayer.js`] = `/**
 * ## How to use it
 *
 * Type caffeine. <script>alert(1)</script> <img src=x onerror=alert(2)>
 * [bad](javascript:alert(3)) [good](https://x.example/a) ![in](images/a.png) ![out](https://x.example/b.png) ![up](../../../../evil/b.png)
 */
throw new Error("it is never run")
module.exports = (cl) => ({
    name: "caffeine", displayName: "Caffeine", description: "Keeps <b>awake</b>.",
    commands: [{ id: "caffeine.hour", title: "For an Hour", run() {} }, { id: "caffeine.made", title: make() }],
    panel: { title: "Caffeine", prefix: "caffeine ", items: [{ type: "toggle", id: "toggle", label: "Keep Awake", get: () => true }] },
    configuration: { minutes: { type: "number", default: 60, description: "How long." } },
})`
const get = async (url) => { if (!(url in FILES)) throw new Error("404"); return FILES[url] }

describe("the Spoons of others", () => {
    it("are read from the list of awesome-hs2, pages on GitHub only", () => {
        assert.deepEqual(readList(LIST).map(({ name, topic, description, files }) => [name, topic, description, files]), [
            ["Tiler", "Windows & Displays", "Puts <i>windows</i> side by side.", "https://raw.githubusercontent.com/anna/spoons/HEAD/Spoons/Tiler.spoon2/"],
            ["Dots", "Windows & Displays", "Draws <b>dots</b>.", "https://raw.githubusercontent.com/ben/Dots.spoon2/HEAD/"],
            ["Caffeine", "Windows & Displays", "Keeps awake.", IN_CAFFEINE],
        ])
    })

    it("have the version and the author that they give, and their actions, without running them", async () => {
        const [tiler, dots] = await communitySpoons(get)
        assert.deepEqual([tiler.version, tiler.author, tiler.actions, tiler.hasPlugin], ["1.2.0", "Anna", ["Left Half", "Right"], false])
        assert.deepEqual([dots.version, dots.author, dots.actions], ["", "ben", []])
        assert.deepEqual(joinsWith("module.exports = { commandLayer: () => ({}) }"), { actions: [], hasPlugin: true })
    })

    it("have the stars of their repository, and none without an answer", async () => {
        assert.deepEqual((await communitySpoons(get)).map(({ stars }) => stars), [12, 3, 0])
        const silent = async (url) => { if (url.startsWith("https://api.")) throw new Error("403"); return get(url) }
        assert.deepEqual((await communitySpoons(silent)).map(({ stars }) => stars), [0, 0, 0])
    })

    it("fail when the list has another form, so that no empty page looks right", async () => {
        await assert.rejects(communitySpoons(async () => "# Moved"), /form that is not known/)
    })

    it("have a card each, with their text as text", async () => {
        const page = site({}, await communitySpoons(get))["extensions.html"]
        assert.match(page, /href="https:\/\/github\.com\/anna\/spoons\/tree\/HEAD\/Spoons\/Tiler\.spoon2" target="_blank" rel="noopener" data-kind="Spoons" data-topics="Apps and Windows"/)
        assert.match(page, /★ 12<.*<b>Adds<\/b> Left Half, Right<.*Spoon · by Anna · not reviewed · version 1\.2\.0</)
assert.ok(page.includes("Puts &lt;i&gt;windows&lt;/i&gt;") && !page.includes("<i>windows"))
        assert.ok(!page.includes("Dots"), "it adds nothing to the launcher")
        assert.ok(page.includes("which has 1 more that add nothing"))
        assert.ok(page.includes('data-kind="Built in"'), "the plugins are on the same page")
    })

    it("have a page when they bring a plugin, with what is written out in their files", async () => {
        const files = site({}, await communitySpoons(get))
        const page = files["spoon-cleo-Caffeine.html"].replace(/<[^>]*>/g, "")
        assert.match(files["extensions.html"], /href="spoon-cleo-Caffeine\.html" data-kind[^>]*>.*<b>Adds<\/b> Toggle, For an Hour, Keep Awake</)
        for (const part of ['hs.spoons.use(&quot;Caffeine&quot;, { source: &quot;cleo/spoons&quot; })', "Caffeine: Toggle", "caffeine.hour", "caffeine.toggle", "caffeine.minutes", "How long."]) assert.ok(page.includes(part), part)
        assert.ok(!page.includes("caffeine.made"), "a title that is computed is not known")
        assert.ok(!Object.keys(files).some((name) => /Tiler|Dots/.test(name)), "the others have none")
    })

    it("cannot put HTML, scripts or pictures from elsewhere on the website", async () => {
        const main = /<main>([\s\S]*)<\/main>/.exec(site({}, await communitySpoons(get))["spoon-cleo-Caffeine.html"])?.[1] ?? ""
        assert.ok(!/<script|<b>|javascript:|<[^>]*onerror/i.test(main), main)
        assert.deepEqual([...main.matchAll(/<img src="([^"]*)"/g)].map(([, src]) => src), [`${IN_CAFFEINE}images/a.png`])
        assert.ok(main.includes('<a href="https://x.example/a">good</a>'))
    })

    it("come after the plugins to start with, by their stars and one for each repository", async () => {
        const twice = async (url) => url.endsWith("README.md") ? LIST.replace("- [Dots]", "- [Tiler2](https://github.com/anna/spoons/tree/HEAD/Spoons/Tiler.spoon2) - The same.\n- [Dots]") : get(url)
        const sections = site({}, await communitySpoons(twice))["extensions.html"].split("<main>")[1].split("<h2>").slice(1)
        assert.deepEqual(sections.map((text) => text.split("<")[0]), ["Good to start with", "Spoons with the most stars", "All others"])
        assert.ok(sections[1].includes(">Tiler<") && !sections[1].includes(">Tiler2<") && sections[2].includes(">Tiler2<"))
    })

    it("are under a topic of the launcher, and a new topic under Other", async () => {
        const moved = async (url) => (await get(url)).replace("## Windows & Displays", "## Something New")
        assert.match(site({}, await communitySpoons(moved))["extensions.html"], /data-topics="Other"[^>]*data-words="tiler/)
    })
})
