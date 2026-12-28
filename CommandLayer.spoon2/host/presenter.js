// The presenter: draws the kernel's rows in `hs.chooser`. It shows exactly the rows it is
// given and filters none; matching and ranking stay in the kernel.

"use strict"

const styles = require("../core/style.js")

const MODIFIERS = ["ctrl", "alt", "shift", "cmd"]

/** @type {Map<string, HSImage | null>} One image per icon, made once. */
const images = new Map()

/**
 * Where the chooser goes on a screen: centred, a quarter of the way down, as the app places it
 * the first time.
 * @param {{ x: number, y: number, w: number, h: number }} screen The screen's frame
 * @param {number} width The chooser's width as a share of the screen's
 * @returns {{ x: number, y: number, w: number }}
 */
function placeOn(screen, width) {
    const w = Math.round(screen.w * width)
    return { x: Math.round(screen.x + (screen.w - w) / 2), y: Math.round(screen.y + screen.h / 4), w }
}

const GLYPH = 64
// An image has one colour, so there is one for each appearance of macOS.
const GLYPH_COLORS = { light: { red: 0.25, green: 0.25, blue: 0.28, alpha: 1 }, dark: { red: 0.88, green: 0.88, blue: 0.9, alpha: 1 } }

/**
 * Draws one glyph of an installed font as an image.
 * @param {string} font The font's PostScript name
 * @param {string} glyph
 * @param {"light" | "dark"} appearance
 * @returns {HSImage | null} Null when the font is not installed
 */
function glyphImage(font, glyph, appearance) {
    const canvas = hs.canvas.create({ x: 0, y: 0, w: GLYPH, h: GLYPH })
    try {
        // A font that is not installed is drawn in the system font, which shows a boxed
        // question mark for a private glyph. The two then measure the same.
        const size = /** @type {any} */ (canvas.minimumTextSize({ textFont: font, textSize: GLYPH }, glyph))
        const system = /** @type {any} */ (canvas.minimumTextSize({ textSize: GLYPH }, glyph))
        if (size.w === system.w && size.h === system.h) return null
        canvas.appendElements([{
            type: "text", text: glyph, textFont: font, textSize: GLYPH * 0.8, textAlignment: "center", textColor: GLYPH_COLORS[appearance],
            frame: { x: 0, y: GLYPH * 0.06, w: GLYPH, h: GLYPH },
        }])
        return canvas.imageFromCanvas()
    } finally {
        canvas.destroy()
    }
}

/**
 * Makes the image for a row's icon.
 * @param {any} icon `{ app: bundleID }`, `{ file: path }`, `{ fileType: uti }`, `{ symbol: name }`,
 *   `{ path: imageFile }` or `{ font: name, glyph: text }`. Its `fallback` is drawn when this
 *   one cannot be: a kind not known here, a font that is not installed
 * @returns {HSImage | null}
 */
function imageOf(icon) {
    if (!icon || typeof icon !== "object") return null
    const appearance = icon.font && hs.hostinfo.interfaceStyle() === "dark" ? "dark" : "light"
    const key = `${appearance} ${JSON.stringify(icon)}`
    if (!images.has(key)) {
        let image = null
        if (icon.app) image = HSImage.fromAppBundle(icon.app)
        else if (icon.file) image = HSImage.iconForFile(icon.file)
        else if (icon.fileType) image = HSImage.iconForFileType(icon.fileType)
        else if (icon.symbol) image = HSImage.fromSymbol(icon.symbol)
        else if (icon.path) image = HSImage.fromPath(icon.path)
        else if (icon.font && icon.glyph) image = glyphImage(icon.font, icon.glyph, appearance)
        images.set(key, image ?? imageOf(icon.fallback))
    }
    return images.get(key) ?? null
}

/**
 * Puts the caret behind the text of the search field. The chooser selects all of it when it gets
 * the keyboard, so the first key typed would replace a prefix.
 * @param {HSAXElement | null | undefined} field The element with the keyboard focus
 * @param {string} query The text the field was given
 * @returns {boolean} False while the field does not hold that text
 */
function caretToEnd(field, query) {
    if (!field || field.attributeValue("AXValue") !== query) return false
    const selected = field.attributeValue("AXSelectedTextRange")
    if (selected?.length === query.length) {
        field.setAttributeValue("AXSelectedTextRange", { location: query.length, length: 0 })
    }
    return true
}

// What the chooser draws without a style, so that a property taken out of the settings goes back.
const PLAIN = {
    backgroundColor: null, borderColor: null, textColor: null, subTextColor: null, queryColor: null, placeholderColor: null,
    selectionColor: null, borderWidth: 1, cornerRadius: 14, textSize: 14, subTextSize: 12, querySize: 20,
}

function colorOf(text) {
    const { red, green, blue, alpha } = styles.partsOf(text)
    return HSColor.rgb(red, green, blue, alpha)
}

const CARET_SECONDS = 0.02
const CARET_TRIES = 5
const PLACEHOLDER_SECONDS = 0.03

/**
 * Creates the presenter.
 * @param {{ width: number, rows: number }} options The chooser's width as a share of the
 *   screen and its number of visible rows; read on each show
 */
function create(options) {
    /** @type {HSChooser | null} */
    let chooser = null
    /** @type {HSChooserChoice[]} */
    let choices = []
    // True while the presenter itself hides the chooser, so the report is not a dismissal.
    let quiet = false
    // Set by the host when its own escape key was pressed, so a dismissal the chooser
    // reports afterwards is not read as a click on another app.
    let escaped = false

    const presenter = {
        /** @type {((query: string) => void) | null} */
        onQuery: null,
        /** @type {((index: number, modifiers: string[]) => void) | null} */
        onPick: null,
        /** @type {((reason: "escape" | "away") => void) | null} */
        onDismiss: null,
        show, update, hide, highlighted, escape,
    }

    function toChoices(rows) {
        return rows.map((row, index) => {
            /** @type {HSChooserChoice} */
            const choice = { text: row.label, valid: row.enabled, index }
            if (row.description) choice.subText = row.description
            const image = imageOf(row.icon)
            if (image) choice.image = image
            return choice
        })
    }

    function build() {
        const made = hs.chooser.create()
        made.setChoices(() => choices)
        made.onQueryChange = (query) => presenter.onQuery?.(query)
        made.onSelect = (item) => {
            if (quiet) return
            if (item) {
                const modifiers = hs.eventtap.currentModifiers().filter((name) => MODIFIERS.includes(name))
                presenter.onPick?.(item.index, modifiers)
            } else {
                const reason = escaped || wasEscape() ? "escape" : "away"
                escaped = false
                presenter.onDismiss?.(reason)
            }
        }
        made.onInvalid = (item) => presenter.onPick?.(item.index, [])
        return made
    }

    // The chooser reports escape and a click on another app the same way. After escape the
    // app in front is the one that was in front when the chooser opened.
    let frontAtShow = null
    function wasEscape() {
        return hs.application.frontmost()?.pid === frontAtShow
    }

    // The field gets its text and the focus a moment after `show()`. Text that was typed
    // meanwhile has replaced the selection, and then there is nothing left to do.
    let shows = 0
    function placeCaret(query) {
        const mine = shows
        const attempt = (left) => {
            if (mine !== shows || !chooser?.isVisible) return
            try {
                const own = hs.application.fromPID(hs.appinfo.pid)
                if (caretToEnd(own && hs.ax.applicationElement(own)?.attributeValue("AXFocusedUIElement"), query)) return
            } catch {
                // The text stays selected, which is no reason to stop the launcher.
                return
            }
            if (left > 1) hs.timer.doAfter(CARET_SECONDS, () => attempt(left - 1))
        }
        hs.timer.doAfter(0, () => attempt(CARET_TRIES))
    }

    // An empty field goes on drawing the placeholder of the step before when its text and its
    // placeholder change together. One more change once it is empty draws the right one; the
    // zero width space makes it a change and is not seen.
    function redrawPlaceholder(text) {
        const mine = shows
        hs.timer.doAfter(PLACEHOLDER_SECONDS, () => {
            if (mine === shows && chooser?.isVisible && chooser.placeholder === text) chooser.placeholder = `${text}\u200b`
        })
    }

    let drawnStyle = "{}"
    function applyStyle(style = {}) {
        const next = JSON.stringify(style)
        if (next === drawnStyle) return
        drawnStyle = next
        for (const [name, value] of Object.entries({ ...PLAIN, ...style })) {
            /** @type {any} */ (chooser)[name] = typeof value === "string" ? colorOf(value) : value
        }
    }

    function show(view) {
        shows++
        chooser ??= build()
        applyStyle(view.style)
        choices = toChoices(view.rows)
        chooser.placeholder = view.placeholder
        chooser.width = options.width
        chooser.visibleRows = options.rows
        chooser.query = view.query
        if (chooser.isVisible) {
            chooser.refreshChoices()
        } else {
            frontAtShow = hs.application.frontmost()?.pid ?? null
            // The chooser stays where it was last placed, so it is placed on each show:
            // on the screen with the focused window.
            const screen = hs.screen.main()?.frame
            if (screen) {
                const at = placeOn(screen, options.width)
                chooser.frame = new HSRect(at.x, at.y, at.w, 0)
            }
            chooser.show()
        }
        chooser.selectedRow = view.selected
        if (view.query === "") redrawPlaceholder(view.placeholder)
        else placeCaret(view.query)
    }

    function update(view) {
        if (!chooser) return
        choices = toChoices(view.rows)
        chooser.placeholder = view.placeholder
        chooser.refreshChoices()
        chooser.selectedRow = view.selected
    }

    function hide() {
        if (!chooser?.isVisible) return
        quiet = true
        try {
            chooser.hide()
        } finally {
            quiet = false
        }
    }

    function highlighted() {
        return chooser ? chooser.selectedRow : 0
    }

    // Escape pressed through the host's own key: hide and report it as escape.
    function escape() {
        escaped = true
        hide()
        escaped = false
        presenter.onDismiss?.("escape")
    }

    return presenter
}

module.exports = { create, imageOf, glyphImage, placeOn, caretToEnd }
