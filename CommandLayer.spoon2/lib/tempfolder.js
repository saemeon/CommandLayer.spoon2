// A folder for the files that a command needs only while it runs. macOS makes it, private to the person.

"use strict"

/**
 * @param {any} cl
 * @param {string} name What it is for, as a part of its name
 * @returns {Promise<string>} Its path, or "" when there is no place for one
 */
const makeTempFolder = async (cl, name) => (await cl.exec("/usr/bin/mktemp", ["-d", "-t", `commandlayer-${name}`])).stdout.trim()

/** Removes it with all that is in it. */
const removeTempFolder = (cl, folder) => cl.exec("/bin/rm", ["-r", folder])

/**
 * Gives `work` such a folder, and removes it whatever comes of the work.
 * @template T
 * @param {any} cl
 * @param {string} name
 * @param {(folder: string) => Promise<T>} work
 * @returns {Promise<T>}
 */
async function inTempFolder(cl, name, work) {
    const folder = await makeTempFolder(cl, name)
    if (!folder) throw new Error("there is no place for a temporary file")
    try { return await work(folder) } finally { await removeTempFolder(cl, folder) }
}

module.exports = { inTempFolder, makeTempFolder, removeTempFolder }
