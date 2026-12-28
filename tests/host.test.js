"use strict"

const { describe, it, after } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

// hs.fs as Hammerspoon 2 has it: isFile, isDirectory and attributes do not follow a symbolic link.
const lstat = (file) => fs.lstatSync(file, { throwIfNoEntry: false })
const fakeFs = {
    homeDirectory: () => "/Users/me",
    isFile: (file) => lstat(file)?.isFile() ?? false,
    isDirectory: (file) => lstat(file)?.isDirectory() ?? false,
    exists: (file) => fs.existsSync(file),
    read: (file) => fs.readFileSync(file, "utf8"),
    // An atomic write puts a new file in place of a link.
    write: (file, text) => { fs.writeFileSync(`${file}.new`, text); fs.renameSync(`${file}.new`, file); return true },
    list: (file) => file.endsWith("/services") ? [] : fs.readdirSync(file),
    mkdir: (file) => { fs.mkdirSync(file); return true },
    attributes: (file) => { const found = lstat(file); return found ? { modificationDate: found.mtimeMs } : null },
    pathToAbsolute: (file) => fs.existsSync(file) ? fs.realpathSync(file) : null,
}

describe("the host's files, behind symbolic links", () => {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-")))
    const dotfiles = path.join(root, "dotfiles")
    const userDir = path.join(root, "user")
    fs.mkdirSync(dotfiles)
    fs.writeFileSync(path.join(dotfiles, "settings.json"), "{}")
    fs.utimesSync(path.join(dotfiles, "settings.json"), 1000, 1000)
    fs.symlinkSync(dotfiles, userDir)
    fs.symlinkSync(path.join(dotfiles, "settings.json"), path.join(dotfiles, "linked.json"))
    globalThis.hs = /** @type {any} */ ({ fs: fakeFs })
    const host = require("../CommandLayer.spoon2/host/index.js").create({ userDir, width: 0.4, rows: 10 })
    after(() => { fs.rmSync(root, { recursive: true }); delete globalThis.hs })

    it("reads a linked file, and gives the time its target was written", () => {
        const linked = path.join(dotfiles, "linked.json")
        assert.equal(host.fs.read(linked), "{}")
        assert.equal(host.fs.modified(linked), 1000 * 1000)
        assert.equal(host.fs.read(path.join(dotfiles, "none.json")), null)
        assert.equal(host.fs.modified(path.join(dotfiles, "none.json")), 0)
    })

    it("lists a linked folder", () => {
        assert.equal(host.fs.isDirectory(userDir), true)
        assert.deepEqual(host.fs.list(userDir).sort(), ["linked.json", "settings.json"])
        assert.equal(host.fs.isDirectory(path.join(userDir, "settings.json")), false)
        assert.equal(host.fs.read(userDir), null)
    })

    it("reads the person's files through links, and writes to the target without replacing the link", () => {
        assert.equal(host.userDir(), dotfiles)
        assert.equal(host.readUserFile("linked.json"), "{}")
        assert.equal(host.readUserFile("none.json"), null)
        host.writeUserFile("linked.json", "[1]")
        assert.ok(fs.lstatSync(path.join(dotfiles, "linked.json")).isSymbolicLink())
        assert.equal(fs.readFileSync(path.join(dotfiles, "settings.json"), "utf8"), "[1]")
        host.writeUserFile("new.json", "x")
        assert.equal(host.readUserFile("new.json"), "x")
    })
})
