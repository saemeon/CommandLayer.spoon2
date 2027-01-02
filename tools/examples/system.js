// What can be ejected: a stick, a disk image and a network share.

"use strict"

const DISKS = [["USB Stick", true, 32e9], ["Backup", true, 500e9], ["Installer", true, 420e6], ["Photos", false, 0]]

module.exports = { services: { isDark: () => false, ejectable: () => DISKS.map(([name, isLocal, size]) => ({ path: `/Volumes/${name}`, name, isLocal, size })) } }
