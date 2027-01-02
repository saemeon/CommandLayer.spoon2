// Keys as macOS writes them in its menus: ⌃⌥⇧⌘ and a sign for a key without a letter.

"use strict"

const SIGNS = {
    ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", enter: "↩", escape: "⎋", tab: "⇥", space: "Space",
    backspace: "⌫", delete: "⌫", forwarddelete: "⌦", left: "←", right: "→", up: "↑", down: "↓", home: "↖", end: "↘", pageup: "⇞", pagedown: "⇟",
}

// The names that hs.hotkey knows, from `hs.keycodes.map`, and the two that `init.js` translates. A single
// character is not here: which ones there are depends on the keyboard layout.
const NAMES = new Set(["enter", "backspace", "return", "tab", "space", "delete", "forwarddelete", "escape", "help", "capslock", "fn",
    "home", "end", "pageup", "pagedown", "left", "right", "up", "down", ...Array.from({ length: 20 }, (_, index) => `f${index + 1}`),
    "volup", "voldown", "mute", "rightcmd", "rightshift", "rightalt", "rightctrl",
    ...[..."0123456789.-*/=,", "enter", "clear"].map((key) => `pad${key}`), "yen", "underscore", "eisu", "kana",
    "minus", "equal", "leftbracket", "rightbracket", "backslash", "semicolon", "quote", "comma", "period", "slash", "grave"])

/** Whether a key can have this name. Some layouts have a key that types two letters, such as لا. */
const isKeyName = (name) => [...name].length === 1 || NAMES.has(name) || /[^ -~]/.test(name)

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

module.exports = { NAMES, isKeyName, symbols, signs }
