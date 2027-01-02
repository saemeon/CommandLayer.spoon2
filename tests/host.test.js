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
    attributes: (file) => {
        const found = lstat(file)
        if (!found) throw new Error(`hs.fs.attributes logs an error for ${file}`)
        return { modificationDate: found.mtimeMs }
    },
    pathToAbsolute: (file) => fs.existsSync(file) ? fs.realpathSync(file) : null,
}

describe("a click on Hammerspoon's Dock icon", () => {
    it("is answered, unless the person's own config does", () => {
        const { hammerspoon } = require("../CommandLayer.spoon2/host/services/hammerspoon.js")()
        const before = globalThis.hs
        const hs = globalThis.hs = /** @type {any} */ ({ onRelaunch: null })
        try {
            const mine = () => {}
            hammerspoon.onRelaunch(mine)
            assert.equal(hs.onRelaunch, mine)
            hammerspoon.onRelaunch(null)
            assert.equal(hs.onRelaunch, null)
            const theirs = hs.onRelaunch = () => {}
            hammerspoon.onRelaunch(mine)
            hammerspoon.onRelaunch(null)
            assert.equal(hs.onRelaunch, theirs)
        } finally {
            globalThis.hs = before
        }
    })
})

describe("the host's files, behind symbolic links", () => {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-")))
    const dotfiles = path.join(root, "dotfiles")
    const userDir = path.join(root, "user")
    fs.mkdirSync(dotfiles)
    fs.writeFileSync(path.join(dotfiles, "settings.json"), "{}")
    fs.utimesSync(path.join(dotfiles, "settings.json"), 1000, 1000)
    fs.symlinkSync(dotfiles, userDir)
    fs.symlinkSync(path.join(dotfiles, "settings.json"), path.join(dotfiles, "linked.json"))
    globalThis.hs = /** @type {any} */ ({ userdefaults: { get: () => null }, fs: fakeFs })
    const host = require("../CommandLayer.spoon2/host/index.js").create({ userDir })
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
        host.writeUserFile("snippets/new.code-snippets", "y")
        assert.equal(host.readUserFile("snippets/new.code-snippets"), "y")
    })
})

describe("the host's copy of the person's files", () => {
    it("changes with each JSON file, also in a folder, and not with what the launcher writes", () => {
        const userDir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-")))
        const write = (name, text) => {
            fs.mkdirSync(path.dirname(path.join(userDir, name)), { recursive: true })
            fs.writeFileSync(path.join(userDir, name), text)
        }
        globalThis.hs = /** @type {any} */ ({ userdefaults: { get: () => null }, fs: fakeFs })
        try {
            const host = require("../CommandLayer.spoon2/host/index.js").create({ userDir })
            let before = host.userFiles()
            const changed = () => { const now = host.userFiles(); const is = now !== before; before = now; return is }
            assert.equal(changed(), false)
            for (const name of ["settings.json", "keybindings.json", "sites/player.jsonc", "snippets/my.code-snippets"]) {
                write(name, "{}")
                assert.equal(changed(), true, `${name} is new`)
                write(name, "[]")
                assert.equal(changed(), true, `${name} says something new`)
                write(name, "[]")
                assert.equal(changed(), false, `${name} is saved unchanged`)
            }
            for (const name of ["state.json", "status.json", "settings.schema.json", "arrangements.json", "notes.txt", ".git/x.json"]) {
                write(name, "{}")
                assert.equal(changed(), false, name)
            }
            fs.rmSync(path.join(userDir, "sites/player.jsonc"))
            assert.equal(changed(), true, "a file is gone")
        } finally {
            fs.rmSync(userDir, { recursive: true })
            delete globalThis.hs
        }
    })
})
