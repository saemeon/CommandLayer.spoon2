"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const lib = require("../CommandLayer.spoon2/lib/snippets.js")

const made = (body, values = {}, answers) => lib.textOf(lib.parse(body), new Map(Object.entries(values)), answers).text

describe("the syntax of VS Code's snippets", () => {
    it("fills gaps, with the default of the first wherever the gap is", () => {
        assert.equal(made("$1 ${1:a} ${1} $2"), "a a a ")
        assert.equal(made("$1 ${1:a} ${1}", {}, { 1: "b" }), "b b b")
        assert.equal(made("${1:a ${2:b} ${3|c,d|}}-$2"), "a b c-b")
        assert.equal(made("${1:$1}"), "")
    })

    it("fills variables, with a default for one that is empty", () => {
        assert.equal(made("$A ${A} ${B:none} ${B} ${B:${A}!}", { A: "x" }), "x x none  x!")
    })

    it("keeps what is no gap, and what is escaped", () => {
        for (const [body, text] of [["5$ and $ ", "5$ and $ "], ["\\$1 \\} \\\\ \\n", "$1 } \\ \\n"], ["${1:a", "${1:a"], ["${1/a/b", "${1/a/b"], ["${}", "${}"], ["${1:\\}}", "}"], ["{a}", "{a}"], ["${1/(/b/}", "${1/(/b/}"]]) assert.equal(made(body), text, body)
    })

    it("reads choices with their escapes", () => {
        assert.deepEqual(lib.parse("${1|a\\,b,c\\|d,e|}"), [{ gap: 1, choices: ["a,b", "c|d", "e"] }])
    })

    it("changes a value as VS Code does", () => {
        const change = (value, rest) => made(`\${V/${rest}}`, { V: value })
        for (const [value, rest, wanted] of [
            ["hello", "(.*)/${1:/upcase}/", "HELLO"], ["HI", "(.*)/${1:/downcase}/", "hi"], ["hello you", "(.*)/${1:/capitalize}/", "Hello you"],
            ["my file-name", "(.*)/${1:/pascalcase}/", "MyFileName"], ["My file-name", "(.*)/${1:/camelcase}/", "myFileName"], ["myFile Name", "(.*)/${1:/snakecase}/", "my_file_name"],
            ["myHTTPFile2 x", "(.*)/${1:/kebabcase}/", "my-http-file2-x"], ["a-b-c", "-/_/g", "a_b_c"], ["a-b-c", "-/_/", "a_b-c"], ["a/b", "\\//\\//", "a/b"],
            ["ab", "(a)|(x)/${1:+yes}${2:-no}/", "yesnob"], ["ab", "(a)|(x)/${1:?y:n}${2:?y:n}/", "ynb"], ["zz", "(a)/${1:-none}/", "none"], ["zz", "(a)/${1:+some}/", "zz"], ["Ab", "a/c/i", "cb"],
            ["a.ts", "(.*)\\.(.+)$/$1 $2/", "a ts"],
        ]) assert.equal(change(value, rest), wanted, `${value} ${rest}`)
        assert.equal(made("${1:ab}${1/a/c/}"), "abcb")
    })

    it("says where the cursor goes", () => {
        assert.deepEqual(lib.textOf(lib.parse("a${1:b}$0c$0"), new Map()), { text: "abc", cursor: 2 })
        assert.equal(lib.textOf(lib.parse("abc"), new Map()).cursor, null)
    })

    it("asks for each gap once, in order, with what is suggested", () => {
        assert.deepEqual(lib.questionsOf(lib.parse("$2 ${1:Dear ${3:you}} ${2|a,b|} $0 $4 ${X:$5}"), new Map()), [
            { name: "1", placeholder: "Dear you", optional: true, value: "Dear you" }, { name: "2", placeholder: "Which one", options: ["a", "b"] },
            { name: "4", placeholder: "Text 4", optional: true }, { name: "5", placeholder: "Text 5", optional: true },
        ])
    })

    it("knows the time, chance and the parts of a file", () => {
        const now = new Date(2027, 0, 5, 9, 8, 7, 6)
        const value = (name) => lib.valueOf(name, { now, random: () => 0.5, file: "/a b/.c/d.test.js" })
        assert.deepEqual(["CURRENT_YEAR", "CURRENT_YEAR_SHORT", "CURRENT_MONTH", "CURRENT_MONTH_NAME", "CURRENT_MONTH_NAME_SHORT", "CURRENT_DATE", "CURRENT_DAY_NAME", "CURRENT_HOUR", "CURRENT_MINUTE", "CURRENT_SECOND", "CURRENT_MILLISECOND"].map(value), ["2027", "27", "01", "January", "Jan", "05", "Tuesday", "09", "08", "07", "006"])
        assert.deepEqual(["TM_FILENAME", "TM_FILENAME_BASE", "TM_DIRECTORY", "TM_DIRECTORY_BASE", "TM_FILEPATH"].map(value), ["d.test.js", "d.test", "/a b/.c", ".c", "/a b/.c/d.test.js"])
        assert.equal(value("CURRENT_SECONDS_UNIX"), String(now.getTime() / 1000 | 0))
        assert.match(value("CURRENT_TIMEZONE_OFFSET"), /^[+-]\d\d:\d\d$/)
        assert.match(value("UUID"), /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/)
        for (const name of lib.KNOWN.filter((each) => !["CLIPBOARD", ...lib.SELECTED].includes(each))) assert.ok(value(name), name)
        for (const name of ["RANDOM", "RANDOM_HEX"]) assert.match(lib.valueOf(name, { now }), /^[\da-f]{6}$/)
    })

    it("knows for which files a snippet is", () => {
        const fits = (include, path, exclude = []) => lib.isFor({ include, exclude }, path)
        assert.deepEqual([fits([], "/a.js"), fits(["*.js"], "/x/a.js"), fits(["*.js"], "/x/ajs"), fits(["**/src/**"], "/x/src/a/b.js"), fits(["**/src/*.js"], "/x/src/a/b.js"), fits(["*.{js,ts}"], "/x/a.ts"), fits(["a?.[jt]s"], "/ab.ts"), fits(["*.js"], "/a.test.js", ["*.test.js"])], [true, true, false, true, false, true, true, false])
    })

    it("names what is wrong in a file, and what has no effect", () => {
        const { snippets } = lib.readSnippets({ A: { body: [] }, B: { body: "x", prefx: "b" }, C: { body: "$TM_LINE_NUMBER" }, D: { body: "${TM_LINE_NUMBER:1}", scope: "js", isFileTemplate: true, include: "*.js" }, E: "x", F: { body: "$TM_FILENAME", include: ["*.js"], prefix: ["f", "ff"] } }, "python")
        assert.deepEqual(snippets.map(({ name, wrong, unused, language }) => [name, wrong, unused, language]), [
            ["A", "has no body", [], undefined], ["B", 'has the field "prefx", which is not known here', [], undefined], ["C", "uses TM_LINE_NUMBER, which only an editor knows", [], "python"],
            ["D", null, ["isFileTemplate", "include"], "js"], ["E", "is not an object", [], undefined], ["F", null, [], "python"],
        ])
        assert.deepEqual([snippets[5].needsFile, snippets[5].prefixes, lib.readSnippets([]).mistakes], [true, ["f", "ff"], ["is no object"]])
    })
})
