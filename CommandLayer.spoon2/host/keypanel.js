// The key panel: a presenter that draws a picker's rows as tiles, each with a key that picks it. The Spoon KeyPanel draws them, when the person has loaded it. This file puts the
// kernel's view into the Spoon's words.

"use strict"

const { optionsOf: listOptions } = require("./richchooser.js")
const { frameOf } = require("./screens.js")

/** The Spoon, or nothing while it is not loaded or older than 0.5, which has no layouts. Asked each time, as it may be loaded later. */
function loaded() {
    const spoon = /** @type {any} */ (hs.spoons).KeyPanel
    return spoon?.layouts ? spoon : undefined
}

// A theme that the person added to RichChooser is not known here by its name.
const themeNamed = (name) => /** @type {any} */ (hs.spoons).RichChooser?.ownThemes?.[name] ?? name

/**
 * The Spoon's layout and theme for the person's style: the sizes of the border, and the colours of the list.
 * @param {Record<string, any>} [style] `quickOpen.style` with the theme of the list
 */
function optionsOf({ borderWidth, cornerRadius, theme, lightTheme, ...colors } = {}) {
    const { layout, theme: made } = listOptions({ ...colors, layout: "tiles", borderWidth, cornerRadius, theme })
    const named = themeNamed(made.extends)
    return { layout, theme: { ...made, extends: lightTheme ? { dark: named, light: themeNamed(lightTheme) } : named } }
}

/**
 * Creates the presenter.
 * @param {(icon: any) => HSImage | null} imageOf Makes the image of a row's icon
 */
function create(imageOf) {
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
                ...content, ...optionsOf(view.style), delay: view.delay, screen: () => ({ frame }),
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

module.exports = { create, optionsOf }
