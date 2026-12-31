// The theme of the launcher: the one of a plugin, with the person's own colours over it. It has the
// form that the Spoons of Spoons2 take as their option `theme`, and they find a theme by its name.

"use strict"

/** The theme while no plugin brings one. */
const DEFAULT = "Amber"
// The colours of `quickOpen.style`, in the words of a theme.
const COLORS = { backgroundColor: "background", borderColor: "border", selectionColor: "selection", textColor: "text", subTextColor: "dim" }

/** The colour with all its letters, as not everything takes a short one. */
const long = (color) => color.length < 7 ? color.replace(/[^#]/g, "$&$&") : color

/**
 * @param {any} base A name, `{ dark, light }` or a theme of the same form; nothing for the default
 * @param {Record<string, any>} style The setting `quickOpen.style`
 * @returns {{ extends: any, colors?: Record<string, string> }}
 */
function themeOf(base, style) {
    const colors = Object.entries(COLORS).filter(([key]) => style[key] !== undefined).map(([key, name]) => [name, long(style[key])])
    return { extends: base || DEFAULT, ...(colors.length && { colors: Object.fromEntries(colors) }) }
}

module.exports = { themeOf }
