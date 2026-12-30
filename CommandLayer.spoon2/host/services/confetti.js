// Confetti from the lower corners of the screen, on a canvas that takes no clicks and no keys.

"use strict"

const PIECES = 140
const COLORS = ["#ff5e5b", "#ffc145", "#3ddc97", "#4d9de0", "#b07bff", "#ff8fd2"]
const UP_SECONDS = 0.7
const DOWN_SECONDS = 2.2

/**
 * Where each piece starts, how high it flies and where it lands.
 * @param {{ w: number, h: number }} size The screen's
 * @param {() => number} random From 0 to 1
 * @returns {{ color: string, w: number, h: number, start: { x: number, y: number }, top: { x: number, y: number }, end: { x: number, y: number }, turns: number }[]}
 */
function pieces({ w, h }, random) {
    return Array.from({ length: PIECES }, (_, index) => {
        const left = index % 2 === 0
        const across = w * (0.05 + 0.5 * random())
        const x = left ? across : w - across
        return {
            color: COLORS[index % COLORS.length], w: 7 + 6 * random(), h: 10 + 8 * random(),
            start: { x: left ? 0 : w, y: h }, top: { x, y: h * (0.05 + 0.5 * random()) },
            end: { x: x + w * 0.1 * (random() - 0.5), y: h + 40 }, turns: 360 * (random() * 4 - 2),
        }
    })
}

module.exports = Object.assign(() => ({
    confetti: {
        async show() {
            const screen = hs.screen.main()
            if (!screen) return
            const flying = pieces(screen.fullFrame, Math.random)
            const canvas = hs.canvas.create(screen.fullFrame).level("screenSaver").clickActivating(false).ignoreMouseEvents(true)
            canvas.appendElements(flying.map(({ color, w, h, start }) => ({ type: "rectangle", action: "fill", fillColor: color, frame: { ...start, w, h }, rotation: 0 })))
            const move = (place, share) => () => flying.forEach((piece, index) => {
                canvas.setElementAttribute(index, "frame", { ...piece[place], w: piece.w, h: piece.h })
                canvas.setElementAttribute(index, "rotation", piece.turns * share)
            })
            try {
                canvas.show()
                await hs.canvas.animate({ duration: UP_SECONDS, curve: "easeOut" }, move("top", 0.3))
                await hs.canvas.animate({ duration: DOWN_SECONDS, curve: "easeIn" }, move("end", 1))
            } finally {
                canvas.destroy()
            }
        },
    },
}), { pieces })
