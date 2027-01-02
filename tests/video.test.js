"use strict"

const { describe, it, before, after } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFile, execFileSync } = require("node:child_process")
const { setup, tick, plugin } = require("./fakehost.js")

const wait = async (times = 40) => { for (let i = 0; i < times; i++) await tick() }
const file = (...paths) => ({ kind: "file", id: paths[0], path: paths[0], label: paths[0].split("/").pop(), ...(paths.length > 1 ? { paths } : {}) })

// Files as names with a size in memory. ffmpeg makes its last argument, unless `refuse` has a word on the video.
function launcher({ files = {}, selection, refuse = {}, settings, made: bytes = 1000, hasProgram = true, onMove, readOnly = false } = {}) {
    const there = new Map(Object.entries(files))
    let folders = 0
    const others = () => ({
        name: "others", context: { finderSelection: () => selection },
        sources: { others: { mode: "list", kinds: ["file"], rows: () => Object.keys(files).map((each) => file(each)) } },
    })
    const made = setup([plugin("workbench"), others, plugin("video")], {
        settings, services: { home: "/me", expand: (each) => each.replace(/^~/, "/me"), fs: { exists: (each) => there.has(each) }, hasProgram: () => hasProgram },
    })
    made.host.answers = (command, args) => {
        if (command === "/bin/test") return { code: readOnly ? 1 : 0 }
        if (command === "/usr/bin/mktemp") return { stdout: `/tmp/t${++folders}\n` }
        if (command === "/bin/rm") { for (const each of there.keys()) if (each.startsWith(`${args[1]}/`)) there.delete(each); return null }
        if (command === "/usr/bin/stat") return { stdout: `${args.slice(3).map((each) => there.get(each)).join("\n")}\n` }
        if (command === "/bin/mv") {
            onMove?.(there, args[2])
            if (!there.has(args[2])) { there.set(args[2], there.get(args[1])); there.delete(args[1]) }
            return null
        }
        const from = args[args.indexOf("-i") + 1].replace("file:", "")
        there.set(args.at(-1), bytes)
        return refuse[from] ?? null
    }
    const run = async (id, args) => { made.kernel.executeCommand(id, args); await wait() }
    return Object.assign(made, { run, there, ffmpeg: () => made.host.execs.filter((call) => call.command === "ffmpeg").map((call) => call.args) })
}

describe("video", () => {
    it("makes a GIF of the video selected in Finder, in a size of the setting", async () => {
        const made = launcher({ files: { "/p/a.b.MOV": 5e6 }, selection: file("/p/a.b.MOV"), settings: '{ "video.gifSizes": [300, 900], "video.gifFrameRate": 8 }', made: 1234567 })
        assert.deepEqual(made.problems, [])
        await made.run("video.makeGif")
        assert.deepEqual(made.host.labels(), ["300 pixels", "900 pixels"])
        await made.host.pick("900 pixels")
        await wait()
        assert.deepEqual(made.host.alerts, ["Making a GIF of a.b.MOV…", "Made a.b.gif: 1.2 MB"])
        assert.deepEqual([...made.there.keys()], ["/p/a.b.MOV", "/p/a.b.gif"])
        assert.equal(made.ffmpeg().length, 2)
        for (const args of made.ffmpeg()) assert.match(args.join(" "), /-i file:\/p\/a\.b\.MOV .*fps=8,.*min\(900/)
    })

    it("refuses a size that is none", async () => {
        const made = launcher({ files: { "/p/a.mov": 1 } })
        await made.run("video.makeGif", { video: "/p/a.mov", size: "12.5" })
        await made.run("video.makeSmaller", { video: "/p/a.mov", size: "toString" })
        assert.deepEqual([made.host.alerts, made.ffmpeg()], [['"12.5" is no size for a GIF', 'There is no size "toString"'], []])
    })

    it("makes videos smaller one after the other, and says what failed", async () => {
        const made = launcher({
            files: { "/p/a.mov": 5e6, "/p/b.mp4": 9e6, "/p/c.webm": 900, "/p/a small.mp4": 1 },
            refuse: { "/p/b.mp4": { code: 183, stderr: "[in#0 @ 0x7] moov atom not found\n" } },
        })
        await made.run("video.makeSmaller", { video: file("/p/a.mov", "/p/b.mp4", "/p/c.webm", "/p/d.txt"), size: "720p" })
        assert.deepEqual(made.host.alerts, ["Making 3 videos smaller…", "Made a small 2.mp4: 1 KB, was 5.0 MB\nb.mp4: it is damaged or no video\nc.webm: it does not get smaller"])
        assert.deepEqual([...made.there.keys()], ["/p/a.mov", "/p/b.mp4", "/p/c.webm", "/p/a small.mp4", "/p/a small 2.mp4"])
    })

    it("is stopped from the list of what runs, and leaves nothing behind", async () => {
        const made = launcher({ files: { "/p/a.mov": 5e6, "/p/b.mov": 5e6 } })
        const { answers } = made.host
        let signal
        made.host.exec = (command, args, options) => command !== "ffmpeg" ? Promise.resolve({ code: 0, stdout: "", stderr: "", ...answers(command, args) })
            : new Promise((resolve) => { signal = options.signal; signal.addEventListener("abort", () => resolve({ code: 15, stdout: "", stderr: "Exiting normally" })) })
        const running = async () => { made.kernel.executeCommand("workbench.showRunning"); await wait(); return made.host.view.rows.map(({ label, description, enabled }) => [label, description, enabled]) }
        await made.run("video.makeSmaller", { video: file("/p/a.mov", "/p/b.mov"), size: "720p" })
        made.host.time += 125000
        assert.deepEqual(await running(), [["Make Smaller", "For 2 min", true]])
        await made.host.pick("Make Smaller")
        await wait()
        assert.deepEqual([signal.aborted, made.host.alerts], [true, ["Making 2 videos smaller…", "Stopped: Make Smaller"]])
        assert.deepEqual([...made.there.keys()], ["/p/a.mov", "/p/b.mov"])
        assert.deepEqual((await running()).map(([label]) => label), ["Nothing is running"])
    })

    it("gives two runs at the same time a name each", async () => {
        const made = launcher({ files: { "/p/a.mov": 5e6 } })
        await Promise.all([320, 480].map((size) => made.kernel.executeCommand("video.makeGif", { video: "/p/a.mov", size })))
        assert.deepEqual([...made.there.keys()], ["/p/a.mov", "/p/a.gif", "/p/a 2.gif"])
    })

    it("replaces no file that came while it worked", async () => {
        const made = launcher({ files: { "/p/a.mov": 5e6 }, onMove: (there, to) => there.set(to, 7) })
        await made.run("video.makeGif", { video: "/p/a.mov", size: 320 })
        assert.deepEqual([...made.there], [["/p/a.mov", 5e6], ["/p/a.gif", 7]])
        assert.equal(made.host.alerts.at(-1), "a.mov: a.gif is there already")
    })

    it("says at once when the folder takes no file", async () => {
        const made = launcher({ files: { "/disk/a.mov": 5e6 }, readOnly: true })
        await made.run("video.makeGif", { video: "/disk/a.mov", size: 320 })
        assert.deepEqual([made.ffmpeg(), made.host.alerts.at(-1)], [[], "a.mov: nothing can be saved in disk"])
    })

    it("is offered on a video and not on another file", async () => {
        const made = launcher({ files: { "/p/a.mkv": 5e6, "/p/b.ts": 1 }, selection: file("/p/b.ts") })
        await made.run("video.makeSmaller")
        assert.deepEqual(made.host.labels(), ["a.mkv"])
        await made.host.pick("a.mkv", ["cmd"])
        await wait()
        assert.deepEqual(made.host.labels(), ["Same Size", "1080p", "720p", "480p"])
    })

    it("says how to get ffmpeg", async () => {
        const made = launcher({ files: { "/p/a.mov": 5e6 }, hasProgram: false })
        await made.run("video.makeGif", { video: "/p/a.mov", size: 320 })
        assert.deepEqual(made.host.alerts, ["This needs ffmpeg: brew install ffmpeg"])
    })

    const PROGRAMS = ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"]
    const bin = PROGRAMS.find((each) => fs.existsSync(`${each}/ffmpeg`) && fs.existsSync(`${each}/ffprobe`))
    describe("with the real ffmpeg", { skip: bin && process.platform === "darwin" ? false : "ffmpeg is not installed" }, () => {
        let root
        const real = () => {
            const env = { ...process.env, PATH: `${bin}:/usr/bin:/bin`, TMPDIR: `${root}/tmp/` }
            const made = setup([plugin("workbench"), plugin("video")], { services: {
                expand: (each) => each, fs: { exists: fs.existsSync },
                exec: (command, args) => new Promise((resolve) => { execFile(command, args, { env, cwd: root }, (error, stdout, stderr) => resolve({ code: error ? 1 : 0, stdout, stderr })) }),
            } })
            return made
        }
        const clip = (name, source, ...options) => {
            execFileSync(`${bin}/ffmpeg`, ["-v", "error", "-y", "-f", "lavfi", "-i", source, ...options, `file:${path.join(root, name)}`])
            return path.join(root, name)
        }
        const about = (name) => execFileSync(`${bin}/ffprobe`, ["-v", "error", "-show_entries", "stream=codec_name,width,height,pix_fmt", "-of", "csv=p=0", `file:${path.join(root, name)}`], { encoding: "utf8" }).trim().split("\n").join(" ")
        before(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), "commandlayer-video-")); fs.mkdirSync(`${root}/tmp`) })
        after(() => { fs.rmSync(root, { recursive: true }) })

        it("makes a GIF and a smaller MP4, with any name, and leaves the video as it is", async () => {
            const name = `-it's "a": 100%d [x]`
            const video = clip(`${name}.mov`, "testsrc2=s=640x360:r=30:d=1", "-f", "lavfi", "-i", "sine=d=1", "-c:v", "libx264", "-crf", "1", "-pix_fmt", "yuv420p", "-c:a", "aac")
            const original = fs.readFileSync(video)
            const { kernel, host } = real()
            await kernel.executeCommand("video.makeGif", { video, size: 200 })
            await kernel.executeCommand("video.makeSmaller", { video, size: "480p" })
            assert.match(about(`${name}.gif`), /^gif,200,112,/)
            assert.equal(about(`${name} small.mp4`), "h264,640,360,yuv420p aac")
            assert.match(host.alerts[1], /^Made .*\.gif: \d+ KB$/)
            assert.match(host.alerts[3], /^Made .* small\.mp4: \d+ KB, was /)
            assert.deepEqual(fs.readFileSync(video), original)
            assert.deepEqual(fs.readdirSync(`${root}/tmp`), [])
        })

        it("limits the shorter side, also of an upright video without sound and with odd sides", async () => {
            const video = clip("up.mkv", "testsrc2=s=601x1001:r=10:d=1", "-c:v", "ffv1")
            const { kernel } = real()
            await kernel.executeCommand("video.makeSmaller", { video, size: "480p" })
            await kernel.executeCommand("video.makeSmaller", { video, size: "Same Size" })
            await kernel.executeCommand("video.makeGif", { video, size: 2000 })
            assert.equal(about("up small.mp4"), "h264,480,800,yuv420p")
            assert.equal(about("up small 2.mp4"), "h264,600,1000,yuv420p")
            assert.match(about("up.gif"), /^gif,60[0-2],1000,/)
        })

        it("gives an HDR video the colours of one without", async () => {
            const hdr = clip("hdr.mkv", "color=0x0fdf05:s=320x180:r=10:d=1", "-vf", "scale=out_color_matrix=bt2020nc:out_primaries=bt2020:out_transfer=arib-std-b67,format=yuv420p10le",
                "-c:v", "ffv1", "-color_primaries", "bt2020", "-color_trc", "arib-std-b67", "-colorspace", "bt2020nc")
            const { kernel } = real()
            await kernel.executeCommand("video.makeSmaller", { video: hdr, size: "Same Size" })
            await kernel.executeCommand("video.makeGif", { video: hdr, size: 100 })
            for (const name of ["hdr small.mp4", "hdr.gif"]) {
                const [red, green, blue] = execFileSync(`${bin}/ffmpeg`, ["-v", "error", "-i", path.join(root, name), "-vf", "scale=1:1,format=rgb24", "-frames:v", "1", "-f", "rawvideo", "-"])
                assert.ok(Math.abs(red - 15) < 12 && Math.abs(green - 223) < 12 && Math.abs(blue - 5) < 12, `${name}: ${red} ${green} ${blue}`)
            }
        })

        it("leaves nothing behind when a file is no video", async () => {
            fs.writeFileSync(`${root}/bad.mp4`, "nonsense")
            const sound = clip("sound.mp4", "sine=d=1", "-c:a", "aac")
            const before = fs.readdirSync(root)
            const { kernel, host } = real()
            await kernel.executeCommand("video.makeGif", { video: file(`${root}/bad.mp4`, sound, `${root}/gone.mp4`), size: 200 })
            assert.equal(host.alerts.at(-1), "bad.mp4: it is damaged or no video\nsound.mp4: it has no picture\ngone.mp4: Error opening input: No such file or directory")
            assert.deepEqual([fs.readdirSync(root), fs.readdirSync(`${root}/tmp`)], [before, []])
        })
    })
})
