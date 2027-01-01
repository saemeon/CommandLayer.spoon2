// A modifier as a key: `shift shift` is a double tap, as VS Code writes it, and `rightcmd` is one
// tap. macOS gives such a key to no hotkey, so it is read from the modifiers that are held.

"use strict"

const MODIFIERS = ["ctrl", "alt", "shift", "cmd"]
// A modifier held longer than this was meant for something else, and so was a second tap that comes later.
const SECONDS = 0.3

const plain = (name) => name.replace(/^(left|right)/, "")

/** The modifier keys that are down, by side where macOS tells it: `["cmd", "leftCmd"]` is one key. */
function keysOf(flags) {
    const names = flags.map((flag) => flag.toLowerCase())
    const sided = names.filter((name) => name !== plain(name) && MODIFIERS.includes(plain(name)))
    return [...sided, ...names.filter((name) => MODIFIERS.includes(name) && !sided.some((each) => plain(each) === name))]
}

/**
 * Finds the taps in what the keyboard does.
 * @param {string[]} taps The ones to look for, in the spelling of `normalizeTap`
 * @param {(tap: string) => void} onTap
 */
function create(taps, onTap) {
    /** @type {{ key: string, at: number } | null} The only modifier that is down, while nothing else was pressed */
    let down = null
    /** @type {{ key: string, at: number } | null} The tap before, while a second one can follow */
    let last = null
    let count = 0

    /** Another key, or a click: the modifier belongs to it. */
    function other() {
        down = null
        last = null
    }

    /**
     * The modifiers that are held changed.
     * @param {string[]} flags As `hs.eventtap` names them
     * @param {number} now In milliseconds
     */
    function held(flags, now) {
        const keys = keysOf(flags)
        const before = count
        count = keys.length
        if (count > 1) { other(); return }
        if (count === 1) {
            if (before === 0) down = { key: keys[0], at: now }
            return
        }
        const mine = down
        down = null
        if (!mine || now - mine.at > SECONDS * 1000) { last = null; return }
        const { key } = mine
        const isSecond = last && mine.at - last.at <= SECONDS * 1000
        const double = !isSecond ? [] : [...(last?.key === key ? [`${key} ${key}`] : []), ...(plain(last?.key ?? "") === plain(key) ? [`${plain(key)} ${plain(key)}`] : [])]
        const tap = [...double, key, plain(key)].find((each) => taps.includes(each))
        last = tap ? null : { key, at: now }
        if (tap) onTap(tap)
    }

    return { held, other }
}

module.exports = { MODIFIERS, create }
