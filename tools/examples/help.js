// The plugins whose lists are shown.

"use strict"

module.exports = {
    uses: ["context", "files", "browser", "windows", "notes"],
    services: {
        home: "/Users/me", userDir: () => "/Users/me/launcher", expand: (path) => path, openDocument: () => null,
        fs: { exists: () => false, isDirectory: () => false, list: () => [], read: () => null, modified: () => 0 },
        windows: { list: () => [], focused: () => null, displays: () => [], observe() {}, unobserve() {} },
    },
}
