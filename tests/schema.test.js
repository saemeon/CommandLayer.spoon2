"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { FORMATS, checkValue, clean } = require("../CommandLayer.spoon2/core/schema.js")
const { settingsSchema } = require("../CommandLayer.spoon2/core/settings.js")
const { partsOf } = require("../CommandLayer.spoon2/core/style.js")

describe("a declared value", () => {
    // Each line: a declaration, what fits it, and what does not with the message.
    const CASES = [
        [{ type: "integer" }, [4, 0, -2], [[10.5, "must be a whole number"], ["4", "must be integer, not string"]]],
        [{ type: ["number", "null"] }, [1.5, null], [["x", "must be number or null, not string"]]],
        [{ type: "number", exclusiveMinimum: 0, exclusiveMaximum: 1 }, [0.5], [[0, "is too small"], [1, "is too large"]]],
        [{ type: "number", minimum: 0, maximum: 1 }, [0, 1], [[-1, "is too small"], [2, "is too large"]]],
        [{ type: "number", multipleOf: 0.1 }, [0.3, 2], [[0.25, "must be a multiple of 0.1"]]],
        [{ type: "string", minLength: 2, maxLength: 3 }, ["ab", "abc"], [["a", "must have at least 2 characters"], ["abcd", "must have at most 3 characters"]]],
        [{ type: "string", pattern: "^v\\d+$" }, ["v12"], [["12", "must match ^v\\d+$"]]],
        [{ type: "string", pattern: "^v", patternErrorMessage: "starts with v" }, ["v"], [["x", "starts with v"]]],
        [{ type: "string", pattern: "(" }, [], [["x", "cannot be checked: the pattern ( does not read"]]],
        [{ type: "array", uniqueItems: true, minItems: 1, maxItems: 2 }, [["a", "b"]], [[["a", "a"], "has the same value twice"], [[], "needs at least 1 value"], [[1, 2, 3], "needs at most 2 values"]]],
        [{ type: "array", minItems: 4, maxItems: 4 }, [[1, 2, 3, 4]], [[[1], "needs 4 values"]]],
        [{ enum: [1, 2] }, [1], [["1", "must be one of 1, 2"]]],
    ]
    for (const [declaration, right, wrong] of CASES) {
        it(`fits ${JSON.stringify(declaration)} or says why not`, () => {
            for (const value of right) assert.equal(checkValue(value, declaration), null)
            for (const [value, message] of wrong) assert.equal(checkValue(value, declaration), message)
        })
    }

    const TEXTS = {
        "color-hex": [["#FFF", "#fff8", "#FF9500", "#FF950080"], ["red", "#12345", ""]],
        date: [["2026-12-31"], ["31.12.2026", "2026-13-01"]],
        time: [["18:30:00Z", "18:30:00.5+01:00"], ["18:30", "25:00:00Z"]],
        "date-time": [["2026-12-31T18:30:00Z"], ["2026-12-31"]],
        duration: [["PT15M", "P1DT2H"], ["15m", "P"]],
        uuid: [["123e4567-e89b-12d3-a456-426614174000"], ["123"]],
        email: [["a@example.com"], ["a@b", "example.com"]],
        hostname: [["example.com", "nas"], ["-x", "a b"]],
        ipv4: [["192.0.2.1"], ["256.1.1.1", "1.2.3"]],
        ipv6: [["2001:db8::1", "::", "1:2:3:4:5:6:7:8"], ["1:2", "1::2::3", "g::1"]],
        uri: [["https://example.com/?q=%s", "raycast://x", "mailto:a@example.com"], ["example.com"]],
        "uri-reference": [["../a#b"], ["a b"]],
        regex: [["^a+$"], ["("]],
    when: [["online", "online && hostName == 'work'"], ["online &&"]],
    }
    it("knows every format that VS Code checks", () => {
        assert.deepEqual(Object.keys(FORMATS).sort(), Object.keys(TEXTS).sort())
        for (const [format, [right, wrong]] of Object.entries(TEXTS)) {
            for (const text of right) assert.equal(checkValue(text, { type: "string", format }), null, `${format}: ${text}`)
            for (const text of wrong) assert.match(checkValue(text, { type: "string", format }) ?? "", /^must be /, `${format}: ${text}`)
        }
        assert.equal(checkValue("", { type: "string", format: "uri" }), null)
    })

    it("leaves out a wrong property, a wrong entry of a list, and only names what is not declared", () => {
        const entry = { type: "object", required: ["title"], additionalProperties: false, properties: { title: { type: "string" }, size: { type: "integer" } } }
        assert.deepEqual(clean({ title: "a", size: 1.5, x: 1 }, entry, "k"), { value: { title: "a" }, whole: false, mistakes: ["k.size: must be a whole number", 'k: there is no "x"; there are title, size'] })
        assert.deepEqual(clean([{ title: "a", x: 1 }, { title: "b", size: 1.5 }, { title: " " }, 3], { type: "array", items: entry }, "k"), {
            value: [{ title: "a" }], whole: false,
            mistakes: ['k, entry 1: there is no "x"; there are title, size', "k, entry 2, size: must be a whole number", "k, entry 3: needs a title", "k, entry 4: must be object, not number"],
        })
        assert.deepEqual(clean({ x: 1 }, { type: "object" }, "k").value, { x: 1 })
    })

    it("says what an old setting is now, and keeps it", () => {
        assert.deepEqual(clean(3, { type: "number", deprecationMessage: "is now b" }, "a"), { value: 3, whole: true, mistakes: ["a: is now b"] })
    })

    it("gives an editor every word of a declaration", () => {
        const declaration = { type: "integer", default: 1, multipleOf: 2, order: 3, enumDescriptions: ["x"], deprecationMessage: "is now b", description: "A." }
        assert.deepEqual(settingsSchema({ "a.b": declaration }).properties["a.b"], declaration)
    })

    it("reads a short colour as its long form", () => {
        assert.deepEqual(partsOf("#F008"), partsOf("#FF000088"))
        assert.deepEqual(partsOf("#0F0"), { red: 0, green: 1, blue: 0, alpha: 1 })
    })
})
