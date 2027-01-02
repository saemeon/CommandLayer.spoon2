// Waits within a command, such as between two looks at a program.

"use strict"

/**
 * @param {any} cl
 * @returns {(seconds: number) => Promise<void>}
 */
const waiting = (cl) => (seconds) => new Promise((resolve) => { cl.host.after(seconds, () => resolve(undefined)) })

module.exports = { waiting }
