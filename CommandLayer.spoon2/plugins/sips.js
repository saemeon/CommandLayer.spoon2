/**
 * "Resize Image…", "Convert Image…" and "Rotate Image…" change the pictures selected in Finder. They are also under `cmd+k` on a picture. The result is a new file beside the original, such as `photo 1280px.jpg`. No file is ever replaced.
 *
 * ```launcher
 * # A picture is picked, then its new size
 * type resize image
 * press return
 * press return
 * press down
 * ```
 *
 * - The size is that of the longer side in pixels. Pick one, or type a number. A smaller picture is made larger.
 * - A picture becomes PNG, JPEG, HEIC or TIFF. macOS can read WebP but not write it, so convert such a picture before you resize or rotate it.
 * - One key can make a picture smaller and send the new one: see [Keys](../configuration.md#keys).
 *
 * ## For keys and plugins of your own
 *
 * - Context keys: `isPicture` of a row.
 * - `sips.resize` with `{ picture, size }`, `sips.convert` with `{ picture, format }`, `sips.rotate` with `{ picture, degrees }`.
 */

// Resizes, converts and rotates pictures with sips, which macOS brings. The result is a new file
// beside the original.

"use strict"

const { pathsOf } = require("../lib/paths.js")

const PICTURE = /\.(png|jpe?g|heic|heif|webp|avif|tiff?|gif|bmp|jp2|psd)$/i
/** @type {Record<string, { format: string, extension: string, same: RegExp }>} */
const FORMATS = {
    PNG: { format: "png", extension: "png", same: /\.png$/i },
    JPEG: { format: "jpeg", extension: "jpg", same: /\.jpe?g$/i },
    HEIC: { format: "heic", extension: "heic", same: /\.(heic|heif)$/i },
    TIFF: { format: "tiff", extension: "tiff", same: /\.tiff?$/i },
}
const TURNS = { "To the Right": 90, "To the Left": 270, "Upside Down": 180 }
const LARGEST = 20000

const nameOf = (path) => path.slice(path.lastIndexOf("/") + 1)
const isSize = (size) => Number.isInteger(size) && size >= 1 && size <= LARGEST
// What a command returns that made nothing, or not all of it: a sequence stops there.
const FAILED = { code: 1 }
const sizeOf = (text) => /^\d+$/.test(text) ? Number(text) : NaN

function plugin(cl) {
    // The names that are being written, since a file is there only once sips is done.
    const writing = new Set()

    /** A path beside the picture that no file has: "a 800px.jpg", then "a 800px 2.jpg". */
    function freePath(path, addition, extension = path.slice(path.lastIndexOf(".") + 1)) {
        const start = `${path.slice(0, path.lastIndexOf("."))}${addition}`
        const isTaken = (each) => writing.has(each.toLowerCase()) || cl.host.fs.exists(each)
        let free = `${start}.${extension}`
        for (let number = 2; isTaken(free); number++) free = `${start} ${number}.${extension}`
        return free
    }

    const ownPaths = (items) => pathsOf(items).map((path) => cl.host.expand(path)).filter((path) => PICTURE.test(path))

    // One after the other, so that two pictures do not get the same name.
    async function write(paths, options, addition, extension) {
        if (!paths.length) { cl.alert("No picture selected"); return FAILED }
        const made = []
        const failed = []
        for (const path of paths) {
            const to = freePath(path, addition, extension)
            writing.add(to.toLowerCase())
            const { code, stderr } = await cl.exec("/usr/bin/sips", [...options, path, "--out", to])
            writing.delete(to.toLowerCase())
            // sips skips a file that it cannot find, and calls that a success.
            if (code === 0 && cl.host.fs.exists(to)) made.push(to)
            else failed.push(`${nameOf(path)}: ${/^Error: (.+)$/m.exec(stderr)?.[1] ?? "sips could not read it"}`)
        }
        const said = made.length > 1 ? `Made ${made.length} pictures` : made.map((path) => `Made ${nameOf(path)}`).join("")
        cl.alert([said, ...failed].filter(Boolean).join("\n"))
        if (failed.length) return FAILED
        return { kind: "file", id: made[0], path: made[0], label: nameOf(made[0]), ...(made.length > 1 ? { paths: made } : {}) }
    }

    function resize({ picture, size }) {
        const pixels = typeof size === "string" ? sizeOf(size) : size
        if (!isSize(pixels)) { cl.alert(`"${size}" is no size in pixels`); return FAILED }
        return write(ownPaths(picture), ["--resampleHeightWidthMax", String(pixels)], ` ${pixels}px`)
    }

    function convert({ picture, format }) {
        const to = Object.hasOwn(FORMATS, format) ? FORMATS[format] : undefined
        if (!to) { cl.alert(`There is no format "${format}"`); return FAILED }
        const paths = ownPaths(picture)
        const others = paths.filter((path) => !to.same.test(path))
        if (paths.length && !others.length) { cl.alert(`${paths.length > 1 ? "The pictures are" : `${nameOf(paths[0])} is`} ${format} already`); return FAILED }
        return write(others, ["--setProperty", "format", to.format], "", to.extension)
    }

    function rotate({ picture, degrees }) {
        if (!Object.values(TURNS).includes(degrees)) { cl.alert("A picture is rotated by 90, 180 or 270 degrees"); return FAILED }
        return write(ownPaths(picture), ["--rotate", String(degrees)], " rotated")
    }

    const picture = { kind: "file", when: "isPicture", current: "finderSelection", preferCurrent: true, canPickMany: true, placeholder: "Which picture" }

    return {
        name: "sips", displayName: "Images", version: "0.1.0",
        description: "Resizes, converts and rotates images with macOS's sips. Select them in Finder first, or pick one in the launcher. The result is a new file beside the original, which stays as it is.",
        categories: ["Files and Folders"],
        links: { sips: "https://ss64.com/mac/sips.html" },
        configuration: {
            sizes: { type: "array", items: { type: "integer", minimum: 1, maximum: LARGEST }, default: [640, 1280, 1920, 2560], description: "The sizes that Resize Image offers, in pixels of the longer side. You can type any other." },
        },
        commands: [
            {
                id: "sips.resize", title: "Resize Image…", description: "Makes a new file with the longer side you choose.", category: "Images", keywords: ["picture", "photo", "scale", "smaller"], icon: { symbol: "arrow.down.right.and.arrow.up.left" },
                args: {
                    picture,
                    size: {
                        placeholder: "Pixels of the longer side", text: true, validate: (text) => isSize(sizeOf(text)) ? undefined : `Type a number of pixels, up to ${LARGEST}`,
                        options: () => cl.setting("sizes").map((size) => ({ label: `${size} pixels`, value: size })),
                    },
                },
                run: resize,
            },
            {
                id: "sips.convert", title: "Convert Image…", category: "Images", keywords: ["picture", "photo", "format", "png", "jpg", "jpeg", "heic", "tiff"], icon: { symbol: "photo" },
                args: { picture, format: { placeholder: "Into which format", options: Object.keys(FORMATS) } }, run: convert,
            },
            {
                id: "sips.rotate", title: "Rotate Image…", category: "Images", keywords: ["picture", "photo", "turn"], icon: { symbol: "arrow.clockwise" },
                args: { picture, degrees: { placeholder: "Which way", options: Object.entries(TURNS).map(([label, value]) => ({ label, value })) } }, run: rotate,
            },
        ],
        context: {
            isPicture: { item: true, get: (ctx, item) => [...(item?.paths ?? []), item?.path].some((path) => typeof path === "string" && PICTURE.test(path)) },
        },
    }
}

module.exports = plugin
