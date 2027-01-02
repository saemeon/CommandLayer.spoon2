"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { news, releasesOf, CHANGES } = require("../tools/generate-news.js")

const made = (displayName, ...changes) => ({ name: displayName.toLowerCase(), displayName, source: { changes: changes.map(([version, date, text]) => ({ version, date, text })) } })
const RELEASE = { version: "1.0.0", date: "2027-01-31", url: "https://github.com/x/y/releases/tag/v1.0.0", body: "A list with [themes](https://x.example) and <b>more</b>.\r\n\r\n- One\r\n" }
const body = (text) => text.slice(text.indexOf("\n## ") + 1).trim()

describe("the page What's new", () => {
    it("has the changes and the releases by day, the newest first, and a plugin once a day", () => {
        const zoo = made("Zoo", ["0.3.0", "2027-02-01", "Third, see [Lists](../configure/lists.md#a-grid)."], ["0.2.0", "2027-02-01", "Second, like [Ape](ape.md)."], ["0.1.1", "2027-01-31", "First."])
        assert.equal(body(news([zoo, made("Ape", ["0.1.1", "2027-02-01", "Climbs."])], [RELEASE])), `## 1 February 2027

- **[Ape](plugins/ape.md)** 0.1.1: Climbs.
- **[Zoo](plugins/zoo.md)**
    - 0.3.0: Third, see [Lists](configure/lists.md#a-grid).
    - 0.2.0: Second, like [Ape](plugins/ape.md).

## 31 January 2027

### Version 1.0.0 of the launcher

A list with themes and &lt;b>more&lt;/b>. [All of this release](https://github.com/x/y/releases/tag/v1.0.0)

### Extensions

- **[Zoo](plugins/zoo.md)** 0.1.1: First.`)
    })

    it("ends after 90 days, and begins no new day once it has enough changes", () => {
        const days = (...plugins) => [...news(plugins).matchAll(/^## (.+)$/gm)].map(([, day]) => day)
        // 90 days before 1 April 2027 is 1 January.
        assert.deepEqual(days(made("Ape", ["0.1.3", "2027-04-01", "c"], ["0.1.2", "2027-01-01", "b"], ["0.1.1", "2026-12-31", "a"])), ["1 April 2027", "1 January 2027"])
        const many = Array.from({ length: CHANGES }, (_, index) => [`0.0.${index}`, "2027-04-02", "Changed."])
        assert.deepEqual(days(made("Ape", ...many), made("Zoo", ["0.1.1", "2027-04-01", "a"])), ["2 April 2027"])
    })

    it("leaves out a change that no user notices, also when it is the only one of its day", () => {
        const text = news([made("Ape", ["0.1.2", "2027-02-02", "No change for you: shared code."], ["0.1.1", "2027-02-01", "Climbs."])])
        assert.equal(body(text), "## 1 February 2027\n\n- **[Ape](plugins/ape.md)** 0.1.1: Climbs.")
    })

    it("reads the releases from GitHub, without a draft", async () => {
        const each = { tag_name: "v1.0.0", published_at: "2027-01-31T10:00:00Z", html_url: RELEASE.url, body: RELEASE.body, draft: false }
        assert.deepEqual(await releasesOf(async () => JSON.stringify([{ ...each, draft: true, published_at: null }, each])), [RELEASE])
    })

    it("has nothing but a start when nothing has changed", () => { assert.doesNotMatch(news([]), /^## /m) })
})
