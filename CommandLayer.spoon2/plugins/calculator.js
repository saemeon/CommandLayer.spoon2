/**
 * Type a sum in the first list, and the result is a row. Pick it to copy it. `Paste` under `cmd+k` writes it into the app in front.
 *
 * Percentages work as on a pocket calculator: `20% of 80` is 16, `80 + 20%` is 96 and `80 - 20%` is 64. After plus and minus, the percentage is of all that stands before it, so `50 + 30 + 20%` is 96. It has to be at the end of the sum.
 *
 * | Type | It means |
 * | --- | --- |
 * | `3 x 4`, `3 × 4`, `12 ÷ 4` | `3 * 4`, `12 / 4` |
 * | `10k * 3` | `10000 * 3` |
 * | `2pi`, `sin(pi/2)` | `2 * 3.14159…` |
 * | `0x1f + 1` | `31 + 1` |
 * | `255 to hex`, `10 to binary`, `8 to octal`, `0xff to decimal` | The number written in another way: `0xFF`, `0b1010`, `0o10`, `255` |
 *
 * Numbers are read as your Mac's region writes them. Where the decimal sign is a point, `1,000 + 5` is 1005. Where it is a comma, `1.000,5 + 5` is 1005,5, and `1.000` is a thousand. The row shows the sum as it was read.
 *
 * ```launcher
 * # A sum is worked out while you type it
 * type 84 * 1.19 + 12
 * ```
 *
 * ## Changelog
 *
 * - 0.2.2 (2027-01-02): `cmd+return` pastes the result.
 * - 0.2.1 (2027-01-02): A result also has the commands for a text, such as Show in Large Type and Translate.
 * - 0.2.0 (2027-01-02): Reads `1,000 + 5`, `10k * 3`, `2pi`, `3 x 4` and `255 to hex`, and numbers as your region writes them. `Paste`, under `cmd+k` on a result, writes it into the app in front.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `number`.
 * - `calculator.copy` and `calculator.paste` with `{ number }`. They also take the answers of [Units and Currencies](units.md) and [Dates and Times](dates.md).
 */

// Arithmetic typed into the launcher, answered by bc as one row that can be copied.

"use strict"

// The functions of `bc -l`: square root, sine, cosine, arctangent, natural logarithm and
// exponential. No other letters are sent: bc is a language, and `while (1) {}` is valid in it.
const FUNCTION = /(?:sqrt|s|c|a|l|e)\s*\(/g

// The names that people type, and bc's own. Its logarithm is the natural one, and its angles are in radians.
const NAMES = { sin: "s", cos: "c", arctan: "a", atan: "a", ln: "l", exp: "e" }
const NAMED = /\b(sin|cos|arctan|atan|ln|exp)(?=\s*\()/g

// No %: under -l bc takes a remainder at scale 20, so 17 % 5 is 0. A percentage is written out before.
const ARITHMETIC = /^[\d\s+\-*/^().]+$/
// 2027-03-01 - 2027-01-01 is a question about dates, and a number has one point.
const DATE = /\d{4}-\d{2}-\d{2}|\d\.\d+\./
const PERCENT_OF = /^(\d*\.?\d+)\s*%\s*of\s+(.+)$/
const PERCENT_LAST = /^(.*[\d)%])\s*([+\-*/])\s*(\d*\.?\d+)\s*%$/

/**
 * Writes a percentage as bc can work it out. After + and - it is a share of all that stands before.
 * @param {string} expression
 * @returns {string} The same text when it has no percentage in a place that is known
 */
function withoutPercent(expression) {
    if (!expression.includes("%")) return expression
    const last = PERCENT_LAST.exec(expression)
    if (!last) {
        const of = PERCENT_OF.exec(expression)
        return of ? `${of[1]}/100*${withoutPercent(of[2])}` : expression
    }
    const [, before, operator, percent] = last
    const rest = withoutPercent(before)
    return /[+-]/.test(operator) ? `(${rest})*(1${operator}${percent}/100)` : `${rest}${operator}(${percent}/100)`
}

// A trailing "=" is how people finish typing a sum.
const typed = (query) => query.replace(/\s*=\s*$/, "").trim()

// How the Mac's region writes 1.5. All regions have one of these two.
const decimalSign = () => new Intl.NumberFormat().formatToParts(1.5).some(({ type, value }) => type === "decimal" && value === ",") ? "," : "."

// Thousands in groups of three. The sign between them is never the decimal one: 0,500 and 1,5 are no groups.
const GROUPED = {
    ".": /(?<![\d.,])[1-9]\d{0,2}([,'’ \u00a0\u202f])\d{3}(?:\1\d{3})*(?!\1?\d)/g,
    ",": /(?<![\d.,])[1-9]\d{0,2}([.'’ \u00a0\u202f])\d{3}(?:\1\d{3})*(?!\1?\d)/g,
}

/**
 * Writes the numbers of a text as bc reads them: `1,000.5` or `1.000,5` is 1000.5.
 * @param {string} text
 * @param {string} decimal The decimal sign of the region
 */
function plainNumbers(text, decimal) {
    const plain = text.replace(GROUPED[decimal], (number) => number.replace(/\D/g, ""))
    return decimal === "," ? plain.replace(/,(?=\d)/g, ".") : plain
}

const PI = "3.14159265358979323846"
// Not by a product, so that 10k alone stays a number and no sum. Rounded, as 1.005 * 1000 is 1004.9999999999999.
const thousands = (digits) => String(Number((Number(digits) * 1000).toPrecision(15)))

/** Writes what people type in a sum as bc reads it. Each step needs the one before, as the x of 0x1f is no sign. */
const inFull = (text) => text
    .replace(/\b0x[\da-f]+\b/g, (number) => String(BigInt(number)))
    .replace(/(\d*\.?\d+)k\b/g, (_, digits) => thousands(digits))
    .replace(/([\d)])?\s*(?<![a-z])(?:pi|π)(?![a-z\d])/g, (_, before) => before ? `${before}*${PI}` : PI)
    .replace(/(?<=[\d)])\s*[x×]\s*(?=[\d(.])/g, "*").replace(/÷/g, "/")

const BASES = { hex: 16, bin: 2, oct: 8, dec: 10 }
const PREFIXES = { 16: "0x", 2: "0b", 8: "0o", 10: "" }
const IN_BASE = /^(0x[\da-f]+|0b[01]+|0o[0-7]+|\d+) (?:to|in|as) (?:(hex)(?:adecimal)?|(bin)(?:ary)?|(oct)(?:al)?|(dec)(?:imal)?)$/

/**
 * A whole number in another base, such as `255 to hex`.
 * @param {string} text
 * @returns {string | null} null for any other text, and for a number that is written that way already
 */
function inBase(text) {
    const [, number, ...names] = IN_BASE.exec(text.toLowerCase().replace(/\s+/g, " ")) ?? []
    if (!number) return null
    const base = BASES[names.find(Boolean)]
    const made = PREFIXES[base] + BigInt(number).toString(base).toUpperCase()
    return made.toLowerCase() === number ? null : made
}

/**
 * The expression worth asking bc about: digits with an operator, a percentage or a function call.
 * @param {string} query Its numbers with a decimal point and nothing between the thousands
 * @returns {string | null} null for a plain number and for anything that is not arithmetic
 */
function parseExpression(query) {
    const expression = withoutPercent(inFull(typed(query).toLowerCase()).replace(NAMED, (name) => NAMES[name]))
    const bare = expression.replace(FUNCTION, "(")
    return ARITHMETIC.test(bare) && !DATE.test(bare) && /\d/.test(bare) && /[+\-*/^(]/.test(bare) ? expression : null
}

/**
 * Reads the number bc printed. bc fills its scale with zeros (2.50000000000000000000), leaves
 * out the zero before a point (-.5) and breaks a long number with a backslash.
 * @param {string} stdout
 * @returns {string | null} null when it is not one number
 */
function parseAnswer(stdout) {
    let number = stdout.replace(/\\\n/g, "").trim()
    if (!/^-?\d*\.?\d*$/.test(number) || !/\d/.test(number)) return null
    if (number.includes(".")) number = number.replace(/0+$/, "").replace(/\.$/, "")
    number = number.replace(/^(-?)\./, "$10.")
    return ["", "-", "-0"].includes(number) ? "0" : number
}

function plugin(cl) {
    // The sum is shown because the kernel keeps this row until the next sum is answered.
    const rowOf = (answer, sum) => ({ kind: "number", id: answer, text: answer, label: answer, description: `${sum} =`, icon: { symbol: "equal" }, command: "calculator.copy" })

    async function answerRows(expression, sum, signal) {
        const result = await cl.exec("/usr/bin/bc", ["-l"], { input: `${expression}\n`, signal })
        if (signal?.aborted || result.code !== 0 || result.stderr) return []
        const answer = parseAnswer(result.stdout)
        if (answer === null) return []
        return [rowOf(answer.replace(".", decimalSign()), sum)]
    }

    return {
        name: "calculator", displayName: "Calculator", version: "0.2.2",
        description: "Works out a sum as you type it, such as 12*7, 80 + 20%, 20% of 80, 10k x 3, 255 to hex, sqrt(2), ln(10) or sin(1), with angles in radians. The sum is done by bc. Pick the row to copy the result.",
        categories: ["Answers and Dates"],
        permissions: { "Control of Other Apps": "to paste" },
        links: { bc: "https://github.com/gavinhoward/bc" },
        kinds: { number: "text" },
        commands: [{
            id: "calculator.copy", title: "Copy", category: "Calculator", icon: { symbol: "doc.on.doc" }, palette: false,
            args: { number: { kind: "number", placeholder: "Type a sum" } },
            run: ({ number }) => cl.executeCommand("system.copy", { text: number.id ?? number }),
        }, {
            id: "calculator.paste", title: "Paste", category: "Calculator", icon: { symbol: "doc.on.clipboard" }, palette: false,
            args: { number: { kind: "number", placeholder: "Type a sum" } },
            run: ({ number }) => cl.executeCommand("system.paste", { text: number.id ?? number }),
        }],
        keybindings: [{ key: "cmd+enter", command: "calculator.paste", when: "viewItem == 'number'" }],
        sources: {
            "calculator.answer": {
                mode: "search", kinds: ["number"], pickers: ["root"],
                // Plain words are answered at once: a promise would show "Searching…".
                rows: (query, ctx, signal) => {
                    const sum = plainNumbers(typed(query), decimalSign())
                    const number = inBase(sum)
                    if (number) return [rowOf(number, sum)]
                    const expression = parseExpression(sum)
                    return expression ? answerRows(expression, sum, signal) : []
                },
            },
        },
    }
}

module.exports = Object.assign(plugin, { plainNumbers, inBase, parseExpression, parseAnswer })
