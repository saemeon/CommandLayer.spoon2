/**
 * Type a colour in the first list, and its other formats are rows: HEX, RGB, HSL and OKLCH. Each row shows the colour. Pick one to copy it. `Paste` under `cmd+k` writes it into the app in front.
 *
 * ```launcher
 * # A colour in its other formats
 * type #0a84ff
 * ```
 *
 * - A colour is written as in CSS: `#ff8800`, `#f80`, `rgb(255, 136, 0)` or `hsl(32, 100%, 50%)`, also with transparency, as `#ff880080` or `rgb(255 136 0 / 50%)`. `ff8800` and `#123` are no colours, as they can be a word and the number of an issue.
 * - `#777777 on #ffffff` gives the contrast of the two by WCAG, and the level it reaches for text: AA or AAA.
 * - **Colors** with nothing typed takes the colour that you copied, for example with the Spoon [ColorPicker](https://github.com/treyg/hs2-spoons), which picks one from the screen.
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): `cmd+return` pastes the colour.
 * - 0.1.1 (2027-01-02): `Paste`, under `cmd+k` on a colour, writes it into the app in front.
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `color`.
 * - `colors.copy` and `colors.paste` with `{ color }` (an item or a text); the source `colors.answer` in the root, and the **Colors** picker, which reads the context key `clipboard` while nothing is typed. The icon of a row is an SVG written with `host.pages.write`.
 */

// A colour typed into the launcher, or copied, in the other ways of writing it, and the contrast
// of two colours. Only whole colours of CSS are answered, so a search text gives no row.

"use strict"

const HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i
// "#123" is the number of an issue, but "#333" is a grey.
const ISSUE = /^#(\d)(?!\1*$)\d{2,3}$/
const FUNCTION = /^(rgb|hsl)a?\(\s*([^()]+?)\s*\)$/i
const CONTRAST = /^(.+?) (?:on|vs) (.+)$/i

/**
 * @typedef {{ red: number, green: number, blue: number, alpha: number }} Color The first three from 0 to 255, alpha from 0 to 1
 */

const round = (number, digits = 0) => Number(number.toFixed(digits))

// A number within its limits, or null. `unit` is what may stand after it.
function numberOf(text, most, unit) {
    const found = /^([+-]?(?:\d+\.?\d*|\.\d+))(%|deg)?$/i.exec(text ?? "")
    if (!found || (found[2] && found[2].toLowerCase() !== unit)) return null
    const number = Number(found[1])
    return number >= 0 && number <= most ? number : null
}

/** Alpha as "0.5" or "50%"; without one the colour is solid. */
function alphaOf(text) {
    if (text === undefined) return 1
    return text.endsWith("%") ? (numberOf(text, 100, "%") ?? NaN) / 100 : numberOf(text, 1, "") ?? NaN
}

/** HSL to RGB, as CSS Color 4 has it. */
function fromHsl(hue, saturation, lightness) {
    const [s, l] = [saturation / 100, lightness / 100]
    const part = (n) => { const k = (n + hue / 30) % 12; return (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255 }
    return { red: part(0), green: part(8), blue: part(4) }
}

/**
 * Reads a colour as CSS writes it: `#f80`, `#ff8800`, `#ff880080`, `rgb(255, 136, 0)`, `rgb(255 136 0 / 50%)`, `hsl(32, 100%, 50%)`.
 * @param {string} text
 * @returns {Color | null} null for any other text
 */
function readColor(text) {
    const typed = text.trim()
    if (HEX.test(typed) && !ISSUE.test(typed)) {
        const digits = typed.length < 7 ? typed.slice(1).replace(/./g, "$&$&") : typed.slice(1)
        const [red, green, blue, alpha = 255] = (digits.match(/../g) ?? []).map((pair) => parseInt(pair, 16))
        return { red, green, blue, alpha: alpha / 255 }
    }
    const [, name, inside] = FUNCTION.exec(typed) ?? []
    if (!name) return null
    // With commas throughout, or with spaces and a slash before alpha.
    const parts = inside.includes(",") ? inside.split(/\s*,\s*/) : inside.split(/\s*\/\s*|\s+/)
    if (parts.length < 3 || parts.length > 4) return null
    const alpha = alphaOf(parts[3])
    const isHsl = name.toLowerCase() === "hsl"
    const [a, b, c] = isHsl ? [numberOf(parts[0], 360, "deg"), numberOf(parts[1], 100, "%"), numberOf(parts[2], 100, "%")] : parts.slice(0, 3).map((part) => numberOf(part, 255, ""))
    if (a === null || b === null || c === null || Number.isNaN(alpha)) return null
    return { ...(isHsl ? fromHsl(a, b, c) : { red: a, green: b, blue: c }), alpha }
}

function hexOf({ red, green, blue, alpha }) {
    const pair = (part) => Math.round(part).toString(16).padStart(2, "0")
    return `#${[red, green, blue, ...(alpha < 1 ? [alpha * 255] : [])].map(pair).join("")}`.toUpperCase()
}

function rgbOf({ red, green, blue, alpha }) {
    const parts = [red, green, blue].map((part) => round(part)).join(", ")
    return alpha < 1 ? `rgba(${parts}, ${round(alpha, 2)})` : `rgb(${parts})`
}

function hslOf({ red, green, blue, alpha }) {
    const [r, g, b] = [red / 255, green / 255, blue / 255]
    const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)]
    const [range, lightness] = [most - least, (most + least) / 2]
    const saturation = range === 0 ? 0 : range / (1 - Math.abs(2 * lightness - 1))
    const sixth = range === 0 ? 0 : most === r ? (g - b) / range + 6 : most === g ? (b - r) / range + 2 : (r - g) / range + 4
    const parts = `${round(sixth * 60) % 360}, ${round(saturation * 100)}%, ${round(lightness * 100)}%`
    return alpha < 1 ? `hsla(${parts}, ${round(alpha, 2)})` : `hsl(${parts})`
}

/** The share of light of a part, without the curve of sRGB. */
const linear = (part) => { const share = part / 255; return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4 }

/** By the matrices of Björn Ottosson, https://bottosson.github.io/posts/oklab/. */
function oklchOf({ red, green, blue, alpha }) {
    const [r, g, b] = [red, green, blue].map(linear)
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
    const [x, y] = [1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
    const chroma = round(Math.hypot(x, y), 3)
    // A grey has no hue, and what is left of it is rounding.
    const hue = chroma === 0 ? 0 : round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360, 1) % 360
    return `oklch(${round(lightness, 3)} ${chroma} ${hue}${alpha < 1 ? ` / ${round(alpha, 2)}` : ""})`
}

/** @type {[string, (color: Color) => string][]} */
const FORMATS = [["HEX", hexOf], ["RGB", rgbOf], ["HSL", hslOf], ["OKLCH", oklchOf]]

/** The contrast of two solid colours by WCAG 2, from 1 to 21. */
function contrastOf(one, other) {
    const light = ({ red, green, blue }) => 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue)
    const [dark, bright] = [light(one), light(other)].sort((a, b) => a - b)
    return (bright + 0.05) / (dark + 0.05)
}

const levelOf = (contrast) => contrast >= 7 ? "AAA" : contrast >= 4.5 ? "AA" : contrast >= 3 ? "AA for large text only" : "Too low for text"

const swatch = ({ red, green, blue, alpha }) => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect x="2" y="2" width="28" height="28" rx="7" fill="rgb(${[red, green, blue].map((part) => Math.round(part)).join(",")})" fill-opacity="${round(alpha, 3)}" stroke="#808080" stroke-opacity="0.5"/></svg>`

function plugin(cl) {
    /** @type {Map<string, any>} A picture is written once for each colour. */
    const icons = new Map()
    function iconOf(color) {
        const hex = hexOf(color)
        if (!icons.has(hex)) {
            const path = cl.host.pages.write(`color-${hex.slice(1)}.svg`, swatch(color))
            icons.set(hex, { ...(path ? { path } : { symbol: "paintpalette" }), fallback: { symbol: "paintpalette" } })
        }
        return icons.get(hex)
    }

    const rowOf = (text, description, color) => ({ kind: "color", id: text, label: text, description, icon: iconOf(color), command: "colors.copy" })

    function rows(query) {
        const bare = (text) => text.toLowerCase().replace(/\s/g, "")
        const color = readColor(query)
        if (color) return FORMATS.map(([name, write]) => rowOf(write(color), name, color)).filter(({ label }) => bare(label) !== bare(query))
        const [front, back] = (CONTRAST.exec(query.trim()) ?? []).slice(1).map(readColor)
        if (!front || !back || front.alpha < 1 || back.alpha < 1) return []
        const contrast = contrastOf(front, back)
        // Not rounded up, as 4.499 is not enough for AA.
        return [rowOf(`${(Math.floor(contrast * 100) / 100).toFixed(2)}:1`, `Contrast · ${levelOf(contrast)}`, front)]
    }

    // With nothing typed, the colour that was copied, such as one that a colour picker put there.
    const listRows = (query, ctx) => rows(query.trim() ? query : String(ctx.clipboard ?? ""))

    return {
        name: "colors", displayName: "Colors", version: "0.1.2",
        description: "Writes a colour that you type, such as #ff8800 or rgb(255, 136, 0), as HEX, RGB, HSL and OKLCH, and copies the one you pick. Also takes the colour you copied, and gives the contrast of two colours.",
        categories: ["Answers and Dates"],
        permissions: { "Control of Other Apps": "to paste" },
        commands: [{
            id: "colors.copy", title: "Copy", category: "Colors", icon: { symbol: "doc.on.doc" }, palette: false, args: { color: { kind: "color" } },
            run: ({ color }) => cl.executeCommand("system.copy", { text: color.id ?? color }),
        }, {
            id: "colors.paste", title: "Paste", category: "Colors", icon: { symbol: "doc.on.clipboard" }, palette: false, args: { color: { kind: "color" } },
            run: ({ color }) => cl.executeCommand("system.paste", { text: color.id ?? color }),
        }],
        keybindings: [{ key: "cmd+enter", command: "colors.paste", when: "viewItem == 'color'" }],
        sources: {
            "colors.answer": { mode: "search", kinds: ["color"], pickers: ["root"], rows },
            "colors.list": { mode: "search", pickers: ["colors"], rows: listRows },
        },
        pickers: [{
            name: "colors", title: "Colors", description: "The other ways to write a colour that you type. With nothing typed, those of the colour you copied.",
            placeholder: "#ff8800, or #ffffff on #0a84ff", empty: "Type a colour, or copy one",
        }],
    }
}

module.exports = Object.assign(plugin, { readColor, contrastOf, hexOf, rgbOf, hslOf, oklchOf })
