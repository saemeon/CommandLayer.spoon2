// Changes one value in the text of a JSON file with comments. Everything else in the text, comments
// and layout included, stays as the person wrote it.

"use strict"

const jsonc = require("./jsonc.js")
const parser = /** @type {any} */ (require("./jsonc-parser/parser.js"))

const PARSE = { allowTrailingComma: true }

const unchanged = (text, error = null) => ({ text, error })
const replaced = (text, from, to, by) => text.slice(0, from) + by + text.slice(to)
const endOf = (node) => node.offset + node.length

// The white space at the start of the line an offset is in.
const indentAt = (text, offset) => /^[ \t]*/.exec(text.slice(text.lastIndexOf("\n", offset - 1) + 1))[0]

// One step of the file's own indentation, or four spaces.
function stepOf(text) {
    const first = /\n([ \t]+)\S/.exec(text)
    return first ? first[1] : "    "
}

const written = (value, indent, step) => JSON.stringify(value, null, step).replace(/\n/g, `\n${indent}`)

// The offset behind white space and comments.
function behindTrivia(text, offset) {
    return offset + /^(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/.exec(text.slice(offset))[0].length
}

// The offset behind a comment on the rest of the line, which belongs to what is before it.
function behindLineComment(text, offset) {
    return offset + (/^[ \t]*(?:\/\/[^\n]*|\/\*[^\n]*?\*\/(?=[ \t]*(?:\r?\n|$)))/.exec(text.slice(offset))?.[0].length ?? 0)
}

// Adds a child as the last one of an object or a list.
function append(text, parent, child) {
    const step = stepOf(text)
    const last = parent.children?.at(-1)
    if (!last) {
        const close = endOf(parent) - 1
        const outer = indentAt(text, parent.offset)
        const inside = text.slice(parent.offset + 1, close).trimEnd()
        return text.slice(0, parent.offset + 1) + inside + `\n${outer}${step}${child(outer + step, step)}\n${outer}` + text.slice(close)
    }
    const oneLine = !text.slice(parent.offset, endOf(parent)).includes("\n")
    const next = behindTrivia(text, endOf(last))
    const comma = text[next] === ","
    if (oneLine) return replaced(text, endOf(last), endOf(last), `, ${child("", undefined)}`)
    const indent = indentAt(text, last.offset)
    const at = behindLineComment(text, comma ? next + 1 : endOf(last))
    const added = `\n${indent}${child(indent, step)}${comma ? "," : ""}`
    const longer = replaced(text, at, at, added)
    return comma ? longer : replaced(longer, endOf(last), endOf(last), ",")
}

// Takes a child out with its comma, and its line when nothing else is on it.
function remove(text, node) {
    const next = behindTrivia(text, endOf(node))
    // A comment between the value and its comma stays.
    const between = text[next] === "," ? text.slice(endOf(node), next).trim() : ""
    const to = text[next] === "," ? next + 1 : endOf(node)
    const shorter = replaced(text, node.offset, to, between)
    const start = shorter.lastIndexOf("\n", node.offset - 1) + 1
    const end = shorter.indexOf("\n", node.offset)
    const line = shorter.slice(start, end < 0 ? undefined : end)
    if (line.trim() !== "" || end < 0) return shorter
    return shorter.slice(0, start) + shorter.slice(end + 1)
}

/**
 * Sets or removes one value.
 * @param {string | null} text The file's text; null or empty for no file yet
 * @param {(string | number)[]} path The way to the value: names in objects, numbers in lists, -1 for
 *   a new last entry of a list. Objects that are missing on the way are made
 * @param {any} value `undefined` removes what is there, and an object that is empty afterwards
 * @returns {{ text: string, error: string | null }} The new text, or the old one and what is wrong with it
 */
function set(text, path, value) {
    const old = text ?? ""
    const { value: whole, error } = jsonc.parse(old)
    if (error) return unchanged(old, error)
    if (whole === undefined) {
        if (value === undefined) return unchanged(old)
        const empty = path[0] === -1 ? "[\n]\n" : "{\n}\n"
        return set(old.trim() === "" ? empty : `${old.trimEnd()}\n${empty}`, path, value)
    }
    const root = parser.parseTree(old, [], PARSE)
    let node = root
    for (const [index, key] of path.entries()) {
        const found = key === -1 ? undefined
            : node.type === "object" ? node.children.find((each) => each.children[0].value === key)?.children[1]
                : node.type === "array" ? node.children[/** @type {number} */ (key)] : undefined
        if (found) { node = found; continue }
        if (value === undefined) return unchanged(old)
        if (node.type !== (typeof key === "number" ? "array" : "object")) return unchanged(old, `${path.slice(0, index).join(".") || "the file"} does not hold ${typeof key === "number" ? "a list" : "an object"}`)
        const rest = path.slice(index + 1).reduceRight((inner, name) => typeof name === "number" ? [inner] : { [name]: inner }, value)
        return { text: append(old, node, (indent, step) => (typeof key === "number" ? "" : `${JSON.stringify(key)}: `) + written(rest, indent, step)), error: null }
    }
    if (value !== undefined) {
        return { text: replaced(old, node.offset, endOf(node), written(value, indentAt(old, node.offset), stepOf(old))), error: null }
    }
    if (path.length === 0) return unchanged(old, "the whole file cannot be removed")
    const child = node.parent.type === "property" ? node.parent : node
    const siblings = child.parent.children.length
    if (siblings === 1 && child.parent.type === "object" && path.length > 1) return set(old, path.slice(0, -1), undefined)
    return { text: remove(old, child), error: null }
}

module.exports = { set }
