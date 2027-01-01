// Keys as macOS writes them in its menus: ⌃⌥⇧⌘ and a sign for a key without a letter.

"use strict"

const SIGNS = {
    ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", enter: "↩", escape: "⎋", tab: "⇥", space: "Space",
    backspace: "⌫", delete: "⌦", left: "←", right: "→", up: "↑", down: "↓", home: "↖", end: "↘", pageup: "⇞", pagedown: "⇟",
}

/** The signs of one chord, one for each key: `shift+cmd+p` gives `⇧`, `⌘` and `P`. */
function signsOf(chord) {
    const parts = chord === "+" ? ["+"] : chord.endsWith("++") ? [...chord.slice(0, -2).split("+"), "+"] : chord.split("+")
    return parts.map((part) => {
        const [, side, name] = /^(left|right)(.+)$/.exec(part) ?? []
        return side ? `${side === "left" ? "Left" : "Right"} ${SIGNS[name]}` : SIGNS[part] ?? part.toUpperCase()
    })
}

/**
 * Writes a key of keybindings.json with macOS's signs.
 * @param {string} key In the kernel's spelling: `shift+cmd+p`, or `ctrl+alt+k m` for keys one after another
 * @returns {string} Such as `⇧⌘P` or `⌃⌥K M`
 */
function symbols(key) {
    return key.split(" ").map((chord) => signsOf(chord).join("")).join(" ")
}

/** The signs of all its keys, for a presenter that draws each as a key. */
const signs = (key) => key.split(" ").flatMap(signsOf)

module.exports = { symbols, signs }
