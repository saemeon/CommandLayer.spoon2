"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { set } = require("../CommandLayer.spoon2/lib/jsoncedit.js")
const jsonc = require("../CommandLayer.spoon2/lib/jsonc.js")

const FILE = `// head
{
    "a": 1, // one
    // about b
    "b": [1, 2],
    "c": { "d": "x, // no comment" }, /* c */
    // tail
}
`
const changed = (path, value, text = FILE) => {
    const { text: after, error } = set(text, path, value)
    assert.equal(error, null)
    return after
}

describe("jsoncedit", () => {
    it("replaces a value and touches nothing else", () => {
        assert.equal(changed(["a"], 2), FILE.replace("1, // one", "2, // one"))
        assert.equal(changed(["c", "d"], "y"), FILE.replace("x, // no comment", "y"))
        assert.equal(changed(["b", 1], 3), FILE.replace("[1, 2]", "[1, 3]"))
    })

    it("adds a value behind the last one and its comment", () => {
        assert.equal(changed(["e"], true), FILE.replace("/* c */\n", '/* c */\n    "e": true,\n'))
        const bare = '{\n  "a": 1 // one\n}'
        assert.equal(changed(["b"], 2, bare), '{\n  "a": 1, // one\n  "b": 2\n}')
        assert.equal(changed(["c", "e"], 5), FILE.replace('no comment" }', 'no comment", "e": 5 }'))
        assert.equal(changed(["b", -1], 3), FILE.replace("[1, 2]", "[1, 2, 3]"))
    })

    it("makes the objects on the way, in the file's own indentation", () => {
        assert.equal(changed(["p", "x"], { l: [1] }, '{\n  "a": 1\n}\n'),
            '{\n  "a": 1,\n  "p": {\n    "x": {\n      "l": [\n        1\n      ]\n    }\n  }\n}\n')
    })

    it("removes a value and keeps the comments around it", () => {
        assert.equal(changed(["b"], undefined), FILE.replace('    "b": [1, 2],\n', ""))
        assert.equal(changed(["a"], undefined), FILE.replace('"a": 1,', ""))
        assert.equal(changed(["nothing", "here"], undefined), FILE)
    })

    it("removes an object with its last value", () => {
        assert.equal(jsonc.parse(changed(["c", "d"], undefined)).value.c, undefined)
        assert.equal(changed(["a"], undefined, '{\n  "a": 1\n}\n'), "{\n}\n")
    })

    it("starts a file that is missing, empty or only comments", () => {
        assert.equal(changed(["a"], 1, null), '{\n    "a": 1\n}\n')
        assert.equal(changed(["a"], 1, "// mine\n"), '// mine\n{\n    "a": 1\n}\n')
        assert.equal(changed([-1], { key: "f1" }, "[\n]\n"), '[\n    {\n        "key": "f1"\n    }\n]\n')
        assert.equal(changed([-1], 1, "// k\n[\n    // none yet\n]\n"), "// k\n[\n    // none yet\n    1\n]\n")
    })

    it("keeps the next value out of a comment, and stays inside the braces", () => {
        const before = '{\n  "size": 5 // big\n  , "way": "b"\n  , "tags": ["a"]\n}'
        assert.deepEqual(jsonc.parse(changed(["size"], undefined, before)), { value: { way: "b", tags: ["a"] }, error: null })
        assert.match(changed(["size"], undefined, before), /\/\/ big\n/)
        assert.deepEqual(jsonc.parse(changed(["way"], "x", '{\n  "size": 5 /* a */ } /* b */')), { value: { size: 5, way: "x" }, error: null })
    })

    it("keeps the comments of a list and of an object that change in one place", () => {
        const before = '{\n  "tags": [\n    "a", // why a\n    // "old",\n    "b" // why b\n  ]\n}'
        const tags = (value) => changed(["tags"], value, before)
        assert.equal(tags(["a", "b", "c"]), before.replace('"b" // why b', '"b", // why b\n    "c"'))
        assert.equal(tags(["a", "x"]), before.replace('"b"', '"x"'))
        assert.equal(tags(["b"]), before.replace('"a",', ""))
        assert.equal(tags(["a", "b"]), before)
        const entries = '{ "l": [\n  { "title": "A", /* t */ "url": "x" }, // first\n  { "title": "B" }\n] }'
        assert.equal(changed(["l"], [{ title: "A", url: "y", prefix: "p" }, { title: "B" }], entries), entries.replace('"x" }', '"y", "prefix": "p" }'))
        assert.deepEqual(jsonc.parse(changed(["l"], [{ title: "B" }, { title: "A", url: "x" }], entries)).value.l, [{ title: "B" }, { title: "A", url: "x" }])
    })

    it("keeps an object with a comment in it when its last value goes", () => {
        assert.equal(changed(["s", "a"], undefined, '{\n  "s": {\n    // "b": 2\n    "a": 1\n  }\n}'), '{\n  "s": {\n    // "b": 2\n  }\n}')
    })

    it("changes the value that counts when a name is there twice, and keeps the file's line ends", () => {
        assert.equal(changed(["a"], 3, '{ "a": 1, "a": 2 }'), '{ "a": 1, "a": 3 }')
        assert.equal(jsonc.parse(changed(["a"], undefined, '{ "a": 1, "b": 0, "a": 2 }')).value.a, undefined)
        assert.equal(changed(["b"], [1], '{\r\n  "a": 1\r\n}\r\n'), '{\r\n  "a": 1,\r\n  "b": [\r\n    1\r\n  ]\r\n}\r\n')
    })

    it("does not touch a file with a mistake, or a value of another shape", () => {
        const broken = '{ "a": 1 "b": 2 }'
        const result = set(broken, ["a"], 2)
        assert.equal(result.text, broken)
        assert.ok(result.error)
        assert.deepEqual(set('{ "a": 1 }', ["a", "b"], 2), { text: '{ "a": 1 }', error: "a does not hold an object" })
    })

    it("always leaves a file that reads as the changed value", () => {
        const texts = [FILE, "{}", "{ }", '{"a":1}', '{ "a": 1, }', '{\n\t"a": {\n\t\t"z": 1, // z\n\t},\n}', '{\r\n  "a": 1\r\n}\r\n', '{ /* in */ }', '{ // in\n}', '{ "a": 1 /* x */ , "b": 2 }']
        for (const text of texts) {
            for (const [path, value] of [[["a"], 9], [["n"], { m: [1, "}"] }], [["a"], undefined], [["b"], undefined], [["n", "o"], null]]) {
                const expected = jsonc.parse(text).value
                if (value === undefined) delete expected[path[0]]
                else if (path.length === 1) expected[path[0]] = value
                else expected[path[0]] = { [path[1]]: value }
                assert.deepEqual(jsonc.parse(changed(path, value, text)), { value: expected, error: null }, `${JSON.stringify(path)} in ${text}`)
            }
        }
    })
})
