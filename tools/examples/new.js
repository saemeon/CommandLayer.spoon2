// The plugins that make something new, on a Mac with nothing in it.

"use strict"

module.exports = {
    uses: ["files", "browser", "notes", "windows"],
    services: {
        home: "/Users/me", userDir: () => "/Users/me/launcher", expand: (path) => path, openDocument: () => null,
        fs: { exists: () => false, isDirectory: () => false, list: () => [], read: () => null, modified: () => 0 },
        windows: { list: () => [], focused: () => null, displays: () => [], observe() {}, unobserve() {} },
    },
}
