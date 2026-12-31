// The searchable list, drawn by the Spoon RichChooser when the person has loaded it. This file puts
// the kernel's view into the Spoon's words; matching and ranking stay in the kernel.

"use strict"

const { screenOf } = require("./screens.js")

/** The Spoon, or nothing while it is not loaded or older than 0.22, which has no layouts. Asked each time, as it may be loaded later. */
function loaded() {
    const spoon = /** @type {any} */ (hs.spoons).RichChooser
    return spoon?.layouts ? spoon : undefined
}

const LAYOUT = "standard"
const THEME = "Amber"
// The Spoon draws rows of its own into a picture. What the launcher does not have is left out.
const PICTURE = { text: "s", title: "", hint: undefined, chips: undefined, footer: undefined, actions: undefined }
// A picture is shown small, and most of its time goes into its pixels.
const PICTURE_SCALE = 0.6
// The Spoon puts the caret behind a text it opens with, by a key it sends. This comes after it.
const SELECT_SECONDS = 0.06

/** The colour with all its letters, as the Spoon takes no short one. */
const long = (color) => color.length < 7 ? color.replace(/[^#]/g, "$&$&") : color

const given = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined))

/**
 * The Spoon's layout and theme for the person's style. What is not set stays as these have it.
 * @param {Record<string, any>} [style] `quickOpen.style` with the plugin's own settings
 */
function optionsOf({ layout = LAYOUT, theme = THEME, lightTheme, width, textSize, backgroundColor, borderColor, borderWidth, cornerRadius, selectionColor, textColor, subTextColor } = {}) {
    const colors = Object.entries(given({ background: backgroundColor, border: borderColor, selection: selectionColor, text: textColor, dim: subTextColor }))
    return {
        layout: { extends: layout, ...given({ width, labelSize: textSize, borderWidth, radius: cornerRadius }) },
        theme: { extends: lightTheme ? { dark: theme, light: lightTheme } : theme, ...(colors.length && { colors: Object.fromEntries(colors.map(([name, color]) => [name, long(color)])) }) },
    }
}

// A theme that the person added to RichChooser is not known to another Spoon by its name.
const themeNamed = (name) => /** @type {any} */ (hs.spoons).RichChooser?.ownThemes?.[name] ?? name

/**
 * The theme of the list, for another Spoon that draws.
 * @param {Record<string, any>} [style] As for `optionsOf`
 */
function themeOf(style) {
    const { extends: base, ...colors } = optionsOf(style).theme
    return { ...colors, extends: typeof base === "string" ? themeNamed(base) : { dark: themeNamed(base.dark), light: themeNamed(base.light) } }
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
    /** @type {any} Where the panel is on its canvas, and its background */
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
        /** The names of the layouts, also those that a person added; none while the Spoon is not loaded. */
        layouts: () => Object.keys(loaded()?.layouts ?? {}),
        /** Its themes and those of VS Code on this Mac: `{ name, type }`. The type is dark, light or both. */
        themes: () => loaded()?.themes?.() ?? [],
        themeOf, show, update, hide, escape, preview, picture, highlighted: () => list?.selected?.index ?? 0,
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
            ...optionsOf(view.style), layers: [remember], placeholder: view.placeholder, rows: rowsFor, screen: () => screen,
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
        const image = loaded()?.picture({ ...PICTURE, ...optionsOf(style), appearance })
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

module.exports = { create, optionsOf, themeOf }
