// Works out a sum as `bc -l` does on a Mac: + - * / ^, brackets, sqrt, and s, c, a, l and e.

"use strict"

const FUNCTIONS = { sqrt: Math.sqrt, s: Math.sin, c: Math.cos, a: Math.atan, l: Math.log, e: Math.exp }

/** @param {string} input @returns {{ code: number, stdout: string, stderr: string }} */
function sum(input) {
    const parts = input.match(/\d*\.?\d+|\d+\.?|[a-z]+|\S/g) ?? []
    let at = 0
    const one = () => {
        const part = parts[at++]
        if (part === "-") return -one()
        if (part === "(") { const value = add(); if (parts[at++] !== ")") throw new Error("no )"); return value }
        if (FUNCTIONS[part]) return FUNCTIONS[part](one())
        if (!/^[\d.]+$/.test(part ?? "")) throw new Error(`no number: ${part}`)
        return Number(part)
    }
    const power = () => { const value = one(); return parts[at] === "^" && ++at ? value ** power() : value }
    const times = () => { let value = power(); while ("*/".includes(parts[at] ?? "no")) value = parts[at++] === "*" ? value * power() : value / power(); return value }
    const add = () => { let value = times(); while ("+-".includes(parts[at] ?? "no")) value = parts[at++] === "+" ? value + times() : value - times(); return value }
    try {
        const value = add()
        if (at < parts.length || !Number.isFinite(value)) throw new Error("no sum")
        // Without the small mistakes of a computer: 0.1 + 0.2 is 0.3.
        return { code: 0, stdout: `${Number(value.toPrecision(14)).toFixed(10)}\n`, stderr: "" }
    } catch (error) { return { code: 1, stdout: "", stderr: String(error) } }
}

module.exports = sum
