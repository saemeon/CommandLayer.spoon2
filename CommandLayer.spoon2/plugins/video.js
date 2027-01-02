/**
 * `Download Video` saves the video of the page in front, and `Download Audio of Video` only its sound. They are also under `cmd+k` on a tab or an address. [yt-dlp](https://github.com/yt-dlp/yt-dlp) does it in your [terminal](terminal.md), where you see its progress, and `ctrl+c` stops it. It needs ffmpeg too: `brew install yt-dlp ffmpeg`.
 *
 * ```launcher
 * # A video is picked, then the size of the GIF
 * type make gif
 * press return
 * press return
 * press down
 * ```
 *
 * - The file goes to `ytdlp.folder`, your Downloads folder by default. A sound is an M4A, or what `ytdlp.audioFormat` says.
 * - Of a playlist, it takes only the video on the page.
 * - Many sites change often. When a download stops working, run `brew upgrade yt-dlp`.
 * - Download only what you may.
 *
 * ## Change a video
 *
 * `Make GIF…` and `Make Smaller…` work on the videos selected in Finder, and with `cmd+k` on a video. They need [ffmpeg](https://ffmpeg.org): `brew install ffmpeg`. The result is a new file beside the original. No file is ever replaced.
 *
 * - `Make GIF…` makes `clip.gif`. The size is that of the longer side in pixels. Pick one, or type a number. A smaller video is not made larger. A GIF has no sound and is large for its length, so it suits clips of some seconds.
 * - `Make Smaller…` makes `clip small.mp4` and says both sizes. Most browsers, phones and televisions play it. 1080p, 720p and 480p limit the shorter side, and Same Size keeps the picture as large as it is. When the file does not get smaller, it says so and makes none.
 * - A long video takes minutes. An alert says that the work started, and another that it is done or failed. You can use the launcher meanwhile. To stop it, pick it in `Show Running Commands…`. What was made until then is deleted, and your video stays as it is.
 *
 * [Settings](video.md) change the sizes and the frame rate of a GIF.
 *
 * ## Changelog
 *
 * - 0.1.1 (2027-01-02): Show Running Commands… can stop it.
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `isVideo` of a row, `ffmpegInstalled`.
 * - `video.makeGif` with `{ video, size }` (pixels), `video.makeSmaller` with `{ video, size }` (`Same Size`, `1080p`, `720p` or `480p`).
 */

// Makes a GIF of a video and makes a video smaller with ffmpeg. The result is a new file beside the
// original. avconvert of macOS makes larger files of the same quality and reads no WebM or MKV.

"use strict"

const { pathsOf } = require("../lib/paths.js")

// Not ".ts", which is TypeScript more often than a video.
const VIDEO = /\.(mp4|m4v|mov|mkv|webm|avi|mpe?g|m2ts|mts|wmv|flv|3gp|ogv)$/i
/** @type {Record<string, number>} The most pixels that the shorter side keeps */
const SIZES = { "Same Size": Infinity, "1080p": 1080, "720p": 720, "480p": 480 }
// What x264 may lose: 18 cannot be seen, and each 6 more halve the file.
const QUALITY = 25
const LARGEST_GIF = 2000

// The bright colours of an HDR video of a phone would turn grey in a file that has none.
const COLOURS = "scale=out_color_matrix=bt709:out_primaries=bt709:out_transfer=bt709:out_range=tv"

const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const size = (bytes) => bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`
const isGifSize = (pixels) => Number.isInteger(pixels) && pixels >= 16 && pixels <= LARGEST_GIF
const pixelsOf = (text) => /^\d+$/.test(text) ? Number(text) : NaN

/**
 * Writes ffmpeg's filter that makes a picture smaller and never larger. Both sides stay even, as H.264 needs.
 * @param {"longer" | "shorter"} side The side that is limited
 * @param {number} pixels
 * @returns {string}
 */
function scaleTo(side, pixels) {
    const limited = (length) => `trunc(${Number.isFinite(pixels) ? `min(${pixels}\\,${length})` : length}/2)*2`
    const isHeight = side === "shorter" ? "gte(iw\\,ih)" : "lt(iw\\,ih)"
    return `scale=w=if(${isHeight}\\,-2\\,${limited("iw")}):h=if(${isHeight}\\,${limited("ih")}\\,-2):flags=lanczos`
}

/**
 * Says in plain words why ffmpeg made nothing.
 * @param {string} stderr
 * @returns {string}
 */
function reasonOf(stderr) {
    if (/matches no streams/.test(stderr)) return "it has no picture"
    if (/Invalid data|moov atom/.test(stderr)) return "it is damaged or no video"
    return stderr.trim().split("\n")[0].replace(/^(\[[^\]]*\]\s*)+/, "") || "ffmpeg was stopped"
}

function plugin(cl) {
    // The names that are being written, since a file is there only once it was moved.
    const writing = new Set()

    /** Moves a finished file beside the video under a name that nothing has: "a.gif", then "a 2.gif". */
    async function moveBeside(made, path, addition, extension) {
        const start = `${path.replace(VIDEO, "")}${addition}`
        let to = `${start}.${extension}`
        for (let number = 2; writing.has(to.toLowerCase()) || cl.host.fs.exists(to); number++) to = `${start} ${number}.${extension}`
        writing.add(to.toLowerCase())
        try {
            const { code, stderr } = await cl.exec("/bin/mv", ["-n", made, to])
            // mv can call it a success when a file took the name meanwhile and nothing was moved.
            if (code !== 0 || cl.host.fs.exists(made)) throw new Error(stderr.trim().split("\n")[0] || `${nameOf(to)} is there already`)
            return to
        } finally {
            writing.delete(to.toLowerCase())
        }
    }

    async function ffmpeg(args, signal) {
        const { code, stderr } = await cl.exec("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args], { signal })
        if (code !== 0) throw new Error(reasonOf(stderr))
    }
    // With "file:" a name that starts with a dash or has a colon is only a name.
    const input = (path) => ["-i", `file:${path}`]

    async function sizesOf(...paths) {
        const { stdout } = await cl.exec("/usr/bin/stat", ["-L", "-f", "%z", ...paths])
        return stdout.trim().split("\n").map(Number)
    }

    // Two passes: the best 256 colours first. In one pass ffmpeg would hold the whole video in memory.
    const makeGif = (pixels, signal) => async (path, folder) => {
        const [palette, made] = [`${folder}/palette.png`, `${folder}/made.gif`]
        // Without a format of its own here, ffmpeg makes an HDR video too dark.
        const frames = `fps=${cl.setting("gifFrameRate")},${scaleTo("longer", pixels)},${COLOURS},format=yuv444p`
        await ffmpeg([...input(path), "-map", "0:V:0", "-vf", `${frames},palettegen=stats_mode=diff`, "-frames:v", "1", "-update", "1", palette], signal)
        await ffmpeg([...input(path), "-i", palette, "-filter_complex", `[0:V:0]${frames}[small];[small][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, made], signal)
        const [bytes] = await sizesOf(made)
        return `Made ${nameOf(await moveBeside(made, path, "", "gif"))}: ${size(bytes)}`
    }

    // H.264 with 8 bits and AAC in an MP4 is what every browser, phone and television plays.
    const makeSmaller = (pixels, signal) => async (path, folder) => {
        const made = `${folder}/made.mp4`
        await ffmpeg([...input(path), "-map", "0:V:0", "-map", "0:a:0?", "-vf", `${scaleTo("shorter", pixels)},${COLOURS},format=yuv420p`, "-fpsmax", "60",
            "-c:v", "libx264", "-crf", String(QUALITY), "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", made], signal)
        const [before, after] = await sizesOf(path, made)
        if (!(after < before)) throw new Error("it does not get smaller")
        return `Made ${nameOf(await moveBeside(made, path, " small", "mp4"))}: ${size(after)}, was ${size(before)}`
    }

    // Everything is written in a temporary folder, so that nothing half made is ever beside the video.
    async function inTemporaryFolder(path, work) {
        const place = path.slice(0, path.lastIndexOf("/")) || "/"
        // Said now, and not after a long job.
        if ((await cl.exec("/bin/test", ["-w", place])).code !== 0) throw new Error(`nothing can be saved in ${nameOf(place) || place}`)
        const folder = (await cl.exec("/usr/bin/mktemp", ["-d", "-t", "commandlayer-video"])).stdout.trim()
        if (!folder) throw new Error("there is no place for a temporary file")
        try { return await work(path, folder) } finally { await cl.exec("/bin/rm", ["-r", folder]) }
    }

    const ownPaths = (items) => pathsOf(items).map((path) => cl.host.expand(path)).filter((path) => VIDEO.test(path))

    // One after the other, as ffmpeg takes the whole processor for one.
    async function onEach(video, started, work, signal) {
        const paths = ownPaths(video)
        if (!paths.length) { cl.alert("No video selected"); return }
        cl.alert(started(paths.length > 1 ? `${paths.length} videos` : nameOf(paths[0])))
        const said = []
        for (const path of paths) {
            try { said.push(await inTemporaryFolder(path, work)) } catch (error) { said.push(`${nameOf(path)}: ${error.message}`) }
            if (signal?.aborted) return
        }
        cl.alert(said.join("\n"))
    }

    function gif({ video, size: typed }, ctx, signal) {
        const pixels = typeof typed === "string" ? pixelsOf(typed) : typed
        if (!isGifSize(pixels)) { cl.alert(`"${typed}" is no size for a GIF`); return undefined }
        return onEach(video, (what) => `Making a GIF of ${what}…`, makeGif(pixels, signal), signal)
    }

    function smaller({ video, size: name }, ctx, signal) {
        if (!Object.hasOwn(SIZES, name)) { cl.alert(`There is no size "${name}"`); return undefined }
        return onEach(video, (what) => `Making ${what} smaller…`, makeSmaller(SIZES[name], signal), signal)
    }

    const video = { kind: "file", when: "isVideo", current: "finderSelection", preferCurrent: true, canPickMany: true, placeholder: "Which video" }

    return {
        name: "video", displayName: "Video", version: "0.1.1",
        description: "Makes a GIF of a video, or makes a video smaller. Select videos in Finder first, or pick one in the launcher. The result is a new file beside the original, which stays as it is.",
        categories: ["Files and Folders"],
        links: { ffmpeg: "https://ffmpeg.org" },
        requires: ["ffmpegInstalled"],
        configuration: {
            gifSizes: { type: "array", items: { type: "integer", minimum: 16, maximum: LARGEST_GIF }, default: [480, 320, 640, 800], description: "The sizes that Make GIF offers, in pixels of the longer side. You can type any other." },
            gifFrameRate: { type: "integer", minimum: 1, maximum: 50, default: 12, description: "How many pictures a second a GIF has. More is smoother and makes a larger file." },
        },
        commands: [
            {
                id: "video.makeGif", title: "Make GIF…", category: "Video", keywords: ["movie", "animation", "convert", "screen recording"], icon: { symbol: "play.rectangle" },
                args: {
                    video,
                    size: {
                        placeholder: "Pixels of the longer side", text: true, validate: (text) => isGifSize(pixelsOf(text)) ? undefined : `Type a number of pixels, from 16 to ${LARGEST_GIF}`,
                        options: () => cl.setting("gifSizes").map((pixels) => ({ label: `${pixels} pixels`, value: pixels })),
                    },
                },
                run: gif, cancellable: true,
            },
            {
                id: "video.makeSmaller", title: "Make Smaller…", category: "Video", keywords: ["movie", "compress", "reduce", "size", "convert", "mp4", "screen recording"], icon: { symbol: "arrow.down.right.and.arrow.up.left" },
                args: { video, size: { placeholder: "How large the picture may be", options: Object.keys(SIZES) } }, run: smaller, cancellable: true,
            },
        ],
        context: {
            ffmpegInstalled: { title: "ffmpeg", instant: true, get: () => cl.host.hasProgram("ffmpeg"), hint: "brew install ffmpeg" },
            isVideo: { item: true, get: (ctx, item) => [...(item?.paths ?? []), item?.path].some((path) => typeof path === "string" && VIDEO.test(path)) },
        },
    }
}

module.exports = Object.assign(plugin, { scaleTo, reasonOf })
