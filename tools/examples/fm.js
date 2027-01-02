// What Apple's language model picks for the sentence of the example.

"use strict"

module.exports = {
    uses: ["apps"],
    services: { applications: { running: () => [], frontmost: () => null }, fs: { exists: () => false }, expand: (path) => path },
    answers: (command, args, { input = "" } = {}) => command === "/bin/sh" && input.includes("Choice") ? {
        stdout: JSON.stringify({ command: /"([^"]*Dark[^"]*)"/.exec(input)?.[1] ?? "NONE" }),
    } : undefined,
}
