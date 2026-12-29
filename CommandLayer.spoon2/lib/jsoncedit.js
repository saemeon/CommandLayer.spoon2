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
    return offset + (/^[ \t]*(?:\/\/[^\n]*|\/\*(?:(?!\*\/)[^\n])*\*\/(?=[ \t]*(?:\r?\n|$)))/.exec(text.slice(offset))?.[0].length ?? 0)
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
    // A comment between the value and its comma stays, on a line of its own when it runs to the line's end.
    const comment = text[next] === "," ? text.slice(endOf(node), next).trim() : ""
    const between = /(?:^|\n)[^\n]*\/\/[^\n]*$/.test(comment) ? `${comment}\n` : comment
    const to = text[next] === "," ? next + 1 : endOf(node)
    const shorter = replaced(text, node.offset, to, between)
    const start = shorter.lastIndexOf("\n", node.offset - 1) + 1
    const end = shorter.indexOf("\n", node.offset)
    const line = shorter.slice(start, end < 0 ? undefined : end)
    if (line.trim() !== "" || end < 0) return shorter
    return shorter.slice(0, start) + shorter.slice(end + 1)
}

const childOf = (node, key) => node?.type === "object" ? node.children.findLast((each) => each.children[0].value === key)?.children[1]
    : node?.type === "array" ? node.children[/** @type {number} */ (key)] : undefined
const nodeAt = (text, path) => path.reduce(childOf, parser.parseTree(text, [], PARSE))
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value)
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Takes out what is at a path. A name that is there twice goes twice, as the first would count then.
function drop(text, path) {
    let left = text
    for (let node = nodeAt(left, path); node; node = typeof path.at(-1) === "string" ? nodeAt(left, path) : undefined) {
        left = remove(left, node.parent.type === "property" ? node.parent : node)
    }
    return left
}

// Makes a value of the file into another one and changes only the parts that differ, so that the
// comments between the others stay.
function update(text, path, from, to) {
    if (same(from, to)) return text
    const whole = () => {
        const node = nodeAt(text, path)
        return replaced(text, node.offset, endOf(node), written(to, indentAt(text, node.offset), stepOf(text)))
    }
    if (Array.isArray(from) && Array.isArray(to) && to.length) {
        let left = text
        let first = 0
        while (first < from.length && first < to.length && same(from[first], to[first])) first++
        const gone = Math.max(0, from.length - to.length)
        // When entries went, those behind them moved up; otherwise each is compared with the one in its place.
        const isCut = gone > 0 && same(from.slice(first + gone), to.slice(first))
        if (isCut) {
            for (let index = first + gone - 1; index >= first; index--) left = drop(left, [...path, index])
            return left
        }
        for (let index = from.length - 1; index >= to.length; index--) left = drop(left, [...path, index])
        for (let index = first; index < to.length; index++) left = index < from.length ? update(left, [...path, index], from[index], to[index]) : add(left, path, "", to[index])
        return left
    }
    if (isObject(from) && isObject(to) && Object.keys(to).length) {
        const kept = Object.keys(from).filter((key) => Object.hasOwn(to, key))
        const added = Object.keys(to).filter((key) => !Object.hasOwn(from, key))
        // A new order of the names cannot be made in parts.
        if (!same([...kept, ...added], Object.keys(to))) return whole()
        let left = text
        for (const key of kept) left = update(left, [...path, key], from[key], to[key])
        for (const key of added) left = add(left, path, `${JSON.stringify(key)}: `, to[key])
        for (const key of Object.keys(from)) if (!Object.hasOwn(to, key)) left = drop(left, [...path, key])
        return left
    }
    return whole()
}

const add = (text, path, name, value) => append(text, nodeAt(text, path), (indent, step) => name + written(value, indent, step))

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
    const made = edit(old, path, value)
    if (made.error || made.text === old) return made
    // The file's own line ends.
    const after = /\r\n/.test(old) && !/(?:^|[^\r])\n/.test(old) ? made.text.replace(/\r?\n/g, "\r\n") : made.text
    // A file that would not read, or would say something else, is never given back.
    const { value: now, error } = jsonc.parse(after)
    // A new last entry has no index here, and behind an entry that went the next one has moved up.
    const isKnown = !path.includes(-1) && (value !== undefined || path.every((key) => typeof key === "string"))
    if (error || (isKnown && !same(path.reduce((inner, key) => inner?.[key], now), value))) return unchanged(old, "the change could not be made safely; change it in the file")
    return { text: after, error: null }
}

function edit(old, path, value) {
    const { value: whole, error } = jsonc.parse(old)
    if (error) return unchanged(old, error)
    if (whole === undefined) {
        if (value === undefined) return unchanged(old)
        const empty = path[0] === -1 ? "[\n]\n" : "{\n}\n"
        return edit(old.trim() === "" ? empty : `${old.trimEnd()}\n${empty}`, path, value)
    }
    let node = parser.parseTree(old, [], PARSE)
    let current = whole
    for (const [index, key] of path.entries()) {
        const found = key === -1 ? undefined : childOf(node, key)
        if (found) { node = found; current = current[key]; continue }
        if (value === undefined) return unchanged(old)
        if (node.type !== (typeof key === "number" ? "array" : "object")) return unchanged(old, `${path.slice(0, index).join(".") || "the file"} does not hold ${typeof key === "number" ? "a list" : "an object"}`)
        const rest = path.slice(index + 1).reduceRight((inner, name) => typeof name === "number" ? [inner] : { [name]: inner }, value)
        return { text: add(old, path.slice(0, index), typeof key === "number" ? "" : `${JSON.stringify(key)}: `, rest), error: null }
    }
    if (value !== undefined) return { text: update(old, path, current, value), error: null }
    if (path.length === 0) return unchanged(old, "the whole file cannot be removed")
    const left = drop(old, path)
    const parent = nodeAt(left, path.slice(0, -1))
    // An object that is empty goes too, unless a comment is in it.
    const isEmpty = parent.type === "object" && !parent.children.length && left.slice(parent.offset + 1, endOf(parent) - 1).trim() === ""
    return isEmpty && path.length > 1 ? edit(old, path.slice(0, -1), undefined) : { text: left, error: null }
}

module.exports = { set }
