// What to do when macOS does not let Hammerspoon at something: it asks once and never again, so the
// person is led to the page of System Settings where it is allowed.

"use strict"

const PAGES = { automation: "Automation", filesAndFolders: "Files & Folders", fullDiskAccess: "Full Disk Access" }
// What osascript says when macOS did not let the app control the other one.
const NOT_ALLOWED = /-174[34]/

/**
 * A row for a list that cannot be read. Return opens the page.
 * @param {string} id A permission of `cl.host.permissions`
 * @param {string} label What macOS does not allow
 * @param {string} [description] What else is to be known
 */
const refusedRow = (id, label, description = `Open ${PAGES[id]} in System Settings, and allow Hammerspoon 2 there`) =>
    ({ key: `access:${id}`, label, description, icon: { symbol: "lock" }, alwaysShow: true, command: "system.allowAccess", args: { id } })

/**
 * The same for a command that could not do its work: the launcher opens with the way to the page.
 * @param {any} cl
 * @param {string} id
 * @param {string} label
 */
async function sayRefused(cl, id, label) {
    const open = await cl.executeCommand("quickOpen.input", { placeholder: label, options: [{ label: `Open ${PAGES[id]} in System Settings`, description: "Allow Hammerspoon 2 there, and try again", icon: { symbol: "lock" }, value: true }] })
    if (open) await cl.host.permissions.request(id)
}

module.exports = { refusedRow, sayRefused, NOT_ALLOWED }
