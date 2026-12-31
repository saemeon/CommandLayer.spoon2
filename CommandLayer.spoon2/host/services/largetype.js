// A text in large letters over everything, until a click or escape.

"use strict"

const { fit, LINE_HEIGHT } = require("../../lib/fit.js")

const MEASURED = 100
const SIZES = { smallest: 20, largest: 400 }
// The part of the screen that stays free on each side.
const MARGIN = 0.06

module.exports = () => {
    /** @type {HSCanvas | null} */
    let canvas = null
    /** @type {HSHotkey | null} */
    let escape = null

    function hide() {
        escape?.destroy()
        canvas?.destroy()
        escape = canvas = null
    }

    return {
        largeType: {
            /** @param {string} text */
            show(text) {
                hide()
                const screen = hs.screen.main()?.fullFrame
                if (!screen) return
                const shown = canvas = hs.canvas.create({ x: screen.x, y: screen.y, w: screen.w, h: screen.h })
                const widths = new Map()
                const widthOf = (part) => {
                    if (!widths.has(part)) widths.set(part, (/** @type {{ w: number }} */ (shown.minimumTextSize({ textSize: MEASURED, textWeight: "semibold" }, part)).w ?? 0) / MEASURED)
                    return widths.get(part)
                }
                const box = { w: screen.w * (1 - 2 * MARGIN), h: screen.h * (1 - 2 * MARGIN) }
                const { size, lines, height } = fit(text, box, widthOf, SIZES)
                const top = (screen.h - height) / 2
                /** @type {any[]} */
                const elements = [
                    { type: "rectangle", action: "fill", frame: { x: 0, y: 0, w: screen.w, h: screen.h }, fillColor: { hex: "#000000", alpha: 0.82 } },
                    // A line is an element of its own, so that it breaks where it was measured.
                    ...lines.map((line, index) => ({
                        type: "text", text: line, textSize: size, textWeight: "semibold", textColor: "#ffffff", textAlignment: "center", textLineBreak: "clip",
                        frame: { x: 0, y: top + index * size * LINE_HEIGHT, w: screen.w, h: size * LINE_HEIGHT },
                    })),
                ]
                shown.replaceElements(elements)
                shown.level("screenSaver").behaviorList(["canJoinAllSpaces", "fullScreenAuxiliary"]).clickActivating(false)
                    .canvasMouseEvents(true, false, false, false, true, false).mouseCallback(() => hide())
                shown.show()
                escape = hs.hotkey.bind([], "escape", hide)
            },
            hide,
        },
    }
}
