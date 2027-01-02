// The searchable list, drawn by the Spoon RichChooser when the person has loaded it. This file puts
// the kernel's view into the Spoon's words; matching and ranking stay in the kernel.

"use strict"

const { screenOf } = require("./screens.js")

/** The Spoon, or nothing while it is not loaded or older than 0.22, which has no layouts. Asked each time, as it may be loaded later. */
function loaded() {
    const spoon = /** @type {any} */ (hs.spoons).RichChooser
    return spoon?.layouts ? spoon : undefined
}

/** Whether the Spoon is at least 0.`wanted`. */
const isAtLeast = (wanted) => {
    const [major, minor] = String(loaded()?.version ?? "0.0").split(".").map(Number)
    return major > 0 || minor >= wanted
}
const hasChecks = () => isAtLeast(27)

/** An SVG as the address of an image. */
const addressOf = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`

const LAYOUT = "large"
// The Spoon draws rows of its own into a picture. What the launcher does not have is left out.
const PICTURE = { text: "s", title: "", hint: undefined, chips: undefined, footer: undefined, actions: undefined }
const PICTURE_FOOTER = { text: "", buttons: [{ id: "open", label: "Open", keys: ["↩"] }, { id: "actions", label: "Commands", keys: ["⌘K"] }] }
// A theme among others: the field, three rows and a key, small. It needs no icons, and a caret in each would be too much.
const SAMPLE = {
    text: "s", title: "", hint: undefined, chips: undefined, footer: null, actions: undefined, fieldButtons: [], caret: false,
    layout: { extends: "standard", width: 300, headerHeight: 0, footerHeight: 0, headingHeight: 0, fieldHeight: 40, fieldSize: 16, rowHeight: 30, iconSize: 0, rowPadding: 14, listPadding: 6, radius: 10, borderWidth: 1, layers: ["panel", "fieldSlots", "divider", "rows"] },
    rows: [{ label: "Safari", description: "App", positions: [0], keys: ["⌘S"] }, { label: "Notes", description: "App", positions: [4] }, { label: "Lock Screen", description: "System", positions: [5] }],
}
// A layout among others, each as wide and as high, so that the sizes can be compared.
const LAYOUT_SAMPLE = { width: 360, height: 250 }
// That of a layout that says nothing about it.
const FIELD_HEIGHT = 54
// For a layout that has no line below its rows.
const FOOTER_HEIGHT = 36
// The Spoon puts the caret behind a text it opens with, by a key it sends. This comes after it.
const SELECT_SECONDS = 0.06

const given = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined))

/** What a layout of the Spoon says about this, or the one that it extends. Nothing when that is as in all layouts. */
function partOf(layouts, name, part) {
    const seen = new Set()
    for (let layout = layouts[name]; layout && !seen.has(layout); layout = layouts[layout.extends]) {
        seen.add(layout)
        if (layout[part] !== undefined) return layout[part]
    }
    return undefined
}

/** What gives a layout the line below the rows, if it has none. */
function withFooter(name) {
    const layouts = loaded()?.layouts ?? {}
    const layers = partOf(layouts, name, "layers")
    return given({
        footerHeight: partOf(layouts, name, "footerHeight") === 0 ? FOOTER_HEIGHT : undefined,
        layers: layers && !layers.includes("footer") ? [...layers, "footer"] : undefined,
    })
}

/**
 * The Spoon's layout for the person's style. What is not set stays as the layout has it.
 * @param {Record<string, any>} [style] `quickOpen.style` with the plugin's own settings
 */
const layoutOf = ({ layout = LAYOUT, footer = false, width, textSize, borderWidth, cornerRadius } = {}) =>
    ({ extends: layout, ...(footer ? withFooter(layout) : {}), ...given({ width, labelSize: textSize, borderWidth, radius: cornerRadius }) })

/**
 * A theme that the person added to the Spoon, in place of its name, as another Spoon does not know
 * it. Any other name stays, and each Spoon finds it by itself.
 * @param {any} theme A name, `{ dark, light }`, or an object that can name another in `extends`
 * @param {string[]} [seen] The names on the way here: one that leads back to itself stays a name
 */
function resolved(theme, seen = []) {
    if (typeof theme === "string") {
        const own = /** @type {any} */ (hs.spoons).RichChooser?.ownThemes ?? {}
        const name = Object.keys(own).find((one) => one.toLowerCase() === theme.toLowerCase())
        return name === undefined || seen.includes(name) ? theme : resolved(own[name], [...seen, name])
    }
    const parts = Object.entries(theme ?? {}).filter(([key]) => ["extends", "dark", "light"].includes(key))
    return { ...theme, ...Object.fromEntries(parts.map(([key, value]) => [key, resolved(value, seen)])) }
}

/**
 * A row's icon for a Spoon: a symbol by its name, so the Spoon colours it like the text of its
 * theme, an app or a file by its name, so the Spoon draws it sharp at any size, and any other
 * icon as an image.
 * @param {(icon: any) => HSImage | null} imageOf
 * @param {any} icon
 */
function iconOf(imageOf, icon) {
    if (!icon) return undefined
    if (!imageOf({ ...icon, fallback: undefined })) return iconOf(imageOf, icon.fallback)
    if (icon.symbol) return { symbol: icon.symbol }
    if (icon.app) return { app: icon.app }
    return icon.file ? { file: icon.file } : imageOf(icon)
}

/**
 * Creates the presenter.
 * @param {{ imageOf: (icon: any) => HSImage | null, createPane: () => { show: (content: any, list: any, screen?: any, back?: string) => void } }} chooser The parts it shares with the launcher's own
 * @param {string} [fixed] A layout of the Spoon in place of the person's. A Spoon without it cannot draw
 */
function create({ imageOf, createPane }, fixed = undefined) {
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
    /** @type {any} The view that is drawn */
    let shown = null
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
        /** @type {((id: string, index: number) => void) | null} */
        onButton: null,
        drawsKeys: true,
        drawsFooter: true,
        drawsHint: true,
        get drawsChecks() { return hasChecks() },
        ownsArrows: Boolean(fixed),
        isAvailable: () => Boolean(fixed ? loaded()?.layouts[fixed] : loaded()),
        /** The names of the layouts, also those that a person added; none while the Spoon is not loaded. */
        layouts: () => Object.keys(loaded()?.layouts ?? {}),
        /** Its themes and those of VS Code on this Mac: `{ name, type }`. The type is dark, light or both. */
        themes: () => loaded()?.themes?.() ?? [],
        /** A small picture of a layout in this theme, as the address of an image. Null while the Spoon is not loaded or older than 0.30. */
        pictureOfLayout(/** @type {string} */ name, /** @type {"light" | "dark"} */ appearance, /** @type {any} */ theme) {
            if (!isAtLeast(30)) return null
            const { width, height } = LAYOUT_SAMPLE
            const layout = { extends: name, width, listHeight: height - (partOf(loaded().layouts, name, "fieldHeight") ?? FIELD_HEIGHT) }
            return addressOf(loaded().svg({ ...PICTURE, footer: null, layout, theme, appearance, realIcons: true, caret: false }))
        },
        /** A small picture of a theme, as the address of an image. Null while the Spoon is not loaded or older than 0.30. */
        pictureOfTheme: (/** @type {string} */ theme, /** @type {"light" | "dark"} */ appearance) => isAtLeast(30) ? addressOf(loaded().svg({ ...SAMPLE, theme, appearance })) : null,
        resolved, show, update, hide, escape, preview, picture, highlighted: () => list?.selected?.index ?? 0,
    }

    const rowsOf = (view) => view.rows.map((row, index) => ({
        index, id: `${row.kind ?? ""} ${row.id ?? row.label}`, label: row.label, description: row.description, section: row.section,
        positions: row.positions, keys: row.keybinding, enabled: row.enabled, ...(hasChecks() ? { checked: row.picked } : { picked: row.picked }),
        // Asked for when the row is drawn: a list can have thousands, and an icon takes some milliseconds.
        get icon() { return iconOf(imageOf, row.icon) },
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
        if (view.over && showOver(view)) return
        list?.hide()
        open(view, { layers: [remember] })
        if (view.query && view.selectQuery) {
            const mine = list
            hs.timer.doAfter(SELECT_SECONDS, () => { if (list === mine) selectText(view.query) })
        }
    }

    /** As a small panel over the view it belongs to. False when the Spoon is older than 0.23, which cannot do that. */
    function showOver(view) {
        if (!list?.isVisible || shown !== view.over) show(view.over)
        try {
            open(view, { over: list })
            return true
        } catch {
            return false
        }
    }

    // The actions over a grid are a list.
    const styleFor = (style, over = undefined) => fixed && !over ? { ...style, layout: fixed } : style

    function open(view, more) {
        const options = {
            layout: layoutOf(styleFor(view.style, more.over)), theme: view.theme, ...more, placeholder: view.placeholder, rows: rowsFor, screen: () => screen,
            // The kernel has a row that says so. Without rows there is only the field.
            empty: "",
            footer: (row) => {
                const said = view.style?.footer !== false && row && shown?.footer?.(row.index)
                if (!said) return null
                // The launcher has the keys itself. As one sign they are only drawn, where several would be taken a second time.
                return { text: said.text, buttons: said.buttons.map((button) => ({ ...button, keys: [button.keys.join("")] })) }
            },
            onButton: (id, row) => { if (row && list === mine) presenter.onButton?.(id, row.index) },
            onPick: (row, modifiers) => { if (row && list === mine) presenter.onPick?.(row.index, modifiers) },
            ...(hasChecks() ? { onCheck: (row) => { if (list === mine) presenter.onPick?.(row.index, []) } } : {}),
            onHighlight: (row) => { if (list === mine) presenter.onHighlight?.(row?.index ?? 0) },
            // It reports escape and a click elsewhere the same way. After escape the app is still in front.
            onDismiss: () => { if (list === mine) presenter.onDismiss?.(frontmost() === frontAtShow ? "escape" : "away") },
        }
        // The launcher has Tab as a key of its own. A Spoon before 0.26 cannot leave it, so it gets no hint.
        const create = () => {
            try {
                return loaded().create({ ...options, takesTab: false, hint: (_, row) => (row && shown?.hint?.(row.index)) || "" })
            } catch {
                return loaded().create(options)
            }
        }
        const mine = create()
        list = mine
        shown = view
        rows = rowsOf(view)
        query = view.query
        screen = screenOf(view.screen)
        frontAtShow = frontmost()
        mine.show(view.query)
        mine.select(view.selected)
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
        shown = view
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
    function picture(style, appearance, theme) {
        // An older Spoon has no icons in its SVG.
        if (!isAtLeast(29)) return null
        return addressOf(loaded().svg({ ...PICTURE, footer: style?.footer === false ? undefined : PICTURE_FOOTER, layout: layoutOf(styleFor(style)), theme, appearance, realIcons: true, shadow: true }))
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

module.exports = { create, iconOf, layoutOf, resolved }
