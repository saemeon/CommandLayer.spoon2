// JSON with comments and trailing commas, as VS Code's settings.json allows.

"use strict"

/**
 * Removes comments and trailing commas, keeping every line break so a parse error still
 * names the right line.
 * @param {string} text
 * @returns {string}
 */
function strip(text) {
    // Pass 1: comments become white space; strings are copied as they are.
    const parts = []
    let i = 0
    while (i < text.length) {
        const c = text[i]
        if (c === '"') {
            let j = i + 1
            while (j < text.length && text[j] !== '"') j += text[j] === "\\" ? 2 : 1
            parts.push({ string: true, text: text.slice(i, j + 1) })
            i = j + 1
        } else if (c === "/" && text[i + 1] === "/") {
            while (i < text.length && text[i] !== "\n") i++
        } else if (c === "/" && text[i + 1] === "*") {
            const end = text.indexOf("*/", i + 2)
            const comment = text.slice(i, end < 0 ? text.length : end + 2)
            parts.push({ string: false, text: comment.replace(/[^\n]/g, "") })
            i += comment.length
        } else {
            let j = i + 1
            while (j < text.length && text[j] !== '"' && text[j] !== "/") j++
            parts.push({ string: false, text: text.slice(i, j) })
            i = j
        }
    }
    // Pass 2: a comma with only white space before a closing bracket goes.
    for (let p = 0; p < parts.length; p++) {
        if (parts[p].string) continue
        parts[p].text = parts[p].text.replace(/,(\s*)(?=[}\]])/g, "$1")
        // The comma and its bracket may be in two parts, with a comment between them.
        const trailing = /,(\s*)$/.exec(parts[p].text)
        if (!trailing) continue
        let q = p + 1
        while (q < parts.length && !parts[q].string && parts[q].text.trim() === "") q++
        if (q < parts.length && !parts[q].string && /^\s*[}\]]/.test(parts[q].text)) {
            parts[p].text = parts[p].text.slice(0, trailing.index) + trailing[1]
        }
    }
    return parts.map((part) => part.text).join("")
}

/**
 * Parses JSON with comments.
 * @param {string} text
 * @returns {{ value: any, error: string | null }} The value, or what is wrong with the text
 */
function parse(text) {
    const json = strip(text)
    // A file with everything commented out is an empty one, which is no mistake.
    if (json.trim() === "") return { value: undefined, error: null }
    try {
        return { value: JSON.parse(json), error: null }
    } catch (error) {
        return { value: undefined, error: error.message }
    }
}

module.exports = { parse, strip }
