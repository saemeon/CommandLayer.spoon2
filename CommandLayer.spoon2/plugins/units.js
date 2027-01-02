/**
 * Type `5 miles to km` or `20 usd to chf`, and the result is a row. `Update Exchange Rates` gets the rates of today. `Paste` under `cmd+k` writes the result into the app in front; the plugin Calculator brings that command.
 *
 * ```launcher
 * # A length in another unit
 * type 5 miles to km
 * ```
 *
 * ```launcher
 * # An amount in another currency
 * type 20 usd to chf
 * ```
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): A result also has the commands for a text, such as Show in Large Type and Translate.
 * - 0.1.1 (2027-01-02): Shows a converted currency also where the Mac's region writes its name first, as in `CHF 16.64`.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `number`.
 * - The source `units.answer` in the root; `units.updateRates`.
 */

// Units and currencies typed into the launcher, answered by qalc as one row that can be copied.

"use strict"

// qalc can run other programs (`command(...)`), so only a number and two units ever reach it: a unit
// is one word, with no space, bracket or quote.
const NUMBER = String.raw`-?\d[\d.,]*`
const UNIT = String.raw`[a-zµ°€$£¥]+[23]?(?:/[a-z]+[23]?)?`
const CONVERSION = new RegExp(`^(?:(${NUMBER})\\s*(${UNIT})|([€$£¥])\\s*(${NUMBER}))\\s+(?:to|in|into|as)\\s+(${UNIT})$`, "i")

// Where the Mac's region writes the currency first, qalc says "CHF 16.64".
const ANSWER = /^(?:≈|approx\.)?\s*[-−]?\s*(?:[€$£¥]|[A-Z]{3}\s)?\s*[-−]?[\d.,]/

// Currency codes are upper case to qalc, and these are typed in lower case.
const CURRENCIES = "usd eur gbp chf jpy cad aud nzd sek nok dkk pln czk huf ron try inr cny hkd sgd krw brl mxn zar thb idr ils php myr isk btc".split(" ")
const named = (unit) => CURRENCIES.includes(unit.toLowerCase()) ? unit.toUpperCase() : unit

/**
 * The conversion that a text asks for, as qalc reads it.
 * @param {string} text
 * @returns {string | null}
 */
function parseConversion(text) {
    const found = CONVERSION.exec(text.trim())
    if (!found) return null
    const [, number, unit, sign, amount, into] = found
    return `${number ?? amount} ${named(unit ?? sign)} to ${named(into)}`
}

function plugin(cl) {
    async function answer(conversion, signal) {
        const { code, stdout, stderr } = await cl.exec("qalc", ["-t", "-m", "1000", conversion], { signal })
        const result = stdout.trim()
        // What it does not know it repeats, or complains about.
        if (signal?.aborted || code !== 0 || stderr.trim() || result.includes("\n") || !ANSWER.test(result)) return []
        return [{ kind: "number", id: result, text: result, label: result, description: `${conversion} =`, icon: { symbol: "ruler" }, command: "system.copy", args: { text: result } }]
    }

    return {
        name: "units", displayName: "Units and Currencies", version: "0.1.2",
        description: "Converts what you type in the launcher, such as 5 miles to km or 20 usd to chf. Pick the row to copy the result. The command line tool qalc works it out on this Mac, with the exchange rates of its last update.",
        categories: ["Answers and Dates"],
        privacy: "Nothing but a request for the exchange rates when you update them.",
        links: { qalc: "https://qalculate.github.io" },
        requires: ["qalcInstalled"],
        context: { qalcInstalled: { title: "Qalculate", instant: true, get: () => cl.host.hasProgram("qalc"), hint: "brew install libqalculate" } },
        kinds: { number: "text" },
        commands: [{
            id: "units.updateRates", title: "Update Exchange Rates", description: "Downloads the exchange rates of today.", category: "Units", keywords: ["currency", "money"], icon: { symbol: "arrow.triangle.2.circlepath" },
            run: async () => {
                const { code } = await cl.exec("qalc", ["-e", "-t", "1 EUR to USD"])
                cl.alert(code === 0 ? "The exchange rates are up to date" : "The exchange rates could not be updated; is qalc installed?")
            },
        }],
        sources: {
            "units.answer": {
                mode: "search", kinds: ["number"], pickers: ["root"],
                rows: (query, ctx, signal) => {
                    const conversion = parseConversion(query)
                    return conversion ? answer(conversion, signal) : []
                },
            },
        },
    }
}

module.exports = Object.assign(plugin, { parseConversion })
