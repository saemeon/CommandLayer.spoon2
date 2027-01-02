// The commands that run now, for what shows them and can stop them.

"use strict"

/**
 * @param {object} using
 * @param {() => number} using.now
 * @param {(text: string) => void} using.alert
 * @param {(count: number) => void} using.changed Hears how many run, each time one begins or ends
 */
function create({ now, alert, changed }) {
    /** @type {Set<{ id: string, title: string, since: number, cancel?: () => void }>} */
    const running = new Set()

    /**
     * Keeps a command until its promise has ended.
     * @param {{ id: string, title: string, cancellable?: boolean }} command
     * @param {AbortController} stopper Ends the command, if it is `cancellable`
     * @param {Promise<any>} result
     */
    function track({ id, title, cancellable }, stopper, result) {
        const cancel = () => { stopper.abort(); alert(`Stopped: ${title.replace(/…$/, "")}`) }
        const entry = { id, title, since: now(), ...(cancellable ? { cancel } : {}) }
        const ended = () => { running.delete(entry); changed(running.size) }
        running.add(entry)
        changed(running.size)
        result.then(ended, ended)
    }

    /** The commands that run now, the newest last. */
    const list = () => [...running]

    return { track, list }
}

module.exports = { create }
