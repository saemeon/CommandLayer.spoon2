// The shortcuts of a person, as `shortcuts list` prints them.

"use strict"

const NAMES = ["Focus Work", "Focus Reading", "Focus Sleep", "Resize Pictures", "Water the Plants"]

module.exports = { answers: (command, args) => command.endsWith("shortcuts") && args[0] === "list" ? { stdout: `${NAMES.join("\n")}\n` } : undefined }
