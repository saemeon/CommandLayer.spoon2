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
    // A storm: clouds, rain and three strikes. The strikes are more than a second apart, as fast flashing can harm.
    thunder({ w, h }, random) {
        const END = 6.2
        const between = (low, high) => low + (high - low) * random()
        const strikes = [
            { at: 0.9, x: w * between(0.12, 0.3), to: h * 0.6, size: 0.55, flash: 0.22 },
            { at: 2.3, x: w * between(0.42, 0.62), to: h, size: 1, flash: 0.5 },
            { at: 4, x: w * between(0.7, 0.88), to: h * 0.92, size: 0.8, flash: 0.35 },
        ]
        // Everything lights up at a strike, and is dark again soon after.
        const lit = (key, dark, light) => strikes.flatMap(({ at, flash }) => [
            { at, seconds: 0.05, to: { [key]: light(flash) } }, { at: at + 0.09, seconds: 0.6, curve: "easeOut", to: { [key]: dark } },
        ])
        const cover = (hex, alpha) => ({ type: "rectangle", action: "fill", fillColor: color(hex, alpha) })
        const sky = { element: cover("#070a14", 0), steps: [{ at: 0, seconds: 0.7, to: { fillColor: color("#070a14", 0.68) } }, { at: END - 0.9, seconds: 0.9, to: { fillColor: color("#070a14", 0) } }] }
        const flash = { element: cover("#cfdcff", 0), steps: lit("fillColor", color("#cfdcff", 0), (share) => color("#cfdcff", share)) }
        const clouds = many(22, (index) => {
            // Round, as the gradient is: an oval would cut it off.
            const size = w * between(0.2, 0.34)
            const [x, y] = [w * (index / 21) - size / 2, -size * between(0.5, 0.68)]
            const shade = (hex, alpha) => [color(hex, alpha), color(hex, alpha * 0.8), color(hex, alpha * 0.3), color(hex, 0)]
            return { element: { type: "oval", action: "fill", fillGradient: "radial", fillGradientColors: shade("#2b3145", 0), frame: box({ x, y }, size) }, steps: [
                { at: 0, seconds: 0.8, to: { fillGradientColors: shade("#2b3145", 0.95) } },
                { at: 0, seconds: END, curve: "linear", to: { frame: box({ x: x + w * between(0.03, 0.09), y }, size) } },
                ...lit("fillGradientColors", shade("#2b3145", 0.95), (share) => shade("#8d9cc9", 0.6 + 0.35 * share)),
                { at: END - 0.8, seconds: 0.8, to: { fillGradientColors: shade("#2b3145", 0) } },
            ] }
        })
        const drops = many(120, (index) => {
            const [x, length, seconds] = [w * between(0, 1.15), between(35, 90), 0.5 + 0.1 * (index % 3)]
            const drop = (y) => ({ coordinates: [{ x: x - y * SLANT, y }, { x: x - (y + length) * SLANT, y: y + length }] })
            return { element: { type: "segments", action: "stroke", strokeColor: color("#a9c4e6", between(0.2, 0.5)), strokeWidth: 1.5, ...drop(-length - 10) }, steps: many(Math.floor((END - 1.4) / (seconds + 0.1)), (round) => {
                const at = 0.3 + (index % 12) / 20 + round * (seconds + 0.1)
                // Each drop falls again and again; it goes back up unseen.
                return [{ at, seconds, curve: "linear", to: drop(h + 10) }, { at: at + seconds + 0.05, seconds: 0, to: drop(-length - 10) }]
            }).flat() }
        })
        const bolts = strikes.flatMap(({ at, x, to, size }) => {
            const trunk = bolt({ x, y: h * 0.04 }, { x: x + w * between(-0.1, 0.1), y: to }, 6, 0.2, random)
            const twigs = many(7, (index) => {
                const from = trunk[Math.floor(trunk.length * (0.12 + 0.1 * index))]
                const [side, length] = [index % 2 ? 1 : -1, to * between(0.12, 0.3)]
                return bolt(from, { x: from.x + side * length * between(0.5, 1), y: from.y + length * between(0.6, 1) }, 4, 0.22, random)
            })
            // A soft glow, a brighter one, and the white core.
            const lines = [[trunk, 26, "#6f8cff", 0.16], [trunk, 11, "#9db4ff", 0.4], [trunk, 4, "#ffffff", 1], ...twigs.flatMap((twig) => [[twig, 8, "#8aa3ff", 0.22], [twig, 1.8, "#eef2ff", 0.9]])]
            return lines.map(([coordinates, width, hex, alpha]) => ({
                element: { type: "segments", action: "stroke", coordinates, strokeWidth: width * size, strokeColor: color(hex, 0) },
                // Only the thin line flickers, not the screen.
                steps: [[0, 0.04, 1], [0.08, 0.05, 0.35], [0.16, 0.04, 0.95], [0.24, 0.55, 0]].map(([after, seconds, share]) => ({ at: at + after, seconds, to: { strokeColor: color(hex, alpha * share) } })),
            }))
        })
        return scene([sky, ...clouds, flash, ...drops, ...bolts])
    },
    // Rockets climb, burst in different shapes, and their sparks sink and fade. Four at once end it.
    fireworks({ w, h }, random) {
        const between = (low, high) => low + (high - low) * random()
        const kinds = ["ball", "willow", "ring", "ball", "heart", "willow", "ball", "ring", "willow", "ball"]
        const last = kinds.length - 4
        const END = 9.2
        const night = { element: { type: "rectangle", action: "fill", fillColor: color("#050714", 0) }, steps: [{ at: 0, seconds: 0.6, to: { fillColor: color("#050714", 0.75) } }, { at: END - 0.8, seconds: 0.8, to: { fillColor: color("#050714", 0) } }] }
        const rockets = kinds.flatMap((kind, index) => {
            const at = index < last ? 0.2 + index * 0.75 : 5.1 + (index - last) * 0.18
            const share = index < last ? between(0.15, 0.85) : 0.17 + 0.22 * (index - last)
            const place = { x: w * share, y: h * between(0.28, 0.45) }
            const hex = COLORS[index % COLORS.length]
            const other = COLORS[(index + 2) % COLORS.length]
            const burst = at + 0.75
            const streak = (from, to) => ({ coordinates: [{ x: from.x, y: from.y }, { x: to.x, y: to.y }] })
            const start = { x: place.x + w * between(-0.05, 0.05), y: h + 60 }
            const rocket = { element: { type: "segments", action: "stroke", strokeWidth: 3, strokeColor: color("#ffe2a8", 0.9), ...streak(start, { ...start, y: h + 10 }) }, steps: [
                { at, seconds: 0.75, curve: "easeOut", to: streak({ x: place.x, y: place.y + 40 }, place) },
                { at: burst - 0.1, seconds: 0.2, to: { strokeColor: color("#ffe2a8", 0) } },
            ] }
            const glow = (size, alpha) => ({ frame: box({ x: place.x - size, y: place.y - size }, size * 2), fillGradientColors: [color("#ffffff", alpha), color(hex, alpha * 0.4), color(hex, 0)] })
            const flash = { element: { type: "oval", action: "fill", fillGradient: "radial", ...glow(10, 0) }, steps: [
                { at: burst, seconds: 0.08, to: glow(h * 0.1, 0.8) }, { at: burst + 0.09, seconds: 0.8, curve: "easeOut", to: glow(h * 0.2, 0) },
            ] }
            const reach = h * between(0.2, 0.27)
            const sparks = directions(kind, random).map(({ x, y, inner }, each) => {
                const willow = kind === "willow"
                // A shape reads better in dots than in lines.
                const dots = kind === "heart" || kind === "ring" && !inner
                const [tint, sink, fade] = [willow ? "#ffcf70" : inner ? other : hex, h * (willow ? 0.24 : 0.07), willow ? 1.9 : 1.1]
                const point = (far, down) => ({ x: place.x + x * reach * far, y: place.y + y * reach * far + down })
                const tail = { element: { type: "segments", action: "stroke", strokeWidth: willow ? 2 : 1.8, strokeColor: color(tint, 0), ...streak(place, place) }, steps: [
                    { at: burst, seconds: 0.05, to: { strokeColor: color(tint, willow ? 0.85 : 0.75) } },
                    { at: burst, seconds: 0.7, curve: "easeOut", to: streak(point(willow ? 0.3 : 0.5, 0), point(1, 0)) },
                    { at: burst + 0.7, seconds: fade, curve: "easeIn", to: { ...streak(point(willow ? 0.9 : 1, sink * 0.5), point(1.08, sink)), strokeColor: color(tint, 0) } },
                ] }
                const thick = willow ? 3.5 : dots ? 8 : 6
                const ball = ({ x: left, y: top }, size) => ({ frame: box({ x: left - size / 2, y: top - size / 2 }, size) })
                const head = { element: { type: "oval", action: "fill", fillColor: color("#ffffff", 0), ...ball(place, thick) }, steps: [
                    { at: burst, seconds: 0.05, to: { fillColor: color("#ffffff", 1) } },
                    { at: burst, seconds: 0.7, curve: "easeOut", to: ball(point(1, 0), thick) },
                    { at: burst + 0.25, seconds: 0.45, to: { fillColor: color(willow ? "#fff0c4" : tint, 1) } },
                    { at: burst + 0.7, seconds: fade, curve: "easeIn", to: { ...ball(point(1.08, sink), 1.5), fillColor: color(tint, 0) } },
                ] }
                const spark = dots ? [head] : [tail, head]
                if (willow || each % 2) return spark
                // Where a spark goes out, it glitters once.
                const [size, when] = [between(3, 6), burst + between(1.1, 1.8)]
                const glitter = { element: { type: "oval", action: "fill", fillColor: color("#fff6d8", 0), frame: box(point(between(0.8, 1.15), sink * between(0.3, 1)), size) }, steps: [
                    { at: when, seconds: 0.05, to: { fillColor: color("#fff6d8", 1) } }, { at: when + 0.07, seconds: 0.3, to: { fillColor: color("#fff6d8", 0) } },
                ] }
                return [...spark, glitter]
            })
            return [flash, rocket, ...sparks.flat()]
        })
        return scene([night, ...rockets])
    },
}

const SLANT = 0.12

/**
 * An effect from things that each have their own steps.
 * @param {{ element: Record<string, any>, steps: { at: number, seconds: number, curve?: any, to: Record<string, any> }[] }[]} things
 * @returns {Effect}
 */
function scene(things) {
    /** @type {Map<string, Change & { looks: Map<number, Record<string, any>> }>} */
    const changes = new Map()
    things.forEach(({ steps }, index) => {
        for (const { at, seconds, curve = "easeInOut", to } of steps) {
            const key = `${at} ${seconds} ${curve}`
            if (!changes.has(key)) {
                const looks = new Map()
                changes.set(key, { at, seconds, curve, looks, set: (each) => looks.get(each) ?? null })
            }
            const { looks } = /** @type {any} */ (changes.get(key))
            looks.set(index, { ...looks.get(index), ...to })
        }
    })
    return { elements: things.map(({ element }) => element), changes: [...changes.values()].sort((a, b) => a.at - b.at) }
}

/** A jagged line between two points: each piece is bent in its middle, `depth` times. */
function bolt(from, to, depth, bend, random) {
    if (!depth) return [from, to]
    const off = (random() - 0.5) * 2 * bend
    const middle = { x: (from.x + to.x) / 2 + (to.y - from.y) * off, y: (from.y + to.y) / 2 - (to.x - from.x) * off }
    return [...bolt(from, middle, depth - 1, bend, random), ...bolt(middle, to, depth - 1, bend, random).slice(1)]
}

/** Where the sparks of a burst fly: 1 is as far as the burst reaches. */
function directions(kind, random) {
    const around = (count, make) => many(count, (index) => make((2 * Math.PI * index) / count, index))
    if (kind === "heart") return around(44, (turn) => ({ x: Math.sin(turn) ** 3, y: -(13 * Math.cos(turn) - 5 * Math.cos(2 * turn) - 2 * Math.cos(3 * turn) - Math.cos(4 * turn)) / 16 }))
    if (kind === "ring") {
        // A tilted ring around a small ball.
        const tilt = (random() - 0.5) * 1.2
        const ring = around(30, (turn) => {
            const [x, y] = [Math.cos(turn) * 1.15, Math.sin(turn) * 0.35]
            return { x: x * Math.cos(tilt) - y * Math.sin(tilt), y: x * Math.sin(tilt) + y * Math.cos(tilt) }
        })
        return [...ring, ...around(14, (turn) => ({ x: Math.cos(turn) * 0.5, y: Math.sin(turn) * 0.5, inner: true }))]
    }
    // A ball: seen from the front, its sparks end at all distances.
    return around(kind === "willow" ? 40 : 60, (turn, index) => {
        const inner = index % 3 === 0
        const far = inner ? 0.35 + 0.2 * random() : 0.75 + 0.25 * random()
        return { x: Math.cos(turn) * far, y: Math.sin(turn) * far, inner }
    })
}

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
