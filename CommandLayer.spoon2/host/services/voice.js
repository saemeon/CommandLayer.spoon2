// Listens with a small program of our own, `lib/listen.swift`, which this Mac builds once. A display at
// the lower edge shows what it hears; it takes no clicks and no focus.

"use strict"

const SOURCE = `${__dirname}/../../lib/listen.swift`
// Built beside its final name, so a build that was cut off is never run.
const BUILD = 'mkdir -p "$(dirname "$2")" && /usr/bin/swiftc -parse-as-library -O -swift-version 5 -suppress-warnings "$1" -o "$2.new" && mv "$2.new" "$2"'
const SIZE = { w: 560, h: 64 }
const FROM_EDGE = 120

/** @returns {{ write: (text: string) => void, remove: () => void } | null} */
function display() {
    const screen = hs.screen.main()?.frame
    if (!screen) return null
    const canvas = hs.canvas.create({ x: screen.x + (screen.w - SIZE.w) / 2, y: screen.y + screen.h - SIZE.h - FROM_EDGE, ...SIZE }).level("modalPanel").clickActivating(false).ignoreMouseEvents(true)
    const write = (text) => canvas.replaceElements(/** @type {HSCanvasElement[]} */ ([
        { type: "rectangle", action: "fill", roundedRectRadii: 16, frame: { x: 0, y: 0, ...SIZE }, fillColor: { hex: "#1c1c1e", alpha: 0.92 } },
        { type: "oval", action: "fill", frame: { x: 22, y: 26, w: 12, h: 12 }, fillColor: "#ff453a" },
        { type: "text", text, textSize: 20, textColor: "#ffffff", textLineBreak: "truncateHead", frame: { x: 50, y: 18, w: SIZE.w - 70, h: 30 } },
    ]))
    canvas.show()
    return { write, remove: () => canvas.destroy() }
}

module.exports = (host) => {
    const program = `${host.home}/Library/Caches/CommandLayer/listen`
    return {
        voice: {
            isBuilt: () => host.fs.exists(program) && host.fs.modified(program) >= host.fs.modified(SOURCE),
            /** @returns {Promise<string>} What went wrong, or nothing */
            async build() {
                const { code, stderr } = await host.exec("/bin/sh", ["-c", BUILD, "sh", SOURCE, program])
                return code === 0 ? "" : stderr.trim().split("\n")[0] || "The listener could not be built"
            },
            /**
             * Listens until `finish` or `cancel`; Escape cancels.
             * @param {string[]} languages Such as en_US
             * @param {(heard: { text?: string, error?: string } | null) => void} done Called once, with null after a cancel
             * @param {(text: string) => void} [onText] Called with what is heard so far
             * @param {boolean} [takesEscape] Not while the launcher is open, which has its own
             * @returns {{ finish: () => void, cancel: () => void }}
             */
            listen(languages, done, onText, takesEscape = true) {
                const shown = display()
                let [rest, over] = ["", false]
                const end = (heard) => {
                    if (over) return
                    over = true
                    shown?.remove()
                    escape?.disable()
                    escape?.destroy()
                    if (task.isRunning) task.terminate()
                    done(heard)
                }
                const take = (line) => {
                    let said
                    try { said = JSON.parse(line) } catch { return }
                    if (over) return
                    if (said.listening) shown?.write("Speak now")
                    else if (said.live !== undefined) { shown?.write(said.live || "Speak now"); onText?.(said.live) }
                    else end(said)
                }
                const task = hs.task.create(program, languages, () => end({ error: "The listener stopped" }), hs.appinfo.environment, (stream, data) => {
                    if (stream !== "stdout") return
                    const lines = (rest + data).split("\n")
                    rest = lines.pop() ?? ""
                    lines.forEach(take)
                })
                const escape = takesEscape ? hs.hotkey.create([], "escape", () => end(null)) : null
                escape?.enable()
                shown?.write("…")
                task.start()
                return { finish: () => { if (!over) task.closeInput() }, cancel: () => end(null) }
            },
        },
    }
}
