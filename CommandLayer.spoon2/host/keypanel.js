// The key panel: a presenter that draws a picker's rows as tiles, each with a key that picks it.
// It has no text field, so it fits a short, fixed list. The app in front stays in front.
// It comes in shapes: large tiles in the middle, or small ones beside the pointer or along the
// lower edge.

"use strict"

const LETTERS = "asdfghjklqwertyuiopzxcvbnm1234567890"
const GAP = 8
const PAD = 14
const LINE = 22

const within = (value, least, most) => Math.max(least, Math.min(value, most))

/**
 * How a panel looks: the size of a tile, how many stand side by side, and where the panel is.
 * @typedef {{
 *   tile: { w: number, h: number }, small?: boolean, columns: (count: number) => number,
 *   place: (size: { w: number, h: number }, screen: { x: number, y: number, w: number, h: number }, pointer: { x: number, y: number }) => { x: number, y: number },
 * }} Shape
 */

/** @type {Record<string, Shape>} */
const SHAPES = {
    middle: {
        tile: { w: 116, h: 104 },
        columns: (count) => Math.max(3, count <= 12 ? Math.min(count, 4) : 6),
        place: ({ w, h }, screen) => ({ x: screen.x + (screen.w - w) / 2, y: screen.y + (screen.h - h) / 3 }),
    },
    // The keys that can follow, along the lower edge.
    bottom: {
        tile: { w: 230, h: 32 }, small: true,
        columns: (count) => Math.max(1, Math.min(count, 4)),
        place: ({ w, h }, screen) => ({ x: screen.x + (screen.w - w) / 2, y: screen.y + screen.h - h - 4 * GAP }),
    },
    pointer: {
        tile: { w: 230, h: 32 }, small: true,
        columns: (count) => Math.max(1, Math.ceil(count / 12)),
        // A little off the pointer, so that a click which opened the panel picks nothing.
        place: ({ w, h }, screen, pointer) => ({
            x: within(pointer.x + GAP, screen.x, screen.x + screen.w - w), y: within(pointer.y + GAP, screen.y, screen.y + screen.h - h),
        }),
    },
}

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
 * @param {Shape} [shape]
 * @param {{ x: number, y: number }} [pointer]
 * @returns {{ frame: { x: number, y: number, w: number, h: number }, columns: number, first: number, last: number, top: number }}
 *   Tiles `first` to before `last` are shown, from `top` down
 */
function layout(count, lines, selected, screen, shape = SHAPES.middle, pointer = { x: 0, y: 0 }) {
    const { tile } = shape
    const columns = shape.columns(count)
    const top = PAD + lines * LINE + GAP
    const fit = Math.max(1, Math.floor((screen.h * 0.8 - top - PAD) / (tile.h + GAP)))
    const all = Math.ceil(count / columns)
    const rows = Math.min(all, fit)
    const start = Math.max(0, Math.floor(selected / columns) - rows + 1)
    const w = 2 * PAD + columns * tile.w + (columns - 1) * GAP
    const h = top + rows * tile.h + Math.max(0, rows - 1) * GAP + PAD
    const { x, y } = shape.place({ w, h }, screen, pointer)
    return {
        frame: { x: Math.round(x), y: Math.round(y), w, h },
        columns, first: start * columns, last: Math.min(count, (start + rows) * columns), top,
    }
}

/**
 * Creates the presenter.
 * @param {(icon: any) => HSImage | null} imageOf Makes the image of a row's icon
 * @param {Shape} [shape]
 */
function create(imageOf, shape = SHAPES.middle) {
    const { tile: size, small } = shape
    /** @type {any} Where the pointer was when the panel opened */
    let pointer = null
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
    /** @type {HSTimer | null} Runs until a panel that waits is drawn */
    let waiting = null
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
        // What a pick does to the panel: an arrow leads to another one, a pin keeps it open.
        const mark = (row, x, y) => {
            const symbol = { level: "chevron.right", stay: "pin" }[row.next]
            const image = symbol && iconOf({ symbol }, dark)
            if (image) drawn.push({ type: "image", image, imageAlpha: 0.6, frame: { x, y, w: 11, h: 11 }, imageScaling: "scaleProportionally" })
        }
        const badge = (key, x, y, side, letter) => {
            drawn.push(
                { type: "rectangle", action: "fill", frame: { x, y, w: side, h: side }, roundedRectRadii: 6, fillColor: ink(0.14) },
                text(key.toUpperCase(), { x, y: y + 3, w: side, h: side - 4 }, letter, 0.95, { textWeight: "semibold" }),
            )
        }
        lines.forEach((line, index) => {
            drawn.push(text(line, { x: PAD, y: PAD + index * LINE, w: wide, h: LINE }, 13, index ? 0.6 : 0.85, { textAlignment: "left" }))
        })
        for (let i = place.first; i < place.last; i++) {
            const { row, key } = tiles[i]
            const at = i - place.first
            const x = PAD + (at % place.columns) * (size.w + GAP)
            const y = place.top + Math.floor(at / place.columns) * (size.h + GAP)
            drawn.push({
                type: "rectangle", action: "strokeAndFill", frame: { x, y, w: size.w, h: size.h }, roundedRectRadii: small ? 7 : 10, id: i, trackMouseUp: true,
                fillColor: ink(0.06), strokeColor: ink(i === selected ? 0.55 : 0.08), strokeWidth: i === selected ? 2 : 1,
            })
            const image = row.icon ? iconOf(row.icon, dark) : null
            if (small) {
                // One line: the key, the icon, the name.
                if (key) badge(key, x + 5, y + 5, 22, 13)
                if (image) drawn.push({ type: "image", image, frame: { x: x + 35, y: y + 7, w: 18, h: 18 }, imageScaling: "scaleProportionally" })
                drawn.push(text(row.label, { x: x + 61, y: y + 7, w: size.w - 85, h: 20 }, 13, 0.95, { textAlignment: "left" }))
                mark(row, x + size.w - 18, y + 11)
                continue
            }
            if (image) drawn.push({ type: "image", image, frame: { x: x + 12, y: y + 12, w: 28, h: 28 }, imageScaling: "scaleProportionally" })
            if (key) badge(key, x + size.w - 38, y + 12, 26, 15)
            drawn.push(text(row.label, { x: x + 10, y: y + 52, w: size.w - 20, h: 20 }, 13, 0.95, { textAlignment: "left" }))
            mark(row, x + size.w - 21, y + 77)
            if (row.description) drawn.push(text(row.description, { x: x + 10, y: y + 73, w: size.w - 34, h: 18 }, 11, 0.6, { textAlignment: "left" }))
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
        const holds = ({ x, y, w, h }) => pointer.x >= x && pointer.x < x + w && pointer.y >= y && pointer.y < y + h
        const under = pointer && hs.screen.all().find((each) => holds(each.frame))
        const screen = (under || hs.screen.main())?.frame ?? { x: 0, y: 0, w: 1440, h: 900 }
        const place = layout(tiles.length, lines.length, selected, screen, shape, pointer ?? undefined)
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
        // Backspace goes up a level, as escape does.
        take("delete", () => presenter.onDismiss?.("escape"), null)
        clicks = hs.eventtap.addWatcher([hs.eventtap.eventTypes.leftMouseDown], (event) => {
            const at = event.location
            const frame = canvas?.frame()
            if (frame && (waiting || at.x < frame.x || at.y < frame.y || at.x > frame.x + frame.w || at.y > frame.y + frame.h)) presenter.onDismiss?.("away")
            return true
        }, true)
        clicks?.start()
    }

    function show(next) {
        const opening = !canvas
        if (opening && shape === SHAPES.pointer) pointer = hs.mouse.absolutePosition()
        draw(next)
        if (!opening) return
        takeKeys()
        // The keys work from the start, so a person who knows them sees nothing.
        if (view.delay) waiting = hs.timer.doAfter(view.delay, () => { waiting = null; canvas?.show() })
        else canvas?.show()
    }

    function hide() {
        for (const key of keys.splice(0)) { key.disable(); key.destroy() }
        if (clicks) hs.eventtap.removeWatcher(clicks.stop())
        clicks = null
        waiting?.stop()
        waiting = null
        canvas?.destroy()
        canvas = null
    }

    return presenter
}

module.exports = { create, assignKeys, layout, SHAPES }
