// The largest letters in which a text fits into a box. Pure: the widths are given to it.

"use strict"

const LINE_HEIGHT = 1.25

/**
 * Breaks a text into lines between its words.
 * @param {string} text
 * @param {number} width In the unit of `widthOf`
 * @param {(text: string) => number} widthOf
 * @returns {{ lines: string[], isWhole: boolean }} `isWhole` is false when a word is wider than the box
 */
function wrap(text, width, widthOf) {
    const lines = []
    let isWhole = true
    for (const paragraph of text.split("\n")) {
        let line = ""
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
            if (widthOf(word) > width) isWhole = false
            const longer = line ? `${line} ${word}` : word
            if (line && widthOf(longer) > width) { lines.push(line); line = word } else line = longer
        }
        lines.push(line)
    }
    return { lines, isWhole }
}

/**
 * @param {string} text
 * @param {{ w: number, h: number }} box
 * @param {(text: string) => number} widthOf The width of a text in letters of the size 1
 * @param {{ smallest: number, largest: number }} sizes
 * @returns {{ size: number, lines: string[], height: number }}
 */
function fit(text, box, widthOf, { smallest, largest }) {
    const at = (size) => ({ size, ...wrap(text, box.w / size, widthOf) })
    let [low, high] = [smallest, largest]
    while (low < high) {
        const middle = Math.ceil((low + high) / 2)
        const { lines, isWhole } = at(middle)
        if (isWhole && lines.length * middle * LINE_HEIGHT <= box.h) low = middle
        else high = middle - 1
    }
    const { size, lines } = at(low)
    return { size, lines, height: lines.length * size * LINE_HEIGHT }
}

module.exports = { fit, LINE_HEIGHT }
