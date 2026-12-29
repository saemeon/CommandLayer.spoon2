// The person's style of the launcher: which properties there are, and what is wrong with a value.

"use strict"

const { checkValue } = require("./settings.js")

// The properties as the settings schema declares them; the settings window is drawn from this too.
const color = (description) => ({ type: "string", format: "color-hex", description })
const points = (standard, description, /** @type {object} */ atLeast = { minimum: 0 }) => ({ type: "number", default: standard, ...atLeast, description })
const TEXT = { exclusiveMinimum: 0 }
/** @type {Record<string, any>} */
const PROPERTIES = {
    backgroundColor: color("The colour behind the whole launcher. Without it the launcher is glass."),
    borderColor: color("The line around the launcher."),
    borderWidth: points(1, "How thick the line around the launcher is, in points."),
    cornerRadius: points(14, "How round the corners are, in points."),
    selectionColor: color("The colour behind the row that Return picks."),
    textColor: color("The name in each row."),
    subTextColor: color("The smaller text below the name."),
}
// What only the chooser draws; its plugin declares them as its settings.
/** @type {Record<string, any>} */
const CHOOSER = {
    width: { type: "number", default: 0.4, exclusiveMinimum: 0, maximum: 1, description: "The width of the launcher, as a share of the screen's width." },
    visibleRows: { type: "number", default: 10, minimum: 1, description: "How many rows the launcher shows before it scrolls." },
    textSize: points(14, "The size of the name in each row, in points.", TEXT),
    subTextSize: points(12, "The size of the smaller text below the name, in points.", TEXT),
    queryColor: color("The text you type."),
    querySize: points(20, "The size of the text you type, in points.", TEXT),
    placeholderColor: color("The hint in the empty search field."),
}
/**
 * Reads the setting: the properties that can be drawn, and a line for each that cannot.
 * @param {Record<string, any>} setting Colours as `#RRGGBB` or `#RRGGBBAA`, sizes in points
 * @returns {{ style: Record<string, string | number>, problems: string[] }}
 */
function read(setting) {
    const style = {}
    const problems = []
    for (const [name, value] of Object.entries(setting)) {
        const wrong = PROPERTIES[name] && checkValue(value, PROPERTIES[name])
        if (wrong) problems.push(`${name} ${wrong}`)
        else if (PROPERTIES[name]) style[name] = value
        else problems.push(CHOOSER[name] ? `${name} is now the setting "chooser.${name}"` : `there is no "${name}"; there are ${Object.keys(PROPERTIES).join(", ")}`)
    }
    return { style, problems }
}

/**
 * The parts of a colour, each from 0 to 1.
 * @param {string} text `#RRGGBB` or `#RRGGBBAA`
 * @returns {{ red: number, green: number, blue: number, alpha: number }}
 */
function partsOf(text) {
    const part = (at) => parseInt(text.slice(at, at + 2), 16) / 255
    return { red: part(1), green: part(3), blue: part(5), alpha: text.length > 7 ? part(7) : 1 }
}

module.exports = { PROPERTIES, CHOOSER, read, partsOf }
