"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const { execFile } = require("node:child_process")
const { isUtf8 } = require("node:buffer")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const wait = async () => { for (let i = 0; i < 8; i++) await tick() }

describe("the emoji", () => {
    const NAMES = { "🏁": "chequered flag", "😂": "face with tears of joy", "🇹🇼@CH-SKU": "flag", "😀": "grinning face", "🍎": "red apple" }
    // The number is the place in the file, counted from 1. A word of many emoji weighs less.
    const WORDS = { 1: { happy: { w: 5 }, in: { w: 9 } }, 3: { joy: { w: 2 }, lol: { w: 8 } } }
    // macOS's file has other bytes before the first emoji, and more than the named ones after it.
    const LINES = "x\n😂y\n😀\n😬\n😂\n🍎\n"

    function start(fail = () => false) {
        const ran = []
        const asked = []
        const exec = async (command, args) => {
            const path = args.at(-1)
            asked.push(path.split("/").at(-1))
            if (fail(path)) return { code: 1, stdout: "", stderr: "no such file" }
            return { code: 0, stderr: "", stdout: path.endsWith("emojimeta.dat") ? LINES : JSON.stringify(path.endsWith("AppleName.strings") ? NAMES : WORDS) }
        }
        const system = () => ({ name: "system", commands: ["paste", "copy"].map((id) => ({ id: `system.${id}`, run: ({ text }) => { ran.push([id, text]) } })) })
        const made = setup([plugin("emoji"), plugin("workbench"), system], { services: { exec } })
        assert.deepEqual(made.problems, [])
        const open = async (text = "") => { made.kernel.enter({ query: "emoji " }); await wait(); if (text) { await made.host.type(`emoji ${text}`); await wait() } return made.host.view.rows.map(({ label }) => label) }
        return { ...made, ran, asked, open }
    }

    it("are in the order of Unicode, with their names, and without macOS's own entries", async () => {
        const { open, host, asked } = start()
        assert.deepEqual(await open(), ["grinning face", "face with tears of joy", "red apple", "chequered flag"])
        assert.deepEqual(host.view.rows[1].icon, { font: "AppleColorEmoji", glyph: "😂" })
        await open()
        assert.equal(asked.length, 3, "macOS is read once")
    })

    it("are found by the words of macOS, by the emoji itself, and not by words of two letters", async () => {
        assert.deepEqual(await start().open("lol"), ["face with tears of joy"])
        assert.deepEqual(await start().open("happy"), ["grinning face"])
        assert.deepEqual(await start().open("🍎"), ["red apple"])
        const { rowsOf } = plugin("emoji")
        assert.deepEqual(rowsOf(NAMES, WORDS, ["😀", "😬", "😂"]).slice(0, 2).map(({ keywords }) => keywords), [["😀", "happy"], ["😂", "lol", "joy"]])
    })

    it("are pasted by a pick, and copied", async () => {
        const { open, host, kernel, ran } = start()
        await open("lol")
        host.presenter.onPick(0, [])
        await wait()
        await kernel.executeCommand("emoji.copy", { emoji: "🍎" })
        assert.deepEqual(ran, [["paste", "😂"], ["copy", "🍎"]])
    })

    it("have their names without the words, and say so when there are no names", async () => {
        const noWords = start((path) => path.endsWith("emojimeta.dat"))
        assert.equal((await noWords.open()).length, 4)
        assert.match(noWords.host.logs.join(), /no search words: no such file/)
        const none = start((path) => path.endsWith("AppleName.strings"))
        assert.deepEqual(await none.open(), ["The emoji of macOS could not be read"])
        assert.equal(none.host.view.rows[0].enabled, false)
    })

    // The files are macOS's own and not documented, so an update can change them.
    it("come from the files of this Mac", async (test) => {
        if (!fs.existsSync("/System/Library/PrivateFrameworks/CoreEmoji.framework")) { test.skip("no CoreEmoji on this system"); return }
        // As Hammerspoon does it: output comes in pieces, and a piece that is cut inside a character is lost.
        const delivered = (/** @type {Buffer} */ bytes) => Array.from({ length: Math.ceil(bytes.length / 16384) }, (_, index) => bytes.subarray(index * 16384, (index + 1) * 16384))
            .filter((piece) => isUtf8(piece)).join("")
        const exec = (command, args) => new Promise((resolve) => execFile(command, args, { maxBuffer: 1e8, encoding: "buffer" }, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, stdout: delivered(stdout), stderr: String(stderr) })))
        const rows = await plugin("emoji")({ exec, log: assert.fail }).sources["emoji.list"].rows()
        assert.ok(rows.length > 1800, `${rows.length} emoji`)
        assert.equal(rows[0].id, "😀")
        const wordsOf = (emoji) => rows.find(({ id }) => id === emoji).keywords
        assert.deepEqual([["😂", "lol"], ["🎉", "congrats"], ["🇨🇭", "switzerland"], ["🐝", "honey"]].filter(([emoji, word]) => !wordsOf(emoji).includes(word)), [])
    })
})

describe("the list of the emoji", () => {
    it("opens by its name from the first list, before macOS's own window", async () => {
        const made = setup([require("../CommandLayer.spoon2/plugins/emoji.js"), require("../CommandLayer.spoon2/plugins/system.js"), plugin("workbench"), plugin("help")])
        made.kernel.enter()
        await made.host.type("emoji")
        await wait()
        assert.deepEqual(made.host.view.rows.slice(0, 2).map(({ label }) => label.replace(/^.*: /, "")), ["Emoji", "Emoji & Symbols"])
    })
})
