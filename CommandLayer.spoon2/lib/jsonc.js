// JSON with comments and trailing commas, as VS Code's settings.json allows, read by the parser
// that VS Code uses. The parser names a mistake by a number; the words for a person are here.

"use strict"

const parser = /** @type {any} */ (require("./jsonc-parser/parser.js"))

const OPTIONS = { allowTrailingComma: true, allowEmptyContent: true }

const NOT_A_VALUE = () => "this is no value. A text needs double quotes around it"

// By the parser's number (`ParseErrorCode`). Each gets the text at the place of the mistake, and
// repeats none of it: it can be a part of a password.
/** @type {Record<number, (word: string) => string>} */
const MESSAGES = {
    1: NOT_A_VALUE,
    2: () => "this is no number",
    3: () => "a name in double quotes is missing",
    4: (word) => word === "," ? "there is a comma too many" : "a value is missing",
    5: () => "a colon is missing after the name",
    6: (word) => /^[}\]]$/.test(word) ? `a closing ${word === "}" ? "]" : "}"} is missing` : "a comma is missing",
    7: () => "a closing } is missing",
    8: () => "a closing ] is missing",
    9: () => "there is something after the end",
    10: NOT_A_VALUE,
    11: () => "a comment has no end, which is */",
    12: () => "a text has no closing double quote on its line",
    13: () => "this number is not complete",
    14: () => "\\u needs four digits or letters from a to f after it",
    15: () => "there is no such escape. Write \\\\ for a backslash",
    16: () => "a text holds a character that has to be written as an escape, such as \\t for a tab",
}

/**
 * Parses JSON with comments.
 * @param {string} text
 * @returns {{ value: any, error: string | null }} The value, or the first mistake with its line and
 *   column. A text of only comments is an empty one, which is no mistake
 */
function parse(text) {
    /** @type {{ error: number, offset: number, length: number }[]} */
    const mistakes = []
    const value = parser.parse(text, mistakes, OPTIONS)
    // What follows is mostly a result of the first.
    const [first] = mistakes
    if (!first) return { value, error: null }
    const before = text.slice(0, first.offset).split("\n")
    const word = text.slice(first.offset, first.offset + first.length)
    return { value: undefined, error: `line ${before.length}, column ${before[before.length - 1].length + 1}: ${MESSAGES[first.error]?.(word) ?? "this cannot be read"}` }
}

module.exports = { parse }
