// The kernel grows a few lines at a time, which nobody sees.

"use strict"

const assert = require("node:assert/strict")
const fs = require("node:fs")
const path = require("node:path")
const { it } = require("node:test")

const LIMIT = 2400

it("the kernel stays below its limit", () => {
    const lines = fs.readFileSync(path.join(__dirname, "..", "CommandLayer.spoon2", "core", "kernel.js"), "utf8").split("\n").length
    assert.ok(lines <= LIMIT, `core/kernel.js has ${lines} lines, and the limit is ${LIMIT}. Move a part that needs few values of the kernel to a file of its own in core/, as view.js and running.js, or take something out. Raise the limit only if neither works, and say why in devdocs/log.md.`)
})
