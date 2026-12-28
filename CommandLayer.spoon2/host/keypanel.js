// The key panel: a presenter that draws a picker's rows as tiles, each with a key that picks it.
// It has no text field, so it fits a short, fixed list. The app in front stays in front.

"use strict"

const LETTERS = "asdfghjklqwertyuiopzxcvbnm1234567890"
const TILE = { w: 116, h: 104 }
const GAP = 8
const PAD = 14
const LINE = 22

/**
 * Gives each row that can be picked its key: the one it asks for, else a free letter of its
 * label, else the next free one.
 * @param {{ label: string, enabled: boolean, mnemonic?: string }[]} rows
 * @returns {(string | undefined)[]} One per row; nothing for a row that cannot be picked, and
 *   for the rows left when all keys are used
 */
function assignKeys(rows) {
    const taken = new Set()
    const take = (key) => { if (!key || taken.has(key)) return undefined; taken.add(key); return key }
    const keys = rows.map((row) => {
        const wanted = row.mnemonic?.toLowerCase()
        return row.enabled && wanted?.length === 1 && LETTERS.includes(wanted) ? take(wanted) : undefined
    })
    rows.forEach((row, index) => {
        if (!row.enabled || keys[index]) return
        keys[index] = take([...row.label.toLowerCase(), ...LETTERS].find((letter) => LETTERS.includes(letter) && !taken.has(letter)))
    })
    return keys
}

/**
 * Works out the panel's size and which tiles are shown.
 * @param {number} count The number of tiles
 * @param {number} lines The number of lines above them
 * @param {number} selected The tile that has to be in sight
 * @param {{ x: number, y: number, w: number, h: number }} screen
 * @returns {{ frame: { x: number, y: number, w: number, h: number }, columns: number, first: number, last: number, top: number }}
 *   Tiles `first` to before `last` are shown, from `top` down
 */
function layout(count, lines, selected, screen) {
    const columns = Math.max(3, count <= 12 ? Math.min(count, 4) : 6)
    const top = PAD + lines * LINE + GAP
    const fit = Math.max(1, Math.floor((screen.h * 0.8 - top - PAD) / (TILE.h + GAP)))
    const all = Math.ceil(count / columns)
    const rows = Math.min(all, fit)
    const start = Math.max(0, Math.floor(selected / columns) - rows + 1)
    const w = 2 * PAD + columns * TILE.w + (columns - 1) * GAP
    const h = top + rows * TILE.h + Math.max(0, rows - 1) * GAP + PAD
    return {
        frame: { x: Math.round(screen.x + (screen.w - w) / 2), y: Math.round(screen.y + (screen.h - h) / 3), w, h },
        columns, first: start * columns, last: Math.min(count, (start + rows) * columns), top,
    }
}

/**
 * Creates the presenter.
 * @param {(icon: any) => HSImage | null} imageOf Makes the image of a row's icon
 */
function create(imageOf) {
    /** @type {HSCanvas | null} */
    let canvas = null
    /** @type {any} What is drawn: the kernel's view */
    let view = null
    /** @type {{ row: any, index: number, key?: string }[]} The rows that can be picked */
    let tiles = []
    let selected = 0
    let columns = 1
    /** @type {HSHotkey[]} */
    let keys = []
    /** @type {HSEventTap | null} */
    let clicks = null
    /** @type {Map<string, HSImage | null>} */
    const tinted = new Map()

    const presenter = {
        /** @type {((query: string) => void) | null} */
        onQuery: null,
        /** @type {((index: number, modifiers: string[]) => void) | null} */
        onPick: null,
        /** @type {((reason: "escape" | "away") => void) | null} */
        onDismiss: null,
        show, update: draw, hide, highlighted: () => tiles[selected]?.index ?? 0,
    }

    // A symbol is drawn black, which a dark panel does not show; so it is filled with the
    // colour of the text. Pictures of apps and files stay as they are.
    function iconOf(icon, dark) {
        const image = imageOf(icon)
        if (!image || !icon.symbol) return image
        const name = `${icon.symbol} ${dark}`
        if (!tinted.has(name)) {
            const sheet = hs.canvas.create({ x: 0, y: 0, w: 64, h: 64 })
            sheet.appendElements([
                { type: "image", image, frame: { x: 4, y: 4, w: 56, h: 56 }, imageScaling: "scaleProportionally" },
                { type: "rectangle", action: "fill", fillColor: { white: dark ? 0.95 : 0.15, alpha: 1 }, compositeRule: "sourceIn", frame: { x: 0, y: 0, w: 64, h: 64 } },
            ])
            tinted.set(name, sheet.imageFromCanvas())
            sheet.destroy()
        }
        return tinted.get(name) ?? image
    }

    function elements(place, lines, dark) {
        const ink = (alpha) => ({ white: dark ? 1 : 0, alpha })
        const text = (value, frame, size, alpha, more = {}) => ({
            type: "text", text: value, frame, textSize: size, textColor: ink(alpha), textAlignment: "center", textLineBreak: "truncateTail", ...more,
        })
        const wide = place.frame.w - 2 * PAD
        /** @type {any[]} */
        const drawn = [{
            type: "rectangle", action: "strokeAndFill", frame: { x: 0.5, y: 0.5, w: place.frame.w - 1, h: place.frame.h - 1 }, roundedRectRadii: 14,
            fillColor: { white: dark ? 0.13 : 0.96, alpha: 0.97 }, strokeColor: ink(0.2), strokeWidth: 1,
        }]
        lines.forEach((line, index) => {
            drawn.push(text(line, { x: PAD, y: PAD + index * LINE, w: wide, h: LINE }, 13, index ? 0.6 : 0.85, { textAlignment: "left" }))
        })
        for (let i = place.first; i < place.last; i++) {
            const { row, key } = tiles[i]
            const at = i - place.first
            const x = PAD + (at % place.columns) * (TILE.w + GAP)
            const y = place.top + Math.floor(at / place.columns) * (TILE.h + GAP)
            drawn.push({
                type: "rectangle", action: "strokeAndFill", frame: { x, y, w: TILE.w, h: TILE.h }, roundedRectRadii: 10, id: i, trackMouseUp: true,
                fillColor: ink(0.06), strokeColor: ink(i === selected ? 0.55 : 0.08), strokeWidth: i === selected ? 2 : 1,
            })
            const image = row.icon ? iconOf(row.icon, dark) : null
            if (image) drawn.push({ type: "image", image, frame: { x: x + 12, y: y + 12, w: 28, h: 28 }, imageScaling: "scaleProportionally" })
            if (key) {
                drawn.push(
                    { type: "rectangle", action: "fill", frame: { x: x + TILE.w - 38, y: y + 12, w: 26, h: 26 }, roundedRectRadii: 6, fillColor: ink(0.14) },
                    text(key.toUpperCase(), { x: x + TILE.w - 38, y: y + 15, w: 26, h: 22 }, 15, 0.95, { textWeight: "semibold" }),
                )
            }
            drawn.push(text(row.label, { x: x + 10, y: y + 52, w: TILE.w - 20, h: 20 }, 13, 0.95, { textAlignment: "left" }))
            if (row.description) drawn.push(text(row.description, { x: x + 10, y: y + 73, w: TILE.w - 20, h: 18 }, 11, 0.6, { textAlignment: "left" }))
        }
        return drawn
    }

    function draw(next) {
        view = next
        const letters = assignKeys(view.rows)
        tiles = view.rows.flatMap((row, index) => row.enabled ? [{ row, index, key: letters[index] }] : [])
        selected = Math.max(0, tiles.findIndex((tile) => tile.index === view.selected))
        paint()
    }

    function paint() {
        const lines = [view.placeholder, ...view.rows.filter((row) => !row.enabled).map((row) => [row.label, row.description].filter(Boolean).join(": "))]
        const screen = hs.screen.main()?.frame ?? { x: 0, y: 0, w: 1440, h: 900 }
        const place = layout(tiles.length, lines.length, selected, screen)
        columns = place.columns
        canvas ??= hs.canvas.create(place.frame).level("modalPanel").clickActivating(false)
            .mouseCallback((_, message, id) => { if (message === "mouseUp" && typeof id === "number") pick(id) })
        canvas.setFrame(place.frame)
        canvas.replaceElements(elements(place, lines, hs.hostinfo.interfaceStyle() === "dark"))
    }

    function pick(index) {
        const tile = tiles[index]
        if (!tile) return
        selected = index
        presenter.onPick?.(tile.index, [])
    }

    function move(by) {
        const to = selected + by
        if (to < 0 || to >= tiles.length) return
        selected = to
        paint()
    }

    function takeKeys() {
        const take = (name, pressed, repeated) => {
            const key = hs.hotkey.create([], name, pressed, null, repeated)
            // A key the person bound themself stays theirs.
            if (key?.enable()) keys.push(key)
        }
        // Every letter, so one without a tile does not land in the app in front.
        for (const letter of LETTERS) {
            const find = () => tiles.findIndex((tile) => tile.key === letter)
            take(letter, () => pick(find()), () => { if (tiles[find()]?.row.repeat) pick(find()) })
        }
        for (const [name, by] of /** @type {[string, () => number][]} */ ([["left", () => -1], ["right", () => 1], ["up", () => -columns], ["down", () => columns]])) {
            take(name, () => move(by()), () => move(by()))
        }
        take("return", () => pick(selected), null)
        clicks = hs.eventtap.addWatcher([hs.eventtap.eventTypes.leftMouseDown], (event) => {
            const at = event.location
            const frame = canvas?.frame()
            if (frame && (at.x < frame.x || at.y < frame.y || at.x > frame.x + frame.w || at.y > frame.y + frame.h)) presenter.onDismiss?.("away")
            return true
        }, true)
        clicks?.start()
    }

    function show(next) {
        const opening = !canvas
        draw(next)
        if (!opening) return
        takeKeys()
        canvas?.show()
    }

    function hide() {
        for (const key of keys.splice(0)) { key.disable(); key.destroy() }
        if (clicks) hs.eventtap.removeWatcher(clicks.stop())
        clicks = null
        canvas?.destroy()
        canvas = null
    }

    return presenter
}

module.exports = { create, assignKeys, layout }
