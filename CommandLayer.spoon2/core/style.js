// The person's style of the launcher: which properties there are, and how a colour is read.

"use strict"

// The properties as the settings schema declares them; the settings window is drawn from this too.
const color = (description) => ({ type: "string", format: "color-hex", description })
const points = (standard, description, /** @type {object} */ atLeast = { minimum: 0 }) => ({ type: "number", default: standard, ...atLeast, description })
const TEXT = { exclusiveMinimum: 0 }
/** @type {Record<string, any>} */
const PROPERTIES = {
    backgroundColor: color("The colour behind the whole launcher. By default it is glass, which follows light and dark mode."),
    borderColor: color("The line around the launcher. By default there is none."),
    borderWidth: points(1, "How thick the line around the launcher is, in points. The line needs a border colour."),
    cornerRadius: points(14, "How round the corners are, in points."),
    selectionColor: color("The colour behind the row that Return picks. By default it is a light tint of your Mac's accent colour."),
    textColor: color("The name in each row. By default it is black or white, after light and dark mode."),
    subTextColor: color("The smaller text below the name. By default it is grey."),
}
// What only the chooser draws; its plugin declares them as its settings.
/** @type {Record<string, any>} */
const CHOOSER = {
    width: { order: 1, type: "number", default: 0.4, exclusiveMinimum: 0, maximum: 1, description: "The width of the launcher, as a share of the screen's width." },
    visibleRows: { order: 2, type: "integer", default: 10, minimum: 1, description: "How many rows the launcher shows before it scrolls." },
    textSize: points(14, "The size of the name in each row, in points.", TEXT),
    subTextSize: points(12, "The size of the smaller text below the name, in points.", TEXT),
    queryColor: color("The text you type. By default it is black or white, after light and dark mode."),
    querySize: points(20, "The size of the text you type, in points.", TEXT),
    placeholderColor: color("The hint in the empty search field. By default it is grey."),
}

// Their names under `quickOpen.style`, so that a file with an old one is told the new name.
const MOVED = Object.fromEntries(Object.keys(CHOOSER).map((name) => [name, { deprecationMessage: `is now the setting "chooser.${name}"` }]))

/**
 * The parts of a colour, each from 0 to 1.
 * @param {string} text `#RRGGBB` or `#RRGGBBAA`, or short, `#RGB` or `#RGBA`
 * @returns {{ red: number, green: number, blue: number, alpha: number }}
 */
function partsOf(text) {
    const long = text.length < 7 ? text.replace(/[^#]/g, "$&$&") : text
    const part = (at) => parseInt(long.slice(at, at + 2), 16) / 255
    return { red: part(1), green: part(3), blue: part(5), alpha: long.length > 7 ? part(7) : 1 }
}

module.exports = { PROPERTIES, CHOOSER, MOVED, partsOf }
