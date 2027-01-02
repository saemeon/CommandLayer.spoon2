"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const { plainNumbers, inBase, parseExpression, parseAnswer } = plugin("calculator")

// What /usr/bin/bc -l (7.0.3) printed for each input.
const BC = {
    "2+3*4\n": { stdout: "14\n" },
    "2+3*5\n": { stdout: "17\n" },
    "1/0\n": { code: 1, stderr: "\nMath error: divide by 0\n    0: (main)\n\n" },
    "(1\n": { code: 2, stderr: "\nParse error: bad expression\n    <stdin>:1\n\n" },
}

// The launcher with the calculator and a stand-in for system.copy, which records its text.
function launcher(answers = BC) {
    const copied = []
    const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { copied.push(text) } }, { id: "system.paste", run: ({ text }) => { copied.push(`pasted ${text}`) } }] })
    const made = setup([plugin("workbench"), plugin("calculator"), system])
    made.host.answers = (command, args, options) => answers[options.input]
    return Object.assign(made, { copied })
}

async function type(made, text) {
    if (!made.host.visible) made.kernel.enter({ query: "" })
    await made.host.type(text)
    await tick()
}

// The plugin's source without the kernel, which drops the rows of a cancelled call itself.
function answerRows(query, signal, result) {
    const { sources } = plugin("calculator")({ exec: async () => ({ code: 0, stdout: "", stderr: "", ...result }) })
    return sources["calculator.answer"].rows(query, {}, signal)
}

describe("calculator", () => {
    it("loads without problems", () => {
        assert.deepEqual(launcher().problems, [])
    })

    it("answers a sum typed in the root with one row", async () => {
        const made = launcher()
        await type(made, "2+3*4")
        assert.deepEqual(made.host.view.rows.map(({ label, description, kind }) => [label, description, kind]), [["14", "2+3*4 =", "number"]])
        // The text is bc's input, never an argument or a shell's.
        assert.deepEqual(made.host.execs.map(({ command, args, options }) => [command, args, options.input]), [["/usr/bin/bc", ["-l"], "2+3*4\n"]])
    })

    it("starts no bc for text that is not arithmetic", async () => {
        const made = launcher()
        for (const text of ["wiki", "5", "17 % 5", "while (1) {}", "tan(1)", "c-3po", "()"]) {
            await type(made, text)
            assert.equal(made.host.view.rows.some((row) => row.kind === "number"), false, text)
        }
        assert.deepEqual(made.host.execs, [])
    })

    it("answers other text at once, so no Searching row is shown", () => {
        assert.deepEqual(answerRows("wiki", new AbortController().signal, {}), [])
    })

    it("takes operators, bc's own functions and a trailing equals sign", () => {
        const cases = {
            " 2 + 3 = ": "2 + 3", "-5": "-5", "2^10": "2^10", "(1.5-.5)/2": "(1.5-.5)/2",
            "SQRT(2)": "sqrt(2)", "s(1)*c (2)": "s(1)*c (2)", "a(1)+l(2)-e(3)": "a(1)+l(2)-e(3)",
            "sin(1) + cos(2)": "s(1) + c(2)", "ln(10)": "l(10)", "Exp(1)*atan(1)": "e(1)*a(1)", "xs(1)": null, "sin": null, "asin(1)": null, "log(10)": null, "2+x": null, "+-": null, "": null,
        }
        for (const [text, expected] of Object.entries(cases)) assert.equal(parseExpression(text), expected, text)
    })

    it("writes a percentage out for bc, as a share of what stands before it", () => {
        const cases = {
            "20% of 80": "20/100*80", "20% of 80 + 5": "20/100*80 + 5", "7.5 % of (80+20) =": "7.5/100*(80+20)", "80 + 20%": "(80)*(1+20/100)", "80-20%": "(80)*(1-20/100)",
            "50+30 + 20%": "(50+30)*(1+20/100)", "80 - 20% - 10%": "((80)*(1-20/100))*(1-10/100)", "80 * 20%": "80*(20/100)", "80/20%": "80/(20/100)",
            "17 % 5": null, "20%": null, "-20%": null, "%": null, "20% of": null, "20% of people": null, "100% real": null, "80 + 20% x": null, "(80 + 20%) * 2": null,
        }
        for (const [text, expected] of Object.entries(cases)) assert.equal(parseExpression(text), expected, text)
    })

    it("gets these numbers from bc for percentages", { skip: !require("node:fs").existsSync("/usr/bin/bc") && "there is no /usr/bin/bc" }, () => {
        for (const [text, expected] of [["20% of 80", "16"], ["20% of 80 + 5", "21"], ["80 + 20%", "96"], ["80 - 20%", "64"], ["50+30 + 20%", "96"], ["80 - 20% - 10%", "57.6"], ["80 * 20%", "16"], ["80 / 20%", "400"]]) {
            const { stdout } = require("node:child_process").spawnSync("/usr/bin/bc", ["-l"], { input: `${parseExpression(text)}\n`, encoding: "utf8" })
            assert.equal(parseAnswer(stdout), expected, text)
        }
    })

    it("shows a percentage as it was typed", async () => {
        const made = launcher({ "(80)*(1+20/100)\n": { stdout: "96.00000000000000000000\n" } })
        await type(made, "80 + 20%")
        assert.deepEqual(made.host.view.rows.map(({ label, description }) => [label, description]), [["96", "80 + 20% ="]])
    })

    it("reads bc's number without its padding, its line breaks and its bare point", () => {
        const cases = {
            "2.50000000000000000000\n": "2.5", "4.00000000000000000000\n": "4", ".33333333333333333333\n": "0.33333333333333333333",
            "-.50000000000000000000\n": "-0.5", "100\n": "100", "0\n": "0", "-.00000000000000000000\n": "0", "123\\\n456\n": "123456",
            "": null, "1\n2\n": null, "oops\n": null, ".\n": null,
        }
        for (const [stdout, expected] of Object.entries(cases)) assert.equal(parseAnswer(stdout), expected, JSON.stringify(stdout))
    })

    it("gives no row when bc fails, complains or prints nothing", async () => {
        const made = launcher({ ...BC, "3+3\n": { stdout: "" }, "4+4\n": { stdout: "8\n", stderr: "a warning" }, "5+5\n": { code: 1, stdout: "10\n" } })
        for (const text of ["1/0", "(1", "3+3", "4+4", "5+5"]) {
            await type(made, text)
            assert.equal(made.host.view.rows.some((row) => row.kind === "number"), false, text)
        }
        assert.equal(made.host.execs.length, 5)
    })

    it("gives no row for a cancelled call", async () => {
        const controller = new AbortController()
        const rows = answerRows("2+3*4", controller.signal, { stdout: "14\n" })
        controller.abort()
        assert.deepEqual(await rows, [])
        assert.equal((await answerRows("2+3*4", new AbortController().signal, { stdout: "14\n" })).length, 1)
    })

    it("ends the bc of the sum before when typing goes on", async () => {
        const made = launcher()
        made.kernel.enter({ query: "" })
        made.host.presenter.onQuery("2+3*4")
        made.host.presenter.onQuery("2+3*5")
        await tick()
        await tick()
        assert.deepEqual(made.host.execs.map(({ options }) => options.signal.aborted), [true, false])
        assert.deepEqual(made.host.labels(), ["17"])
    })

    it("copies the result when the row is picked", async () => {
        const made = launcher()
        await type(made, "2+3*4")
        await made.host.pick("14")
        assert.deepEqual(made.copied, ["14"])
        assert.equal(made.host.visible, false)
    })

    it("offers Copy among the row's actions, and not in the palette", async () => {
        const made = launcher()
        await type(made, "2+3*4")
        made.host.highlight("14")
        made.kernel.press("cmd+k")
        await tick()
        assert.deepEqual(made.host.labels(), ["Copy", "Paste", "Run without History"])
        await made.host.pick("Copy")
        assert.deepEqual(made.copied, ["14"])
        await type(made, ">Calculator")
        assert.equal(made.host.labels().some((label) => label.includes("Copy")), false)
    })

    it("pastes the result, also one of another plugin", async () => {
        const made = launcher()
        await type(made, "2+3*4")
        made.host.highlight("14")
        made.kernel.press("cmd+k")
        await tick()
        await made.host.pick("Paste")
        await made.kernel.executeCommand("calculator.paste", { number: { kind: "number", id: "8.05 km", label: "8.05 km" } })
        assert.deepEqual(made.copied, ["pasted 14", "pasted 8.05 km"])
    })

    it("reads numbers with the decimal sign of the region, and thousands only in groups of three", () => {
        const point = { "1,000 + 5": "1000 + 5", "1,234,567.5": "1234567.5", "1'000 + 1’000 + 1 000": "1000 + 1000 + 1000", "1,00 + 5": "1,00 + 5", "0,500 * 2": "0,500 * 2", "1,0000": "1,0000", "1,000,5": "1,000,5", "1.000 + 5": "1.000 + 5" }
        const comma = { "1.000,5 + 5": "1000.5 + 5", "1.000 + 5": "1000 + 5", "1,5 + 1.5": "1.5 + 1.5", "0.500": "0.500", "1.3.2027": "1.3.2027" }
        for (const [text, expected] of Object.entries(point)) assert.equal(plainNumbers(text, "."), expected, text)
        for (const [text, expected] of Object.entries(comma)) assert.equal(plainNumbers(text, ","), expected, text)
    })

    it("writes the answer with the decimal sign of the region", async () => {
        const real = Intl.NumberFormat
        Intl.NumberFormat = /** @type {any} */ (function () { return new real("de-DE") })
        try {
            const made = launcher({ "1000.5 + 5\n": { stdout: "1005.5\n" } })
            await type(made, "1.000,5 + 5")
            assert.deepEqual(made.host.view.rows.map(({ label, description }) => [label, description]), [["1005,5", "1000.5 + 5 ="]])
        } finally { Intl.NumberFormat = real }
    })

    it("reads k, pi, a hexadecimal number and the signs for times and divided", () => {
        const cases = {
            "10k * 3": "10000 * 3", "1.005K+1": "1005+1", "3 x 4": "3*4", "3x4": "3*4", "10k x 3": "10000*3", "(1+2) × 3": "(1+2)*3", "12 ÷ 4": "12 / 4", "0x1f + 1": "31 + 1", "2 x 0x10": "2*16",
            "2pi": "2*3.14159265358979323846", "2 π": "2*3.14159265358979323846", "sin(pi/2)": "s(3.14159265358979323846/2)", "10k + 20%": "(10000)*(1+20/100)",
            "401k": null, "0x10": null, "pi": null, "pi-hole": null, "pi2+1": null, "3x": null, "x 4": null, "5 km + 2": null,
        }
        for (const [text, expected] of Object.entries(cases)) assert.equal(parseExpression(text), expected, text)
    })

    it("writes a whole number in another base, without bc", async () => {
        const cases = { "255 to hex": "0xFF", "10 in Binary": "0b1010", "8 as octal": "0o10", "0xff to dec": "255", "0b101 to hex": "0x5", "12 to dec": null, "3.5 to hex": null, "10 to december": null, "-1 to hex": null }
        for (const [text, expected] of Object.entries(cases)) assert.equal(inBase(text), expected, text)
        const made = launcher()
        await type(made, "255 to hex")
        assert.deepEqual([made.host.view.rows.map(({ label, description }) => [label, description]), made.host.execs], [[["0xFF", "255 to hex ="]], []])
    })

    it("asks for a sum when Copy runs by id, and copies a number it is given", async () => {
        const made = launcher()
        await made.kernel.executeCommand("calculator.copy", { number: "42" })
        made.kernel.executeCommand("calculator.copy")
        await tick()
        await type(made, "2+3*4")
        await made.host.pick("14")
        assert.deepEqual(made.copied, ["42", "14"])
    })
})
