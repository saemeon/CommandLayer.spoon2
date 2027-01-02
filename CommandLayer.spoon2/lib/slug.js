// A name as a part of a command id.

"use strict"

/**
 * Writes a name as a part of a command id: "Next video" is "nextVideo".
 * @param {any} text
 * @returns {string} Empty for what is not a text with a letter or a digit
 */
function slug(text) {
    const words = typeof text === "string" ? text.match(/[\p{L}\p{N}]+/gu) ?? [] : []
    return words.map((word, index) => index === 0 ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1).toLowerCase()).join("")
}

/** A regular expression as it stands between the slashes of a `when` clause. */
const clausePattern = (match) => match.replace(/\\[^]|\//g, (found) => found === "/" ? "\\/" : found)

module.exports = { slug, clausePattern }
