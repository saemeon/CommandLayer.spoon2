// The key panel and the key guide: presenters that draw a picker's rows as tiles, each with a key
// that picks it. The Spoon KeyPanel draws them, when the person has loaded it. This file puts the
// kernel's view into the Spoon's words.

"use strict"

const styles = require("../core/style.js")
const { frameOf } = require("./screens.js")

/** The Spoon, or nothing while it is not loaded. Asked each time, as it may be loaded later. */
const loaded = () => /** @type {any} */ (hs.spoons).KeyPanel

// What the Spoon draws on the panel, from the bottom to the top.
const ABOVE = ["title", "lines", "tiles", "selection", "icons", "keys", "labels", "descriptions", "marks"]

// The Spoon's line around the panel is one point wide. It is drawn on the edge of its frame, half
// of it outside, so a wider one needs a smaller frame.
function panelWithBorder(context) {
    const width = context.look.borderWidth
    return loaded().layers.panel(context).map((element) => {
        const { x, y, w, h } = element.frame
        return { ...element, strokeWidth: width, frame: { x: x + width / 2, y: y + width / 2, w: w - width, h: h - width } }
    })
}

const twoDigits = (share) => Math.round(share * 255).toString(16).padStart(2, "0")

/** A colour with only a share of its own strength. */
function weaker(color, share) {
    const { red, green, blue, alpha } = styles.partsOf(color)
    return `#${[red, green, blue, alpha * share].map(twoDigits).join("")}`
}

/**
 * The Spoon's look for the person's `quickOpen.style`. What is not set stays as the Spoon has it.
 * @param {string} name The look it starts from
 * @param {Record<string, any>} [style]
 */
function lookOf(name, { backgroundColor, borderColor, textColor, subTextColor, selectionColor, borderWidth = 1, cornerRadius } = {}) {
    const colors = {
        ...(textColor && {
            text: textColor, symbol: textColor, dim: weaker(textColor, 0.6), key: weaker(textColor, 0.14),
            tile: weaker(textColor, 0.06), tileBorder: weaker(textColor, 0.08), selection: weaker(textColor, 0.06), selectionBorder: weaker(textColor, 0.55),
        }),
        ...(backgroundColor && { background: backgroundColor }),
        ...(borderColor && { border: borderColor }),
        ...(subTextColor && { dim: subTextColor }),
        ...(selectionColor && { selection: selectionColor }),
    }
    return { extends: name, colors, borderWidth, ...(cornerRadius !== undefined && { radius: cornerRadius }), layers: [panelWithBorder, ...ABOVE] }
}

/**
 * Creates the presenter.
 * @param {(icon: any) => HSImage | null} imageOf Makes the image of a row's icon
 * @param {string} [look] The Spoon's look: `tiles` or `guide`
 */
function create(imageOf, look = "tiles") {
    /** @type {any} */
    let panel = null

    const presenter = {
        /** @type {((query: string) => void) | null} */
        onQuery: null,
        /** @type {((index: number, modifiers: string[]) => void) | null} */
        onPick: null,
        /** @type {((reason: "escape" | "away") => void) | null} */
        onDismiss: null,
        isAvailable: () => Boolean(loaded()), show, update: show, hide, highlighted: () => panel?.selected?.index ?? 0,
    }

    // The Spoon colours a symbol like the text, and takes any other icon as an image.
    function iconOf(icon) {
        if (!icon) return undefined
        const image = imageOf({ ...icon, fallback: undefined })
        if (!image) return iconOf(icon.fallback)
        return icon.symbol ? { symbol: icon.symbol } : image
    }

    // A row that cannot be picked is a line above the tiles.
    function contentOf(view) {
        const lines = view.rows.filter((row) => !row.enabled).map((row) => [row.label, row.description].filter(Boolean).join(": "))
        const rows = view.rows.flatMap((row, index) => row.enabled ? [{
            id: `${row.kind ?? ""} ${row.id ?? row.label}`, index, label: row.label, description: row.description,
            key: row.mnemonic, icon: iconOf(row.icon), repeat: row.repeat, leads: row.next === "level", stay: row.next === "stay",
        }] : [])
        return { title: view.placeholder, lines, rows }
    }

    function show(view) {
        const content = contentOf(view)
        const selected = content.rows.findIndex((row) => row.index === view.selected)
        // A pick that does not stay has closed it. When the kernel has more to show, it opens again.
        if (panel?.isVisible) panel.update(content).select(selected)
        else {
            const frame = frameOf(view.screen) ?? { x: 0, y: 0, w: 1440, h: 900 }
            panel = loaded().create({
                ...content, look: lookOf(look, view.style), delay: view.delay, screen: () => ({ frame }),
                // The launcher has it as a hotkey while it is open.
                escape: false,
                onPick: (row) => presenter.onPick?.(row.index, []),
                // Backspace goes up a level, as escape does.
                onBack: () => presenter.onDismiss?.("escape"),
                onDismiss: (reason) => presenter.onDismiss?.(reason),
            })
            panel.select(selected).show()
        }
    }

    function hide() {
        panel?.hide()
        panel = null
    }

    return presenter
}

module.exports = { create, lookOf }
