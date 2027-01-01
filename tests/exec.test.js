"use strict"

const { describe, it, before, after } = require("node:test")
const assert = require("node:assert/strict")
const { spawn } = require("node:child_process")
const { isUtf8 } = require("node:buffer")
const { exec } = require("../CommandLayer.spoon2/host/index.js")
const { textOf } = require("../CommandLayer.spoon2/host/output.js")

const PIECE = 16384
// As hs.hashing.base64Decode: null for what is not UTF-8.
const decode = (text) => { const bytes = Buffer.from(text, "base64"); return isUtf8(bytes) ? bytes.toString() : null }

// As hs.task: output comes in pieces, and a piece that is not UTF-8 by itself is lost.
function create(path, args, ended, environment, onOutput) {
    const chunks = []
    let child
    return {
        isRunning: true, workingDirectory: undefined,
        start() {
            child = spawn(path, args, { env: environment, cwd: this.workingDirectory, detached: true })
            child.stdout.on("data", (data) => chunks.push(data))
            child.stderr.on("data", (data) => onOutput("stderr", String(data)))
            child.on("close", (code) => {
                const all = Buffer.concat(chunks)
                for (let at = 0; at < all.length; at += PIECE) { const piece = all.subarray(at, at + PIECE); if (isUtf8(piece)) onOutput("stdout", piece.toString()) }
                this.isRunning = false
                ended(code ?? 15, "exit")
            })
        },
        sendInput(text) { child.stdin.write(text) }, closeInput() { child.stdin.end() },
        terminateProcessGroup() { process.kill(-child.pid) },
    }
}

describe("the output of a program", { skip: process.platform !== "darwin" }, () => {
    before(() => { globalThis.hs = /** @type {any} */ ({ appinfo: { environment: { PATH: "/usr/bin:/bin" } }, task: { create }, hashing: { base64Decode(text) { assert.equal(typeof this?.base64Decode, "function", "called without its module"); return decode(text) } } }) })
    after(() => { delete /** @type {any} */ (globalThis).hs })

    it("arrives whole when a piece of it is cut inside a character", async () => {
        const text = `a${"ü😂\n".repeat(20000)}`
        const { code, stdout } = await exec("/bin/cat", [], { input: text })
        assert.equal(code, 0)
        assert.equal(stdout.length, text.length)
        assert.ok(stdout === text)
    })

    it("comes with the program's own exit code and errors, from its folder and environment", async () => {
        assert.deepEqual(await exec("/bin/sh", ["-c", "echo 'a  b' \"$1\"; echo wrong >&2; exit 4", "sh", "it's $HOME"]), { code: 4, stdout: "a  b it's $HOME\n", stderr: "wrong\n" })
        assert.equal((await exec("sh", ["-c", "pwd; echo $TEA"], { cwd: "/usr", env: { TEA: "green" } })).stdout, "/usr\ngreen\n")
        assert.equal((await exec("no-such-program")).code, 127)
        assert.deepEqual(await exec("/usr/bin/true"), { code: 0, stdout: "", stderr: "" })
    })

    it("ends when it is stopped", async () => {
        const stop = new AbortController()
        const started = Date.now()
        setTimeout(() => stop.abort(), 200)
        assert.notEqual((await exec("/bin/sleep", ["5"], { signal: stop.signal })).code, 0)
        assert.ok(Date.now() - started < 3000)
    })

    it("loses only the bytes that are no UTF-8", () => {
        const broken = Buffer.concat([Buffer.from("M"), Buffer.from([0xfc]), Buffer.from("nchen ü€😂"), Buffer.from([0xed, 0xa0, 0x80])])
        assert.equal(textOf(broken.toString("base64"), decode), new TextDecoder().decode(broken))
    })
})
