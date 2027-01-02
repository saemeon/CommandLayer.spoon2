// The sums are worked out by `bc`, as on a Mac.

"use strict"

const { spawnSync } = require("node:child_process")

module.exports = {
    answers: (command, args, { input = "" } = {}) => command.endsWith("bc") ? { stdout: spawnSync("bc", args, { input, encoding: "utf8" }).stdout ?? "" } : undefined,
}
