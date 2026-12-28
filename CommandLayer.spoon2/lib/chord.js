// Keys as macOS writes them in its menus: ⌃⌥⇧⌘ and a sign for a key without a letter.

"use strict"

const SIGNS = {
    ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", enter: "↩", escape: "⎋", tab: "⇥", space: "Space",
    backspace: "⌫", delete: "⌦", left: "←", right: "→", up: "↑", down: "↓", home: "↖", end: "↘", pageup: "⇞", pagedown: "⇟",
}

/**
 * Writes a key of keybindings.json with macOS's signs.
 * @param {string} key In the kernel's spelling: `shift+cmd+p`, or `ctrl+alt+k m` for keys one after another
 * @returns {string} Such as `⇧⌘P` or `⌃⌥K M`
 */
function symbols(key) {
    return key.split(" ").map((chord) => {
        const parts = chord === "+" ? ["+"] : chord.endsWith("++") ? [...chord.slice(0, -2).split("+"), "+"] : chord.split("+")
        return parts.map((part) => SIGNS[part] ?? part.toUpperCase()).join("")
    }).join(" ")
}

module.exports = { symbols }
