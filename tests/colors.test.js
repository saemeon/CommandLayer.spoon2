"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const { readColor, contrastOf, hexOf, rgbOf, hslOf, oklchOf } = plugin("colors")
const read = (text) => { const color = readColor(text); assert.ok(color, text); return color }

describe("a colour", () => {
    it("is read in each way CSS writes it", () => {
        const orange = { red: 255, green: 136, blue: 0, alpha: 1 }
        for (const text of ["#ff8800", "#FF8800", "#f80", " #ff8800 ", "rgb(255, 136, 0)", "RGB(255 136 0)", "rgba(255,136,0,1)", "rgb(255 136 0 / 100%)"]) assert.deepEqual(readColor(text), orange, text)
        assert.equal(hexOf(read("hsl(32, 100%, 50%)")), "#FF8800")
        assert.equal(hexOf(read("hsl(32deg 100% 50%)")), "#FF8800")
        assert.equal(read("rgba(255, 136, 0, 0.5)").alpha, 0.5)
        assert.equal(read("#00000000").alpha, 0)
        for (const text of ["#333", "#000"]) assert.ok(readColor(text), text)
    })

    it("is not a word, a number, an issue or a mistake", () => {
        for (const text of ["", "#", "red", "facade", "decade", "ff8800", "123", "136", "#123", "#1234", "#12", "#12345", "#ggg", "#ff88001", "see #ff8800", "rgb", "rgb(1,2)", "rgb(256, 0, 0)",
            "rgb(1, 2, 3, 4, 5)", "rgb(1, 2, 3, 2)", "rgb(-1, 2, 3)", "rgb(a, b, c)", "hsl(400, 10%, 10%)", "hsl(1, 101%, 10%)", "rgb(1,,3)", "sum(1, 2, 3)"]) assert.equal(readColor(text), null, text)
    })

    it("is written in the other ways", () => {
        // The values of CSS Color 4 and of the converter of Ottosson.
        const cases = {
            "#ff0000": ["#FF0000", "rgb(255, 0, 0)", "hsl(0, 100%, 50%)", "oklch(0.628 0.258 29.2)"],
            "#0000ff": ["#0000FF", "rgb(0, 0, 255)", "hsl(240, 100%, 50%)", "oklch(0.452 0.313 264.1)"],
            "#008000": ["#008000", "rgb(0, 128, 0)", "hsl(120, 100%, 25%)", "oklch(0.52 0.177 142.5)"],
            "#ffffff": ["#FFFFFF", "rgb(255, 255, 255)", "hsl(0, 0%, 100%)", "oklch(1 0 0)"],
            "#000000": ["#000000", "rgb(0, 0, 0)", "hsl(0, 0%, 0%)", "oklch(0 0 0)"],
            "#ff880080": ["#FF880080", "rgba(255, 136, 0, 0.5)", "hsla(32, 100%, 50%, 0.5)"],
            // A hue just below 360 is 0 when it is rounded.
            "#ff0001": ["#FF0001", "rgb(255, 0, 1)", "hsl(0, 100%, 50%)"],
        }
        for (const [text, expected] of Object.entries(cases)) assert.deepEqual([hexOf, rgbOf, hslOf, oklchOf].map((write) => write(read(text))).slice(0, expected.length), expected, text)
    })

    it("has the contrast that WCAG gives", () => {
        const contrast = (one, other) => contrastOf(read(one), read(other))
        assert.ok(Math.abs(contrast("#000", "#fff") - 21) < 1e-9)
        assert.equal(contrast("#fff", "#fff"), 1)
        // The well-known pair around the limit of AA.
        assert.ok(contrast("#767676", "#ffffff") >= 4.5 && contrast("#777777", "#ffffff") < 4.5)
    })
})

describe("colours in the launcher", () => {
    function start(clipboard) {
        const copied = []
        const written = []
        const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { copied.push(text) } }, { id: "system.paste", run: ({ text }) => { copied.push(`pasted ${text}`) } }] })
        const ambient = () => ({ name: "ambient", context: { clipboard: () => clipboard } })
        const made = setup([plugin("workbench"), system, ambient, plugin("colors")], { services: { pages: { write: (name, text) => { written.push([name, text]); return `/tmp/${name}` } } } })
        return { ...made, copied, written }
    }

    it("gives the other formats with the colour as the icon, and a pick copies one", async () => {
        const { kernel, host, problems, copied, written } = start()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "#FF8800" })
        await tick()
        assert.deepEqual(host.view.rows.slice(0, 3).map((row) => row.description), ["RGB", "HSL", "OKLCH"])
        assert.deepEqual(host.labels().slice(0, 2), ["rgb(255, 136, 0)", "hsl(32, 100%, 50%)"])
        assert.equal(host.view.rows[0].icon.path, "/tmp/color-FF8800.svg")
        assert.equal(written.length, 1)
        assert.match(written[0][1], /fill="rgb\(255,136,0\)" fill-opacity="1"/)
        await host.pick("hsl(32, 100%, 50%)")
        await kernel.executeCommand("colors.paste", { color: { kind: "color", id: "#FF8800", label: "#FF8800" } })
        assert.deepEqual(copied, ["hsl(32, 100%, 50%)", "pasted #FF8800"])
    })

    it("leaves other texts alone, and the copied colour out of the first list", async () => {
        const { kernel, host, written } = start("#ff8800")
        kernel.enter()
        for (const text of ["", "facade", "#123", "136"]) {
            await host.type(text)
            assert.ok(!host.view.rows.some((row) => row.kind === "color"), text)
        }
        assert.deepEqual(written, [])
    })

    it("takes the copied colour in its own list, until one is typed", async () => {
        const { kernel, host } = start("#0000FF")
        kernel.enter({ query: "color " })
        await tick()
        assert.equal(host.labels()[0], "rgb(0, 0, 255)")
        await host.type("color #ff0000")
        assert.equal(host.labels()[0], "rgb(255, 0, 0)")
        const other = start("a text")
        other.kernel.enter({ query: "color " })
        await tick()
        assert.deepEqual(other.host.labels(), ["Type a colour, or copy one"])
    })

    it("says how well a text can be read, and does not round up to a limit", async () => {
        const { kernel, host } = start()
        kernel.enter({ query: "#777777 on #ffffff" })
        await tick()
        assert.deepEqual([host.view.rows[0].label, host.view.rows[0].description], ["4.47:1", "Contrast · AA for large text only"])
        await host.type("#000 vs #fff")
        assert.deepEqual([host.view.rows[0].label, host.view.rows[0].description], ["21.00:1", "Contrast · AAA"])
        await host.type("#00000080 on #fff")
        assert.ok(!host.labels().some((label) => label.endsWith(":1")))
    })
})
