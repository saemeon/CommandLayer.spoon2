"use strict"

const { it } = require("node:test")
const assert = require("node:assert/strict")
const { symbols } = require("../CommandLayer.spoon2/lib/chord.js")

it("writes keys as macOS does in its menus", () => {
    const written = ["shift+cmd+p", "ctrl+alt+k m p", "ctrl+alt+shift+cmd+space", "cmd+enter", "f17", "cmd++", "+", "alt+left", "cmd+.", "cmd+backspace", "cmd+delete", "cmd+forwarddelete"].map(symbols)
    assert.deepEqual(written, ["⇧⌘P", "⌃⌥K M P", "⌃⌥⇧⌘Space", "⌘↩", "F17", "⌘+", "+", "⌥←", "⌘.", "⌘⌫", "⌘⌫", "⌘⌦"])
})
