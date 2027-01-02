// What macOS lets Hammerspoon do. `granted` is missing where macOS does not tell.

"use strict"

const PANE = "x-apple.systempreferences:com.apple.preference.security?"

/**
 * What System Settings calls the permission to control other apps.
 * @param {Record<string, number>} version macOS's, as `major` and `minor`
 * @returns {string}
 */
function controlTitle({ major, minor }) {
    // From 27.3 on, "Accessibility" is a setting of its own, for assistive technology only.
    if (major > 27 || (major === 27 && minor >= 3)) return "System & App Protection Override"
    return major === 27 ? "Device Control and Data Access" : "Accessibility"
}

const PERMISSIONS = {
    accessibility: {
        get title() { return controlTitle(hs.appinfo.osVersionParts) }, description: "Windows and menu items of other apps, and keys sent to an app.",
        // The address from before 27.3. Apple does not say whether 27.3 has another one.
        pane: "Privacy_Accessibility",
        granted: () => hs.permissions.checkAccessibility() && hs.permissions.checkEventPosting(),
        request: () => hs.permissions.checkAccessibility() ? hs.permissions.requestEventPosting() : hs.permissions.requestAccessibility(),
    },
    automation: { title: "Automation", description: "The browser's tabs, Finder, Terminal, Notes, Calendar and System Events. macOS asks for each app when it is first used.", pane: "Privacy_Automation" },
    filesAndFolders: {
        title: "Files & Folders", description: "Downloads, Documents, Desktop and other disks. macOS asks for each when it is first used.",
        url: "x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_FilesAndFolders",
    },
    fullDiskAccess: { title: "Full Disk Access", description: "Only for the browser's bookmarks and history. macOS does not ask for it.", pane: "Privacy_AllFiles" },
    calendars: {
        title: "Calendars", description: "Only for the list of your events.", pane: "Privacy_Calendars",
        granted: () => hs.permissions.checkCalendars(), request: () => hs.permissions.requestCalendars(),
    },
    reminders: {
        title: "Reminders", description: "Only to list, add and complete reminders.", pane: "Privacy_Reminders",
        granted: () => hs.permissions.checkReminders(), request: () => hs.permissions.requestReminders(),
    },
}

module.exports = () => ({
    permissions: {
        list: () => Object.entries(PERMISSIONS).map(([id, { title, description, granted }]) => ({ id, title, description, ...(granted ? { granted: granted() } : {}) })),
        granted: (id) => PERMISSIONS[id]?.granted?.(),
        /**
         * Has macOS ask for it, and shows where it is switched on when that gave nothing.
         * @returns {Promise<void>}
         */
        async request(id) {
            const permission = Object.hasOwn(PERMISSIONS, id) ? PERMISSIONS[id] : undefined
            if (!permission) return
            // Only some of them say what the person answered.
            if (await permission.request?.() === true) return
            hs.urlevent.openURL(permission.url ?? PANE + permission.pane)
        },
    },
})
