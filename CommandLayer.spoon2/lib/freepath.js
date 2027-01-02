// A name beside a file that no other file has.

"use strict"

// The names that are being written, since a file is there only once its program is done.
const writing = new Set()

/**
 * Gives `work` the first free path: "a small.pdf", then "a small 2.pdf". Nobody else gets it until the work is done.
 * @template T
 * @param {any} cl
 * @param {string} start The path without its ending
 * @param {string} ending Such as ".pdf", or "" for a folder
 * @param {(path: string) => Promise<T>} work
 * @returns {Promise<T>}
 */
async function withFreePath(cl, start, ending, work) {
    // The Mac takes "A.pdf" and "a.pdf" for one file.
    const isTaken = (path) => writing.has(path.toLowerCase()) || cl.host.fs.exists(path)
    let free = `${start}${ending}`
    for (let number = 2; isTaken(free); number++) free = `${start} ${number}${ending}`
    writing.add(free.toLowerCase())
    try { return await work(free) } finally { writing.delete(free.toLowerCase()) }
}

module.exports = { withFreePath }
