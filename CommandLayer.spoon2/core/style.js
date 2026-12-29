// The person's style of the launcher: which properties there are, and what is wrong with a value.

"use strict"

// The properties as the settings schema declares them; the settings window is drawn from this too.
const color = (description) => ({ type: "string", format: "color-hex", description })
const points = (standard, description, /** @type {object} */ atLeast = { minimum: 0 }) => ({ type: "number", default: standard, ...atLeast, description })
const TEXT = { exclusiveMinimum: 0 }
/** @type {Record<string, any>} */
const PROPERTIES = {
    width: { type: "number", default: 0.4, exclusiveMinimum: 0, maximum: 1, description: "The width of the launcher, as a share of the screen's width." },
    visibleRows: { type: "number", default: 10, minimum: 1, description: "How many rows the launcher shows before it scrolls." },
    backgroundColor: color("The colour behind the whole launcher. Without it the launcher is glass."),
    borderColor: color("The line around the launcher."),
    borderWidth: points(1, "How thick the line around the launcher is, in points."),
    cornerRadius: points(14, "How round the corners are, in points."),
    selectionColor: color("The colour behind the row that Return picks."),
    textColor: color("The name in each row."),
    textSize: points(14, "The size of the name in each row, in points.", TEXT),
    subTextColor: color("The smaller text below the name."),
    subTextSize: points(12, "The size of the smaller text below the name, in points.", TEXT),
    queryColor: color("The text you type."),
    querySize: points(20, "The size of the text you type, in points.", TEXT),
    placeholderColor: color("The hint in the empty search field."),
}
const COLORS = Object.keys(PROPERTIES).filter((name) => PROPERTIES[name].format)
const SIZES = Object.keys(PROPERTIES).filter((name) => !PROPERTIES[name].format)

/**
 * Reads the setting: the properties that can be drawn, and a line for each that cannot.
 * @param {Record<string, any>} setting Colours as `#RRGGBB` or `#RRGGBBAA`, sizes in points
 * @returns {{ style: Record<string, string | number>, problems: string[] }}
 */
function read(setting) {
    const style = {}
    const problems = []
    for (const [name, value] of Object.entries(setting)) {
        if (COLORS.includes(name)) {
            if (typeof value === "string" && /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) style[name] = value
            else problems.push(`${name} must be a colour such as "#FF9500" or "#FF950080"`)
        } else if (SIZES.includes(name)) {
            const { minimum = -Infinity, exclusiveMinimum = -Infinity, maximum = Infinity } = PROPERTIES[name]
            if (Number.isFinite(value) && value >= minimum && value > exclusiveMinimum && value <= maximum) style[name] = value
            else problems.push(`${name} must be a number${maximum === Infinity ? "" : ` up to ${maximum}`}`)
        } else {
            problems.push(`there is no "${name}"; there are ${[...COLORS, ...SIZES].join(", ")}`)
        }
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

module.exports = { PROPERTIES, read, partsOf }
