// Arithmetic typed into the launcher, answered by bc as one row that can be copied.

"use strict"

// The functions of `bc -l`: square root, sine, cosine, arctangent, natural logarithm and
// exponential. No other letters are sent: bc is a language, and `while (1) {}` is valid in it.
const FUNCTION = /(?:sqrt|s|c|a|l|e)\s*\(/g

// No %: under -l bc takes a remainder at scale 20, so 17 % 5 is 0.
const ARITHMETIC = /^[\d\s+\-*/^().]+$/

/**
 * The expression worth asking bc about: digits with an operator or a function call.
 * @param {string} query
 * @returns {string | null} null for a plain number and for anything that is not arithmetic
 */
function parseExpression(query) {
    // A trailing "=" is how people finish typing a sum.
    const expression = query.toLowerCase().replace(/\s*=\s*$/, "").trim()
    const bare = expression.replace(FUNCTION, "(")
    return ARITHMETIC.test(bare) && /\d/.test(bare) && /[+\-*/^(]/.test(bare) ? expression : null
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
    async function answerRows(expression, signal) {
        const result = await cl.exec("/usr/bin/bc", ["-l"], { input: `${expression}\n`, signal })
        if (signal?.aborted || result.code !== 0 || result.stderr) return []
        const answer = parseAnswer(result.stdout)
        if (answer === null) return []
        // The expression is shown because the kernel keeps this row until the next sum is answered.
        return [{ kind: "number", id: answer, label: answer, description: `${expression} =`, icon: { symbol: "equal" }, command: "calculator.copy" }]
    }

    return {
        name: "calculator", displayName: "Calculator",
        description: "Works out a sum as you type it in the launcher, also with roots, logarithms and sines. Pick the row to copy the result. The command line tool bc does the sum.",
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
                    return expression ? answerRows(expression, signal) : []
                },
            },
        },
    }
}

module.exports = Object.assign(plugin, { parseExpression, parseAnswer })
