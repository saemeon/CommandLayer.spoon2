/**
 * A keyboard launcher shaped like VS Code's command palette.
 *
 * Commands run by id, `when` clauses over context keys, `settings.json` and
 * `keybindings.json`, and pickers with prefixes. The launcher dispatches to tools that
 * exist: macOS, other Spoons and command line tools.
 *
 * @example
 * hs.spoons.use("CommandLayer", {
 *     hotkeys: "default",
 *     start: true,
 * })
 */

const spoon = module.exports = {
    start, stop,
}

/**
 * Starts the launcher.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
function start() {
    return spoon
}

/**
 * Stops the launcher.
 * @returns {typeof spoon} The Spoon, so calls can be chained
 */
function stop() {
    return spoon
}
