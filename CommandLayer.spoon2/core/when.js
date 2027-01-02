// `when` clauses: VS Code's syntax over context keys.
//
//   ==  !=  =~ /regex/flags  !  &&  ||  ( )  in  not in  <  <=  >  >=  a bare key
//
// `===` and `!==` are read as `==` and `!=`, as there.
// A clause is parsed once and kept by its text. A clause that does not parse is false, and
// the mistake is returned by `check()` so it can be shown as a problem.

"use strict"

/** @typedef {{ type: string, [field: string]: any }} Node */

/** @type {Map<string, { node: Node | null, error: string | null }>} */
const parsed = new Map()

/**
 * Splits a clause into tokens.
 * @param {string} text
 * @returns {{ type: string, value?: any, at?: number }[]}
 */
function tokenize(text) {
    const tokens = []
    let i = 0
    while (i < text.length) {
        const c = text[i]
        if (/\s/.test(c)) { i++; continue }
        const two = text.slice(i, i + 2)
        if (["==", "!=", "=~", "&&", "||", "<=", ">="].includes(two)) {
            tokens.push({ type: two, at: i })
            i += 2
            if ((two === "==" || two === "!=") && text[i] === "=") i++
            // A regular expression follows `=~` directly.
            if (two === "=~") {
                while (/\s/.test(text[i] ?? "")) i++
                if (text[i] !== "/") throw new Error("a regular expression in slashes must follow =~")
                let j = i + 1
                let inClass = false
                while (j < text.length && (text[j] !== "/" || inClass)) {
                    if (text[j] === "\\") j++
                    else if (text[j] === "[") inClass = true
                    else if (text[j] === "]") inClass = false
                    j++
                }
                if (j >= text.length) throw new Error("the regular expression has no closing slash")
                const source = text.slice(i + 1, j)
                // With the flags g and y a second look would go on after the first find.
                let k = j + 1
                while (/[a-z]/.test(text[k] ?? "")) k++
                tokens.push({ type: "regex", value: new RegExp(source, text.slice(j + 1, k).replace(/[gy]/g, "")) })
                i = k
            }
            continue
        }
        if ("!()<>".includes(c)) { tokens.push({ type: c }); i++; continue }
        if (c === "'" || c === '"') {
            const end = text.indexOf(c, i + 1)
            if (end < 0) throw new Error("a quoted text has no closing quote")
            tokens.push({ type: "value", value: text.slice(i + 1, end) })
            i = end + 1
            continue
        }
        const word = /^[^\s!=<>()&|'"]+/.exec(text.slice(i))
        if (!word) throw new Error(`unexpected "${c}"`)
        tokens.push({ type: "word", value: word[0] })
        i += word[0].length
    }
    return tokens
}

/**
 * Parses tokens by precedence: `||`, then `&&`, then `!`, then a comparison.
 * @param {{ type: string, value?: any }[]} tokens
 * @returns {Node}
 */
function parseTokens(tokens) {
    let pos = 0
    const peek = () => tokens[pos]
    const take = () => tokens[pos++]

    function or() {
        let left = and()
        while (peek()?.type === "||") { take(); left = { type: "or", left, right: and() } }
        return left
    }
    function and() {
        let left = not()
        while (peek()?.type === "&&") { take(); left = { type: "and", left, right: not() } }
        return left
    }
    function not() {
        if (peek()?.type === "!") { take(); return { type: "not", operand: not() } }
        return comparison()
    }
    function operand() {
        const token = take()
        if (!token) throw new Error("the clause ends too early")
        if (token.type === "value") return { type: "literal", value: token.value }
        if (token.type === "word") {
            if (token.value === "true") return { type: "literal", value: true }
            if (token.value === "false") return { type: "literal", value: false }
            if (/^-?\d+(\.\d+)?$/.test(token.value)) return { type: "literal", value: Number(token.value) }
            return { type: "key", name: token.value }
        }
        throw new Error(`unexpected "${token.type}"`)
    }
    function comparison() {
        if (peek()?.type === "(") {
            take()
            const inner = or()
            if (take()?.type !== ")") throw new Error("a parenthesis is not closed")
            return inner
        }
        const left = operand()
        const next = peek()
        if (!next) return left
        if (["==", "!=", "<", "<=", ">", ">="].includes(next.type)) {
            take()
            const right = operand()
            // As in VS Code, a word after these is a text, with or without quotes.
            const isText = right.type === "key" && ["==", "!="].includes(next.type)
            return { type: "compare", op: next.type, left, right: isText ? { type: "literal", value: right.name } : right }
        }
        if (next.type === "=~") {
            take()
            return { type: "match", left, regex: take().value }
        }
        if (next.type === "word" && next.value === "in") {
            take()
            return { type: "in", left, right: operand() }
        }
        if (next.type === "word" && next.value === "not" && tokens[pos + 1]?.value === "in") {
            take(); take()
            return { type: "not", operand: { type: "in", left, right: operand() } }
        }
        return left
    }

    const node = or()
    if (pos < tokens.length) throw new Error(`unexpected "${tokens[pos].value ?? tokens[pos].type}"`)
    return node
}

/**
 * Parses a clause, once per text.
 * @param {string} text
 * @returns {{ node: Node | null, error: string | null }}
 */
function parse(text) {
    let entry = parsed.get(text)
    if (!entry) {
        try {
            entry = { node: parseTokens(tokenize(text)), error: null }
        } catch (error) {
            entry = { node: null, error: error.message }
        }
        parsed.set(text, entry)
    }
    return entry
}

// A text that is a number counts as one where size is compared.
const numberOf = (value) => typeof value === "string" && value.trim() !== "" ? Number(value) : value

const isSet = (value) => value !== undefined && value !== null && value !== false && value !== ""

/**
 * @param {Node} node
 * @param {(key: string) => any} lookup
 * @returns {any}
 */
function valueOf(node, lookup) {
    return node.type === "key" ? lookup(node.name) : node.value
}

/**
 * @param {Node} node
 * @param {(key: string) => any} lookup
 * @returns {boolean}
 */
function test(node, lookup) {
    switch (node.type) {
        case "or": return test(node.left, lookup) || test(node.right, lookup)
        case "and": return test(node.left, lookup) && test(node.right, lookup)
        case "not": return !test(node.operand, lookup)
        case "key": return isSet(lookup(node.name))
        case "literal": return isSet(node.value)
        case "match": {
            const value = valueOf(node.left, lookup)
            return typeof value === "string" && node.regex.test(value)
        }
        case "in": {
            const needle = valueOf(node.left, lookup)
            // The right side is a key holding a list or an object, as in VS Code.
            const hay = node.right.type === "key" ? lookup(node.right.name) : node.right.value
            if (Array.isArray(hay)) return hay.includes(needle)
            if (hay && typeof hay === "object") return Object.hasOwn(hay, String(needle))
            return false
        }
        case "compare": {
            let left = valueOf(node.left, lookup)
            let right = valueOf(node.right, lookup)
            if (node.op === "==" || node.op === "!=") {
                // `key == true` and `key == false` ask whether the key is set.
                const same = typeof right === "boolean" ? isSet(left) === right
                    : typeof left === "boolean" && node.left.type === "literal" ? isSet(right) === left
                    : String(left ?? "") === String(right ?? "")
                return node.op === "==" ? same : !same
            }
            left = numberOf(left)
            right = numberOf(right)
            if (typeof left !== "number" || typeof right !== "number") return false
            if (node.op === "<") return left < right
            if (node.op === "<=") return left <= right
            if (node.op === ">") return left > right
            return left >= right
        }
        default: return false
    }
}

/**
 * Says whether a clause holds. No clause holds; a clause that does not parse does not.
 * @param {string | undefined | null} text
 * @param {(key: string) => any} lookup Returns the value of a context key
 * @returns {boolean}
 */
function evaluate(text, lookup) {
    if (text === undefined || text === null || text === "") return true
    const { node } = parse(text)
    return node ? test(node, lookup) : false
}

/**
 * Returns what is wrong with a clause, or null.
 * @param {string} text
 * @returns {string | null}
 */
function check(text) {
    return parse(text).error
}

/**
 * Lists the context keys a clause reads.
 * @param {string | undefined | null} text
 * @returns {string[]}
 */
function keys(text) {
    if (!text) return []
    const found = new Set()
    const walk = (node) => {
        if (!node || typeof node !== "object") return
        if (node.type === "key") found.add(node.name)
        for (const field of ["left", "right", "operand"]) walk(node[field])
    }
    walk(parse(text).node)
    return [...found]
}

/**
 * Lists the item kinds a clause plainly requires: every alternative of the clause must
 * hold `viewItem == '<kind>'`. Returns null when the clause does not say.
 * @param {string | undefined | null} text
 * @returns {string[] | null}
 */
function viewItems(text) {
    if (!text) return null
    const { node } = parse(text)
    if (!node) return null
    const kindsOf = (n) => {
        if (n.type === "or") {
            const left = kindsOf(n.left)
            const right = kindsOf(n.right)
            return left && right ? [...left, ...right] : null
        }
        if (n.type === "and") return kindsOf(n.left) ?? kindsOf(n.right)
        if (n.type === "compare" && n.op === "==" && n.left.type === "key" && n.left.name === "viewItem"
            && n.right.type === "literal" && typeof n.right.value === "string") return [n.right.value]
        return null
    }
    const kinds = kindsOf(node)
    return kinds ? [...new Set(kinds)] : null
}

/**
 * What a clause plainly asks of one key: `key` or `key == true`, or `key == 'text'` with its value. Null for any other clause.
 * @param {string} text
 * @returns {{ key: string, value?: any } | null}
 */
function target(text) {
    const { node } = parse(text)
    if (node?.type === "key") return { key: node.name }
    if (node?.type === "compare" && node.op === "==" && node.left.type === "key" && node.right.type === "literal" && node.right.value !== false) return node.right.value === true ? { key: node.left.name } : { key: node.left.name, value: node.right.value }
    return null
}

/**
 * The clauses that all have to hold: `a && b` is two, `a || b` is one.
 * @param {string} text
 * @returns {string[]}
 */
function parts(text) {
    if (parse(text).node?.type !== "and") return [text]
    const found = []
    let depth = 0
    let from = 0
    for (const { type, at = 0 } of tokenize(text)) {
        if (type === "(") depth++
        else if (type === ")") depth--
        else if (type === "&&" && depth === 0) { found.push(text.slice(from, at).trim()); from = at + 2 }
    }
    return [...found, text.slice(from).trim()]
}

module.exports = { evaluate, check, keys, target, parts, viewItems }
