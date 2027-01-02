// The answers of `qalc` to the texts of the examples.

"use strict"

const ANSWERS = { "5 miles to km": "8.04672 km", "20 USD to CHF": "CHF 16.64" }

module.exports = { answers: (command, args) => command === "qalc" ? { stdout: `${ANSWERS[args.at(-1)] ?? args.at(-1)}\n` } : undefined }
