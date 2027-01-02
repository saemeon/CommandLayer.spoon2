// Texts of someone else as rows that cannot be picked, for a question that a person should read before
// they say yes: the field shows only the beginning of a long question.

"use strict"

// What is read in one row of a narrow list.
const ROW = /.{1,80}/gu

/**
 * @param {{ text: string, about: string }[]} facts
 * @returns {{ label: string, description: string, key: string, enabled: false }[]} A long text in
 *   several rows, so that nothing is hidden by its length, and with a sign in place of what is not seen
 */
const textRows = (facts) => facts.flatMap(({ text, about }) => {
    const line = text.replace(/\r?\n/g, " ⏎ ").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "\uFFFD").replace(/\s{2,}/gu, " ").trim()
    return (line.match(ROW) ?? []).map((label, index) => ({ label, description: index ? `${about}, continued` : about }))
}).map((row, index) => ({ ...row, key: `text:${index}`, enabled: /** @type {false} */ (false) }))

module.exports = { textRows }
