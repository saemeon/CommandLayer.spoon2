/**
 * Type a sum in the first list, and the result is a row. Pick it to copy it. Percentages work as on a pocket calculator: `20% of 80` is 16, `80 + 20%` is 96 and `80 - 20%` is 64. After plus and minus, the percentage is of all that stands before it, so `50 + 30 + 20%` is 96. It has to be at the end of the sum.
 *
 * ```launcher
 * # A sum is worked out while you type it
 * type 84 * 1.19 + 12
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `number`.
 * - `calculator.copy` with `{ number }`.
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

/**
 * The expression worth asking bc about: digits with an operator, a percentage or a function call.
 * @param {string} query
 * @returns {string | null} null for a plain number and for anything that is not arithmetic
 */
function parseExpression(query) {
    const expression = withoutPercent(typed(query).toLowerCase().replace(NAMED, (name) => NAMES[name]))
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
    async function answerRows(expression, sum, signal) {
        const result = await cl.exec("/usr/bin/bc", ["-l"], { input: `${expression}\n`, signal })
        if (signal?.aborted || result.code !== 0 || result.stderr) return []
        const answer = parseAnswer(result.stdout)
        if (answer === null) return []
        // The sum is shown because the kernel keeps this row until the next sum is answered.
        return [{ kind: "number", id: answer, label: answer, description: `${sum} =`, icon: { symbol: "equal" }, command: "calculator.copy" }]
    }

    return {
        name: "calculator", displayName: "Calculator", version: "0.1.0",
        description: "Works out a sum as you type it, such as 12*7, 80 + 20%, 20% of 80, sqrt(2), ln(10) or sin(1), with angles in radians. The sum is done by bc. Pick the row to copy the result.",
        categories: ["Answers and Dates"],
        links: { bc: "https://github.com/gavinhoward/bc" },
        commands: [{
            id: "calculator.copy", title: "Copy", category: "Calculator", icon: { symbol: "doc.on.doc" }, palette: false,
            args: { number: { kind: "number", placeholder: "Type a sum" } },
            run: ({ number }) => cl.executeCommand("system.copy", { text: number.id ?? number }),
        }],
        sources: {
            "calculator.answer": {
                mode: "search", kinds: ["number"], pickers: ["root"],
                // Plain words are answered at once: a promise would show "Searching…".
                rows: (query, ctx, signal) => {
                    const expression = parseExpression(query)
                    return expression ? answerRows(expression, typed(query), signal) : []
                },
            },
        },
    }
}

module.exports = Object.assign(plugin, { parseExpression, parseAnswer })
