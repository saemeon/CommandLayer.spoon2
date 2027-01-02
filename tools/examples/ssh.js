// Three hosts of an ssh config.

"use strict"

const CONFIG = ["Host web-server", "  HostName web.example.com", "  User ada", "Host backup", "  HostName backup.example.com", "Host raspberry", "  HostName raspberry.local", "  User pi"].join("\n")

module.exports = { uses: ["terminal"], services: { fs: { modified: () => 1, exists: () => true, list: () => [], read: (path) => path.endsWith("/config") ? CONFIG : null } } }
