"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const when = require("../CommandLayer.spoon2/core/when.js")
const jsonc = require("../CommandLayer.spoon2/lib/jsonc.js")

const context = {
    frontmostApplication: "Brave Browser", url: "https://www.youtube.com/watch?v=1", empty: "",
    off: false, screenCount: 2, viewItem: "folder", kinds: ["file", "folder"], byName: { folder: 1 },
}
const holds = (text) => when.evaluate(text, (key) => context[key])

describe("when", () => {
    it("holds without a clause", () => {
        assert.equal(holds(undefined), true)
        assert.equal(holds(""), true)
    })

    it("reads a bare key as set or not set", () => {
        assert.equal(holds("url"), true)
        assert.equal(holds("empty"), false)
        assert.equal(holds("off"), false)
        assert.equal(holds("unknown"), false)
        assert.equal(holds("!unknown"), true)
    })

    it("compares text", () => {
        assert.equal(holds("frontmostApplication == 'Brave Browser'"), true)
        assert.equal(holds("frontmostApplication == 'Safari'"), false)
        assert.equal(holds("frontmostApplication != 'Safari'"), true)
        assert.equal(holds('viewItem == "folder"'), true)
    })

    it("reads === and !== as == and !=", () => {
        assert.deepEqual(["viewItem === 'folder'", "viewItem !== 'folder'", "viewItem==='folder' && url", "screenCount === 2"].map(holds), [true, false, true, true])
        assert.deepEqual([when.check("viewItem === 'folder'"), when.viewItems("viewItem === 'folder'")], [null, ["folder"]])
        assert.notEqual(when.check("viewItem ==== 'folder'"), null)
    })

    it("compares texts that are numbers by size", () => {
        const sized = (text) => when.evaluate(text, (key) => ({ size: "10", word: "ten", none: "" })[key])
        assert.deepEqual(["size > 9", "size > '9'", "size <= 10", "size < 9", "word > 1", "none < 1", "missing < 1"].map(sized), [true, true, true, false, false, false, false])
    })

    it("compares a key with true and false as set and not set", () => {
        assert.equal(holds("url == true"), true)
        assert.equal(holds("off == false"), true)
        assert.equal(holds("unknown == true"), false)
    })

    it("matches a JavaScript regular expression", () => {
        assert.equal(holds("url =~ /youtube\\.com\\/watch/"), true)
        assert.equal(holds("url =~ /^http:/"), false)
        assert.equal(holds("frontmostApplication =~ /brave/i"), true)
        assert.equal(holds("url =~ /[/]watch/"), true)
        assert.equal(holds("unknown =~ /x/"), false)
    })

    it("binds ! tighter than && and && tighter than ||", () => {
        assert.equal(holds("unknown && url || viewItem == 'folder'"), true)
        assert.equal(holds("unknown && (url || viewItem == 'folder')"), false)
        assert.equal(holds("!unknown && url"), true)
        assert.equal(holds("!(url && unknown)"), true)
    })

    it("asks whether a value is in a list or an object", () => {
        assert.equal(holds("viewItem in kinds"), true)
        assert.equal(holds("frontmostApplication in kinds"), false)
        assert.equal(holds("viewItem in byName"), true)
        assert.equal(holds("viewItem not in kinds"), false)
        assert.equal(holds("viewItem in unknown"), false)
    })

    it("compares numbers, and a non-number compares false", () => {
        assert.equal(holds("screenCount > 1"), true)
        assert.equal(holds("screenCount >= 2"), true)
        assert.equal(holds("screenCount < 2"), false)
        assert.equal(holds("screenCount < 3"), true)
        assert.equal(holds("screenCount <= 2"), true)
        assert.equal(holds("url > 1"), false)
    })

    it("is false for a clause that does not parse, and says why", () => {
        assert.equal(holds("url =="), false)
        assert.equal(holds("(url"), false)
        assert.equal(holds("url =~ youtube"), false)
        assert.match(when.check("(url"), /parenthesis/)
        assert.match(when.check("url =~ youtube"), /regular expression/)
        assert.equal(when.check("url && viewItem == 'folder'"), null)
    })

    it("lists the keys a clause reads", () => {
        assert.deepEqual(when.keys("viewItem == 'folder' && (gitRepository || !url)").sort(), ["gitRepository", "url", "viewItem"])
    })

    it("splits what all has to hold, and only that", () => {
        assert.deepEqual(when.parts("a && b == '&&' && (c && d)"), ["a", "b == '&&'", "(c && d)"])
        for (const whole of ["a", "a || b && c", "(a && b)", "a && "]) assert.deepEqual(when.parts(whole), [whole])
    })

    it("finds the same with a regular expression each time", () => {
        for (let i = 0; i < 3; i++) assert.equal(when.evaluate("a =~ /x/g", () => "x"), true)
    })

    it("lists the item kinds a clause plainly requires", () => {
        assert.deepEqual(when.viewItems("viewItem == 'folder' && gitRepository"), ["folder"])
        assert.deepEqual(when.viewItems("viewItem == 'folder' || viewItem == 'project' && x"), ["folder", "project"])
        assert.equal(when.viewItems("viewItem == 'folder' || gitRepository"), null)
        assert.equal(when.viewItems("viewItem != 'folder'"), null)
        assert.equal(when.viewItems(undefined), null)
    })
})

describe("a word after == or !=", () => {
    const of = (text) => when.evaluate(text, (key) => ({ app: "Safari", Safari: "other" })[key])
    it("is a text, as in VS Code, with or without quotes", () => {
        assert.deepEqual(["app == Safari", "app != Safari", "app == 'Safari'", "app == Mail", "app != Mail"].map(of), [true, false, true, false, true])
        assert.deepEqual(when.keys("app == Safari"), ["app"])
    })
})

describe("jsonc", () => {
    it("takes a text of only comments as an empty one", () => {
        for (const text of ["// nothing yet\n", "/* a\n b */", "  \n// a\n/* b */\n"]) {
            assert.deepEqual(jsonc.parse(text), { value: undefined, error: null }, text)
        }
    })

    it("reads comments and trailing commas", () => {
        const text = `{
            // a line comment
            "a": 1, /* a block
            comment */ "b": ["x", "y",],
            "c": "not // a comment, }",
        }`
        assert.deepEqual(jsonc.parse(text), { value: { a: 1, b: ["x", "y"], c: "not // a comment, }" }, error: null })
    })

    it("drops a trailing comma with a comment before the bracket", () => {
        assert.deepEqual(jsonc.parse('[1, // one\n]').value, [1])
        assert.deepEqual(jsonc.parse('{"a": "x\\"y",}').value, { a: 'x"y' })
    })

    it("reads an empty file as nothing", () => {
        assert.deepEqual(jsonc.parse("  \n"), { value: undefined, error: null })
    })

    it("says the first mistake with its place, and repeats nothing of the text", () => {
        for (const [text, error] of [
            ['{ "a": }', "line 1, column 8: a value is missing"],
            ['{\n  "a": 1 // one\n  "b": 2\n}', "line 3, column 3: a comma is missing"],
            ['{"a": [1, 2}', "line 1, column 12: a closing ] is missing"],
            ['{"a": 1', "line 1, column 8: a closing } is missing"],
            ["{a: 1}", "line 1, column 2: this is no value. A text needs double quotes around it"],
            ['{"a": "x\ny"}', "line 1, column 7: a text has no closing double quote on its line"],
            ["[1,, 2]", "line 1, column 4: there is a comma too many"],
            ['{"a": 1}}', "line 1, column 9: there is something after the end"],
            ["[1 /* one", "line 1, column 4: a comment has no end, which is */"],
        ]) assert.deepEqual(jsonc.parse(text), { value: undefined, error }, text)
    })
})
