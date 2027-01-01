// The output of a program as text. Hammerspoon hands it over in pieces and loses a piece that is cut
// inside a character, so it travels as base64 and is decoded as a whole.

"use strict"

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
const VALUES = new Map([...LETTERS].map((letter, index) => [letter, index]))
const UNREADABLE = "\uFFFD"

// Runs its arguments as a program and ends with the code of that program.
const ENCODED = '"$@" | /usr/bin/base64; exit ${PIPESTATUS[0]}'

/**
 * The program and the arguments that run a program with its output as base64.
 * @param {string} command A full path
 * @param {string[]} args
 */
const encoded = (command, args) => ({ command: "/bin/bash", args: ["-c", ENCODED, "bash", command, ...args] })

/** @param {string} base64 */
function bytesOf(base64) {
    const bytes = []
    let bits = 0
    let held = 0
    for (const letter of base64) {
        const value = VALUES.get(letter)
        if (value === undefined) continue
        bits = ((bits << 6) | value) & 0xffff
        held += 6
        if (held >= 8) { held -= 8; bytes.push((bits >> held) & 0xff) }
    }
    return bytes
}

/**
 * UTF-8 in which something is wrong, such as a file name in an old encoding: only the wrong bytes
 * are lost, and each becomes a sign for it.
 * @param {number[]} bytes
 */
function repaired(bytes) {
    const found = []
    for (let at = 0; at < bytes.length;) {
        const first = bytes[at]
        const length = first < 0x80 ? 1 : first >= 0xc2 && first < 0xe0 ? 2 : first >= 0xe0 && first < 0xf0 ? 3 : first >= 0xf0 && first < 0xf5 ? 4 : 0
        const more = bytes.slice(at + 1, at + length)
        let code = length === 1 ? first : first & (0xff >> (length + 1))
        for (const byte of more) code = (code << 6) | (byte & 0x3f)
        const isGood = length > 0 && more.length === length - 1 && more.every((byte) => (byte & 0xc0) === 0x80)
            && code <= 0x10ffff && !(code >= 0xd800 && code < 0xe000) && !(length === 3 && code < 0x800) && !(length === 4 && code < 0x10000)
        found.push(isGood ? String.fromCodePoint(code) : UNREADABLE)
        at += isGood ? length : 1
    }
    return found.join("")
}

/**
 * @param {string} base64
 * @param {(base64: string) => string | null} decode Decodes what is good UTF-8, else gives null
 * @returns {string}
 */
function textOf(base64, decode) {
    const whole = base64.replace(/\s/g, "")
    return whole ? decode(whole) ?? repaired(bytesOf(whole)) : ""
}

module.exports = { encoded, textOf }
