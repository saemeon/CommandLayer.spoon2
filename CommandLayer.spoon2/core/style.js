// The person's style of the launcher: which properties there are, and what is wrong with a value.

"use strict"

const COLORS = ["backgroundColor", "borderColor", "textColor", "subTextColor", "queryColor", "placeholderColor", "selectionColor"]
const SIZES = ["borderWidth", "cornerRadius", "textSize", "subTextSize", "querySize"]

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
            // A border or a corner may be 0; text may not.
            if (Number.isFinite(value) && (value > 0 || (value === 0 && !name.endsWith("Size")))) style[name] = value
            else problems.push(`${name} must be a number of points`)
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

module.exports = { read, partsOf }
