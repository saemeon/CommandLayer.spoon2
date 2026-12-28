// The presenter: draws the kernel's rows in `hs.chooser`. It shows exactly the rows it is
// given and filters none; matching and ranking stay in the kernel.

"use strict"

const MODIFIERS = ["ctrl", "alt", "shift", "cmd"]

/** @type {Map<string, HSImage | null>} One image per icon, made once. */
const images = new Map()

/**
 * Makes the image for a row's icon.
 * @param {any} icon `{ app: bundleID }`, `{ file: path }`, `{ fileType: uti }`, `{ symbol: name }`
 *   or `{ path: imageFile }`
 * @returns {HSImage | null}
 */
function imageOf(icon) {
    if (!icon || typeof icon !== "object") return null
    const key = JSON.stringify(icon)
    if (!images.has(key)) {
        let image = null
        if (icon.app) image = HSImage.fromAppBundle(icon.app)
        else if (icon.file) image = HSImage.iconForFile(icon.file)
        else if (icon.fileType) image = HSImage.iconForFileType(icon.fileType)
        else if (icon.symbol) image = HSImage.fromSymbol(icon.symbol)
        else if (icon.path) image = HSImage.fromPath(icon.path)
        images.set(key, image)
    }
    return images.get(key) ?? null
}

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

    function show(view) {
        chooser ??= build()
        choices = toChoices(view.rows)
        chooser.placeholder = view.placeholder
        chooser.width = options.width
        chooser.visibleRows = options.rows
        chooser.query = view.query
        if (chooser.isVisible) {
            chooser.refreshChoices()
        } else {
            frontAtShow = hs.application.frontmost()?.pid ?? null
            chooser.show()
        }
        chooser.selectedRow = view.selected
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

module.exports = { create, imageOf }
