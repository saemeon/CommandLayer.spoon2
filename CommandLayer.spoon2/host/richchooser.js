// The searchable list, drawn by the Spoon RichChooser when the person has loaded it. This file puts
// the kernel's view into the Spoon's words; matching and ranking stay in the kernel.

"use strict"

const { screenOf } = require("./screens.js")

/** The Spoon, or nothing while it is not loaded. Asked each time, as it may be loaded later. */
const loaded = () => /** @type {any} */ (hs.spoons).RichChooser

const LOOK = "standard"
// The Spoon draws rows of its own into a picture. What the launcher does not have is left out.
const PICTURE = { text: "s", title: "", hint: undefined, chips: undefined, footer: undefined, actions: undefined }
// A picture is shown small, and most of its time goes into its pixels.
const PICTURE_SCALE = 0.6
// The Spoon puts the caret behind a text it opens with, by a key it sends. This comes after it.
const SELECT_SECONDS = 0.06

/** The colour with all its letters, as the Spoon takes no short one. */
const long = (color) => color.length < 7 ? color.replace(/[^#]/g, "$&$&") : color

/**
 * The Spoon's look for the person's style. What is not set stays as the look has it.
 * @param {Record<string, any>} [style] `quickOpen.style` with the plugin's own settings
 * @param {(theme: string | { dark: string, light: string }, look: string) => any} [fromTheme] Makes a look with the colours of a theme
 */
function lookOf({ look = LOOK, theme, lightTheme, width, textSize, backgroundColor, borderColor, borderWidth, cornerRadius, selectionColor, textColor, subTextColor } = {}, fromTheme) {
    const given = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined))
    const colors = given({ background: backgroundColor, border: borderColor, selection: selectionColor, text: textColor, dim: subTextColor })
    return {
        extends: theme && fromTheme ? fromTheme(lightTheme ? { dark: theme, light: lightTheme } : theme, look) : look, ...given({ width, labelSize: textSize, borderWidth, radius: cornerRadius }),
        ...(Object.keys(colors).length && { colors: Object.fromEntries(Object.entries(colors).map(([name, color]) => [name, long(color)])) }),
    }
}

/**
 * Creates the presenter.
 * @param {{ imageOf: (icon: any) => HSImage | null, createPane: () => { show: (content: any, list: any, screen?: any, back?: string) => void } }} chooser The parts it shares with the launcher's own
 */
function create({ imageOf, createPane }) {
    /** @type {any} */
    let list = null
    /** @type {any[]} */
    let rows = []
    let query = ""
    /** @type {any} */
    let screen = null
    /** @type {Map<string, any>} The looks made from themes, as it takes time to read their files */
    const themed = new Map()
    /** @type {any} Where the panel is on its canvas, and the look */
    let drawn = null
    let frontAtShow = null
    const pane = createPane()

    const presenter = {
        /** @type {((query: string) => void) | null} */
        onQuery: null,
        /** @type {((index: number, modifiers: string[]) => void) | null} */
        onPick: null,
        /** @type {((reason: "escape" | "away") => void) | null} */
        onDismiss: null,
        /** @type {((index: number) => void) | null} */
        onHighlight: null,
        drawsKeys: true,
        isAvailable: () => Boolean(loaded()),
        /** The names of the looks, also those that a person added; none while the Spoon is not loaded. */
        looks: () => Object.keys(loaded()?.looks ?? {}),
        /** The themes of VS Code on this Mac: `{ name, type }`. */
        themes: () => loaded()?.themes?.() ?? [],
        show, update, hide, escape, preview, picture, highlighted: () => list?.selected?.index ?? 0,
    }

    const rowsOf = (view) => view.rows.map((row, index) => ({
        index, id: `${row.kind ?? ""} ${row.id ?? row.label}`, label: row.label, description: row.description, section: row.section,
        positions: row.positions, keys: row.keybinding, enabled: row.enabled, icon: imageOf(row.icon) ?? undefined,
    }))

    // The Spoon asks for rows at each letter. The kernel answers with `update()` before this returns,
    // which asks again, and the Spoon drops the older question.
    function rowsFor(text) {
        if (text !== query) {
            query = text
            presenter.onQuery?.(text)
        }
        return rows
    }

    function fromTheme(theme, look) {
        const key = JSON.stringify([theme, look])
        if (!themed.has(key)) themed.set(key, loaded().lookFromTheme(theme, look))
        return themed.get(key)
    }

    // Draws nothing: the Spoon tells a layer where the panel is.
    function remember({ geometry, look }) {
        // A background can be a list of colours, from left to right.
        drawn = { panel: geometry.panel, top: look.top, back: [look.colors?.background].flat()[0] }
        return []
    }

    const frontmost = () => hs.application.frontmost()?.pid

    // It has one hint for as long as it is open, so each level opens a new one.
    function show(view) {
        list?.hide()
        rows = rowsOf(view)
        query = view.query
        screen = screenOf(view.screen)
        frontAtShow = frontmost()
        const mine = list = loaded().create({
            look: lookOf(view.style, fromTheme), layers: [remember], placeholder: view.placeholder, rows: rowsFor, screen: () => screen,
            // The kernel has a row that says so. Without rows there is only the field.
            empty: "",
            onPick: (row, modifiers) => { if (row && list === mine) presenter.onPick?.(row.index, modifiers) },
            onHighlight: (row) => { if (list === mine) presenter.onHighlight?.(row?.index ?? 0) },
            // It reports escape and a click elsewhere the same way. After escape the app is still in front.
            onDismiss: () => { if (list === mine) presenter.onDismiss?.(frontmost() === frontAtShow ? "escape" : "away") },
        })
        mine.show(view.query)
        mine.select(view.selected)
        if (view.query && view.selectQuery) hs.timer.doAfter(SELECT_SECONDS, () => { if (list === mine) selectText(view.query) })
    }

    // The query from last time: the next letter replaces it.
    function selectText(text) {
        try {
            const own = hs.application.fromPID(hs.appinfo.pid)
            const field = own && hs.ax.applicationElement(own)?.attributeValue("AXFocusedUIElement")
            if (field?.attributeValue("AXValue") === text) field.setAttributeValue("AXSelectedTextRange", { location: 0, length: text.length })
        } catch {
            // The caret stays behind the text, which is no reason to stop the launcher.
        }
    }

    function update(view) {
        rows = rowsOf(view)
        if (!list?.isVisible) return
        list.refresh()
        list.select(view.selected)
    }

    function preview(content) {
        const area = screen?.frame
        const at = content && list?.isVisible && drawn && area
            ? { x: area.x + (area.w - drawn.panel.w) / 2, y: area.y + area.h * drawn.top, w: drawn.panel.w, h: drawn.panel.h } : null
        pane.show(content, at, area, drawn?.back)
    }

    // It opens nothing.
    function picture(style, appearance) {
        const image = loaded()?.picture?.(lookOf(style, fromTheme), { ...PICTURE, appearance })
        if (!image) return null
        image.size = new HSSize(image.size.w * PICTURE_SCALE, image.size.h * PICTURE_SCALE)
        return image.toDataURL("png")
    }

    function hide() {
        preview(null)
        const was = list
        list = null
        was?.hide()
    }

    // Escape pressed through the host's own key: hide and report it as escape.
    function escape() {
        hide()
        presenter.onDismiss?.("escape")
    }

    return presenter
}

module.exports = { create, lookOf }
