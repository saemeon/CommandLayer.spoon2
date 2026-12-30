// Short effects over the screen, on a canvas that takes no clicks and no keys. An effect is data:
// what is drawn at first, and what changes when. All of them are played the same way.

"use strict"

/**
 * `at` and `seconds` say when a change starts and how long it takes; `set` gives for the element
 * with this index its new attributes, or nothing.
 * @typedef {{ at: number, seconds: number, curve?: "linear" | "easeIn" | "easeOut", set: (index: number) => Record<string, any> | null }} Change
 * @typedef {{ elements: Record<string, any>[], changes: Change[] }} Effect
 * @typedef {{ w: number, h: number }} Size The screen's
 */

const COLORS = ["#ff5e5b", "#ffc145", "#3ddc97", "#4d9de0", "#b07bff", "#ff8fd2"]
const many = (count, make) => Array.from({ length: count }, (_, index) => make(index))
const box = ({ x, y }, w, h = w) => ({ x, y, w, h })
const color = (hex, alpha) => ({ hex, alpha })

/** @type {Record<string, (size: Size, random: () => number, text?: string) => Effect>} `random` gives 0 to 1 */
const EFFECTS = {
    // From the lower corners up, then down past the lower edge.
    confetti({ w, h }, random) {
        const pieces = many(140, (index) => {
            const left = index % 2 === 0
            const across = w * (0.05 + 0.5 * random())
            const x = left ? across : w - across
            return { w: 7 + 6 * random(), h: 10 + 8 * random(), start: { x: left ? 0 : w, y: h }, top: { x, y: h * (0.05 + 0.5 * random()) }, end: { x: x + w * 0.1 * (random() - 0.5), y: h + 40 }, turns: 360 * (random() * 4 - 2) }
        })
        return {
            elements: pieces.map((piece, index) => ({ type: "rectangle", action: "fill", fillColor: COLORS[index % COLORS.length], frame: box(piece.start, piece.w, piece.h), rotation: 0 })),
            changes: [
                { at: 0, seconds: 0.7, curve: "easeOut", set: (index) => ({ frame: box(pieces[index].top, pieces[index].w, pieces[index].h), rotation: pieces[index].turns * 0.3 }) },
                { at: 0.7, seconds: 2.2, curve: "easeIn", set: (index) => ({ frame: box(pieces[index].end, pieces[index].w, pieces[index].h), rotation: pieces[index].turns }) },
            ],
        }
    },
    snow: (size, random) => falling(size, random, { count: 160, seconds: 8, screens: 1.2, drift: 0.12, make: (at) => {
        const width = 4 + 8 * random()
        return { element: { type: "oval", action: "fill", fillColor: color("#ffffff", 0.6 + 0.4 * random()), withShadow: true, shadow: { blurRadius: 3, color: { alpha: 0.35 }, offset: { x: 0, y: 0 } } }, place: ({ x, y }) => ({ frame: box({ x, y }, width) }), at }
    } }),
    rain: (size, random) => falling(size, random, { count: 220, seconds: 3.5, screens: 4, drift: 0, make: (at) => {
        const length = 25 + 35 * random()
        // All drops fall along the same slant.
        return { element: { type: "segments", action: "stroke", strokeColor: color("#8fb8de", 0.4 + 0.4 * random()), strokeWidth: 1.5 }, place: ({ x, y }) => ({ coordinates: [{ x: x - y * SLANT, y }, { x: x - (y + length) * SLANT, y: y + length }] }), at }
    } }),
    // The signs of a text come down, such as emoji.
    emoji(size, random, text = "") {
        const signs = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map(({ segment }) => segment).filter((sign) => sign.trim())
        if (!signs.length) return { elements: [], changes: [] }
        return falling(size, random, { count: 70, seconds: 4.5, screens: 1.6, drift: 0.06, make: (at, index) => {
            const textSize = 28 + 36 * random()
            return { element: { type: "text", text: signs[index % signs.length], textSize, textAlignment: "center" }, place: ({ x, y }) => ({ frame: box({ x, y }, textSize * 1.6) }), at }
        } })
    },
    // Two flashes and no more: fast flashing can harm.
    thunder({ w, h }, random) {
        const steps = 9
        let x = w * (0.3 + 0.4 * random())
        const bolt = many(steps + 1, (index) => {
            if (index) x += w * 0.09 * (random() - 0.5)
            return { x, y: (h * 0.75 * index) / steps }
        })
        const line = (width, hex) => ({ type: "segments", action: "stroke", coordinates: bolt, strokeWidth: width, strokeColor: color(hex, 0) })
        const looks = [{ hex: "#10131f", most: 0.55 }, { hex: "#ffffff", most: 0.6 }, { hex: "#9fc4ff", most: 0.6 }, { hex: "#ffffff", most: 1 }]
        const light = (share) => (index) => index === 0 ? null : { [index === 1 ? "fillColor" : "strokeColor"]: color(looks[index].hex, looks[index].most * share) }
        const dark = (alpha) => (index) => index === 0 ? { fillColor: color(looks[0].hex, alpha) } : null
        return {
            elements: [...looks.slice(0, 2).map(({ hex }) => ({ type: "rectangle", action: "fill", fillColor: color(hex, 0) })), line(14, looks[2].hex), line(4, looks[3].hex)],
            changes: [
                { at: 0, seconds: 0.5, set: dark(looks[0].most) },
                { at: 0.6, seconds: 0.06, set: light(1) }, { at: 0.7, seconds: 0.35, set: light(0) },
                { at: 1.3, seconds: 0.06, set: light(0.8) }, { at: 1.4, seconds: 0.7, set: light(0) },
                { at: 2.1, seconds: 0.6, set: dark(0) },
            ],
        }
    },
    // Rockets burst one after the other, and their sparks sink and fade.
    fireworks({ w, h }, random) {
        const SPARKS = 36
        const SIZE = 7
        const rockets = many(6, (index) => ({ x: w * (0.15 + 0.7 * random()), y: h * (0.15 + 0.35 * random()), reach: h * (0.14 + 0.1 * random()), at: index * 0.45, hex: COLORS[index % COLORS.length] }))
        const spark = (index, share, sink) => {
            const { x, y, reach } = rockets[Math.floor(index / SPARKS)]
            const angle = (2 * Math.PI * (index % SPARKS)) / SPARKS
            // Two rings.
            const far = reach * share * (index % 2 ? 1 : 0.6)
            return box({ x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far + sink }, SIZE)
        }
        const of = (rocket, look) => (index) => Math.floor(index / SPARKS) === rocket ? look(index) : null
        return {
            elements: many(rockets.length * SPARKS, (index) => ({ type: "oval", action: "fill", fillColor: color(rockets[Math.floor(index / SPARKS)].hex, 0), frame: spark(index, 0, 0) })),
            changes: rockets.flatMap(({ at, hex }, rocket) => [
                { at, seconds: 0.05, set: of(rocket, () => ({ fillColor: color(hex, 1) })) },
                { at: at + 0.05, seconds: 0.6, curve: /** @type {const} */ ("easeOut"), set: of(rocket, (index) => ({ frame: spark(index, 1, 0) })) },
                { at: at + 0.65, seconds: 0.9, curve: /** @type {const} */ ("easeIn"), set: of(rocket, (index) => ({ frame: spark(index, 1.05, h * 0.06), fillColor: color(hex, 0) })) },
            ]),
        }
    },
}

const SLANT = 0.12

/**
 * Things that come down from above the screen until all are below it.
 * @param {Size} size
 * @param {() => number} random
 * @param {{ count: number, seconds: number, screens: number, drift: number, make: (at: { x: number, y: number }, index: number) => any }} how
 *   `screens` is over how many screen heights they are spread, `drift` how far they go sideways, as a share of the width
 * @returns {Effect}
 */
function falling({ w, h }, random, { count, seconds, screens, drift, make }) {
    const MARGIN = 120
    const things = many(count, (index) => make({ x: w * random() * 1.1, y: -MARGIN - h * screens * random() }, index))
    const ends = things.map(({ at }) => ({ x: at.x + w * drift * (random() - 0.5) * 2, y: at.y + h * (1 + screens) + 2 * MARGIN }))
    return {
        elements: things.map(({ element, place, at }) => ({ ...element, ...place(at) })),
        changes: [{ at: 0, seconds, curve: "linear", set: (index) => things[index].place(ends[index]) }],
    }
}

module.exports = Object.assign((host) => ({
    effects: {
        /**
         * Plays an effect on the screen with the keyboard.
         * @param {string} name "confetti", "snow", "rain", "thunder", "fireworks" or "emoji"
         * @param {string} [text] What falls, for "emoji"
         */
        play(name, text) {
            const screen = hs.screen.main()
            if (!screen) return
            const { elements, changes } = EFFECTS[name](screen.fullFrame, Math.random, text)
            if (!elements.length) return
            const canvas = hs.canvas.create(screen.fullFrame).level("screenSaver").clickActivating(false).ignoreMouseEvents(true)
            canvas.appendElements(/** @type {HSCanvasElement[]} */ (elements))
            canvas.show()
            /** @param {Change} change */
            const start = ({ seconds, curve = "linear", set }) => hs.canvas.animate({ duration: seconds, curve }, () => elements.forEach((_, index) => {
                for (const [key, value] of Object.entries(set(index) ?? {})) canvas.setElementAttribute(index, key, value)
            }))
            for (const change of changes) {
                if (change.at) host.after(change.at, () => start(change))
                else start(change)
            }
            host.after(Math.max(...changes.map(({ at, seconds }) => at + seconds)) + 0.1, () => canvas.destroy())
        },
    },
}), { EFFECTS })
