// Asks zoxide for its folders. Each plugin that shows them keeps its own answer, so one works
// with the other switched off.

"use strict"

/**
 * @typedef {{ code: number, folders: string[], stderr: string }} Answer `folders` in zoxide's
 *   order; `code` is 127 when zoxide is not installed
 */

/**
 * Makes a reader that keeps zoxide's last answer.
 * @param {any} cl
 * @param {(answer: Answer, before: Answer | null) => void} changed Called when an answer differs
 *   from the one before, which is null for the first
 * @returns {{ last: () => Answer | null, read: () => Promise<Answer> }} Calls of `read` while
 *   zoxide is being asked share one answer
 */
function reader(cl, changed) {
    /** @type {Answer | null} */
    let last = null
    /** @type {Promise<Answer> | null} */
    let reading = null

    function read() {
        reading ??= (async () => {
            const { code, stdout, stderr } = await cl.exec("zoxide", ["query", "--list"])
            reading = null
            const before = last
            const answer = { code, stderr, folders: code === 0 ? stdout.split("\n").filter((line) => line.startsWith("/")) : [] }
            last = answer
            if (!before || before.code !== code || before.folders.join("\n") !== answer.folders.join("\n")) changed(answer, before)
            return answer
        })()
        return reading
    }

    return { last: () => last, read }
}

module.exports = { reader }
