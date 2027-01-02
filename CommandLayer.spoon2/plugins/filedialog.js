/**
 * Experimental, and off by default: switch on the plugin Open and Save Dialogs, or set `"filedialog.enabled": true`.
 *
 * With such a dialog in front, open the launcher, find a folder, press `cmd+k` and pick `Go to Folder in Dialog…`. The launcher opens macOS's own field for a folder (`cmd+shift+g`), types the path and presses return. It presses return only when that field holds your folder. Otherwise it stops and says so, and nothing is opened or saved. An app with a dialog of its own, not that of macOS, does not work.
 *
 * ## Changelog
 *
 * - 0.1.2 (2027-01-02): No change for you: shared code.
 * - 0.1.1 (2027-01-02): Also takes rows of other plugins that count as a folder.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `hasFileDialog`.
 * - `filedialog.goTo` with `{ folder }` (an item or a path). It is not yet checked on a real dialog.
 */

// Takes an Open or Save dialog to a folder, through macOS's own "Go to the folder" field (cmd+shift+g).
// Not yet proved on screen, so it is off as shipped. Each step is checked before the next, and
// return is pressed only when the field holds the folder: in the dialog it would open or save.

"use strict"

const { withoutSlash } = require("../lib/paths.js")
const { waiting } = require("../lib/wait.js")

const STEP_SECONDS = 0.1
const TRIES = 20

module.exports = (cl) => {
    const wait = waiting(cl)

    /** Looks again until `isSo` or two seconds are over. The first look is after a wait: the launcher closes first. */
    async function until(isSo) {
        for (let tries = 0; tries < TRIES; tries++) {
            await wait(STEP_SECONDS)
            if (isSo()) return true
        }
        return false
    }

    async function goTo({ folder }) {
        const dialog = cl.host.fileDialog
        const path = withoutSlash(cl.host.expand(folder?.path ?? folder))
        if (!await until(() => !cl.host.heldModifiers().length && dialog.isOpen())) { cl.alert("No Open or Save dialog is in front"); return }
        cl.host.keyStroke(["cmd", "shift"], "g")
        if (!await until(() => dialog.pathField() !== null)) { cl.alert("The dialog did not show its field for a folder"); return }
        await dialog.type(path)
        // macOS can complete what is typed to a longer name, and return would take that one.
        if (!await until(() => withoutSlash(dialog.pathField() ?? "") === path)) { cl.alert("The folder is not in the field as it should be. Check it and press return"); return }
        cl.host.keyStroke([], "return")
    }

    return {
        name: "filedialog", displayName: "Open and Save Dialogs", version: "0.1.2",
        description: "Experimental. With an Open or Save dialog in front, pick a folder in the launcher, and the dialog goes there. Needs the permission to control other apps.",
        categories: ["Files and Folders"],
        permissions: { "Control of Other Apps": "to lead the dialog to a folder" },
        configurationDefaults: { "filedialog.enabled": false },
        commands: [{
            id: "filedialog.goTo", title: "Go to Folder in Dialog…", category: "File", keywords: ["open", "save", "panel", "choose"], icon: { symbol: "folder" },
            when: "hasFileDialog",
            args: { folder: { kind: "folder", placeholder: "Which folder" } }, run: goTo,
        }],
        context: { hasFileDialog: () => cl.host.fileDialog.isOpen() },
    }
}
