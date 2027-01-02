"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { textOf, sumOf, versionsOf } = require("../lib/plugin-source.js")

const SOURCE = `/**
 * Pick one.
 *
 * ## Before You Start
 *
 * Get a token.
 *
 * ## A key
 *
 * \`\`\`json
 * ## Changelog
 * \`\`\`
 *
 * ## Changelog
 *
 * - 0.2.0 (2027-01-31): Picks two.
 *
 * ## For keys and plugins of your own
 *
 * - \`demo.pick\`.
 */

module.exports = 1
`

describe("the comment at the top of a plugin", () => {
    it("is read in its parts, and code in it is no heading", () => {
        assert.deepEqual(textOf(SOURCE), {
            setup: "Get a token.", use: "Pick one.\n\n## A key\n\n```json\n## Changelog\n```",
            changes: [{ version: "0.2.0", date: "2027-01-31", text: "Picks two." }], others: "- `demo.pick`.",
        })
        assert.deepEqual(textOf("// Only for developers.\n"), { use: "", setup: "", changes: [], others: "" })
    })

    it("names a line of the changes in another form", () => {
        assert.throws(() => textOf("/**\n * ## Changelog\n * - Better\n */\n"), /"- Better" under ## Changelog must have the form/)
    })

    it("does not count for the sum of the code, and neither do spaces", () => {
        assert.equal(sumOf(SOURCE), sumOf("module.exports   =\n1"))
        assert.notEqual(sumOf(SOURCE), sumOf("module.exports = 2"))
    })
})

describe("the version of a plugin", () => {
    const before = { demo: { version: "0.1.0", changed: "2027-01-01", code: "a" } }
    const at = (version, code, ...changes) => versionsOf([{ name: "demo", version, code, changes }], before, "2027-03-01")
    const line = { version: "0.2.0", date: "2027-02-01" }

    it("stays with its day while the code is the same", () => {
        assert.deepEqual(at("0.1.0", "a"), { versions: before, mistakes: [] })
    })

    it("has to go up with the code, and a line has to say what changed", () => {
        assert.match(at("0.1.0", "b").mistakes[0], /demo\.js has changed since 0\.1\.0: raise its version/)
        assert.match(at("0.2.0", "b").mistakes[0], /say what changed/)
        assert.match(at("0.3.0", "b", line).mistakes[0], /has the version 0\.3\.0, and the first line .* has 0\.2\.0/)
        assert.deepEqual(at("0.2.0", "b", line), { versions: { demo: { version: "0.2.0", changed: "2027-02-01", code: "b" } }, mistakes: [] })
    })

    it("starts with its first day, and cannot be missing", () => {
        const first = versionsOf([{ name: "fresh", version: "0.1.0", code: "c", changes: [] }, { name: "none", version: "", code: "d", changes: [] }], before, "2027-03-01")
        assert.equal(first.versions.fresh.changed, "2027-03-01")
        assert.deepEqual(first.mistakes, ["plugins/none.js has no version"])
    })
})
