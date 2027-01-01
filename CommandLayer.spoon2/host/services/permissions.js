// What macOS lets Hammerspoon do. `granted` is missing where macOS does not tell.

"use strict"

const PANE = "x-apple.systempreferences:com.apple.preference.security?"

const PERMISSIONS = {
    accessibility: {
        title: "Accessibility", description: "Windows and menu items of other apps, and keys sent to an app.", pane: "Privacy_Accessibility",
        granted: () => hs.permissions.checkAccessibility() && hs.permissions.checkEventPosting(),
        request: () => hs.permissions.checkAccessibility() ? hs.permissions.requestEventPosting() : hs.permissions.requestAccessibility(),
    },
    automation: { title: "Automation", description: "The browser's tabs, Finder, Terminal, Notes, Calendar and System Events. macOS asks for each app when it is first used.", pane: "Privacy_Automation" },
    fullDiskAccess: { title: "Full Disk Access", description: "Only for the browser's bookmarks and history. macOS does not ask for it.", pane: "Privacy_AllFiles" },
    calendars: {
        title: "Calendars", description: "Only for the list of your events.", pane: "Privacy_Calendars",
        granted: () => hs.permissions.checkCalendars(), request: () => hs.permissions.requestCalendars(),
    },
    reminders: {
        title: "Reminders", description: "Only to add a reminder.", pane: "Privacy_Reminders",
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
            hs.urlevent.openURL(PANE + permission.pane)
        },
    },
})
