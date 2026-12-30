// The displays: resolution, brightness and which one is the main display. macOS cannot change the
// brightness of most external displays, so BetterDisplay's command line does that where it is installed.

"use strict"

const panel = require("../lib/panel.js")

const BETTER = "betterdisplaycli"
// Time to see whether the picture is there, as System Settings gives it.
const KEEP_SECONDS = 15

const sizeOf = ({ width, height }) => `${width} × ${height}`
const ratesOf = ({ scale, frequency }) => [scale > 1 && "Retina", frequency && `${Math.round(frequency)} Hz`].filter(Boolean).join(" · ")

/**
 * One mode for each size, the largest first: the sharp one before the other, then the fastest.
 * @template {{ width: number, height: number, scale: number, frequency: number }} Mode
 * @param {Mode[]} modes
 * @returns {Mode[]}
 */
function best(modes) {
    const sizes = new Map()
    for (const mode of modes) {
        const before = sizes.get(sizeOf(mode))
        if (!before || mode.scale > before.scale || (mode.scale === before.scale && mode.frequency > before.frequency)) sizes.set(sizeOf(mode), mode)
    }
    return [...sizes.values()].sort((a, b) => b.width - a.width || b.height - a.height)
}

function plugin(cl) {
    /** @type {Map<string, number>} Brightness from BetterDisplay by display, 0 to 1 */
    const brightness = new Map()

    const displays = () => cl.host.displays.list()
    const describe = (display) => [sizeOf(display.mode), ratesOf(display.mode), display.main && "Main display"].filter(Boolean).join(" · ")
    const levelOf = (display) => display.brightness ?? brightness.get(display.id) ?? null

    async function refresh() {
        if (!cl.host.hasProgram?.(BETTER)) return
        for (const { id } of displays().filter((display) => display.brightness === null)) {
            const { code, stdout } = await cl.exec(BETTER, ["get", `-UUID=${id}`, "-brightness"])
            const level = Number.parseFloat(stdout)
            if (code === 0 && Number.isFinite(level)) brightness.set(id, level)
            else brightness.delete(id)
        }
    }

    // `what` is said when it did not work.
    function attempt(display, what, action) {
        try {
            if (action()) return true
            cl.alert(`${display.name}: could not ${what}`)
        } catch (error) {
            cl.alert(`${display.name}: ${error?.message ?? error}`)
        }
        return false
    }

    async function setBrightness(percent, display) {
        const level = percent / 100
        if (display.brightness !== null) { attempt(display, "change the brightness", () => cl.host.displays.setBrightness(display.id, level)); return }
        brightness.set(display.id, level)
        const { code } = await cl.exec(BETTER, ["set", `-UUID=${display.id}`, `-brightness=${level}`])
        if (code !== 0) cl.alert(`${display.name}: BetterDisplay could not change the brightness`)
    }

    // A size the display cannot show leaves no picture to go back with, so it goes back by itself.
    async function setMode(mode, display) {
        if (!attempt(display, `change to ${sizeOf(mode)}`, () => cl.host.displays.setMode(display.id, mode))) return
        let open = true
        const back = () => { open = false; attempt(display, "go back", () => cl.host.displays.setMode(display.id, display.mode)) }
        cl.host.after(KEEP_SECONDS, () => { if (open) { back(); cl.executeCommand("quickOpen.hide") } })
        const answer = await cl.executeCommand("quickOpen.input", {
            placeholder: `Keep ${sizeOf(mode)}? It goes back after ${KEEP_SECONDS} seconds`,
            options: [{ label: "Keep", value: "keep" }, { label: "Go Back", value: "back" }],
        })
        if (!open) return
        if (answer === "keep") open = false
        else if (answer === "back") back()
    }

    const parts = panel(cl, {
        name: "displays", title: "Displays", prefix: "displays ", placeholder: "Choose a display", refresh,
        description: "The connected displays: resolution, brightness and the main display.",
        items: [
            panel.each({
                id: "display", icon: { symbol: "display" }, entries: displays, label: ({ name }) => name, value: describe,
                items: [
                    panel.choice({
                        id: "resolution", label: "Resolution", icon: { symbol: "arrow.up.left.and.arrow.down.right" }, get: ({ mode }) => mode, format: sizeOf, set: setMode,
                        options: (display) => best(cl.host.displays.modes(display.id)).map((mode) => ({
                            label: sizeOf(mode), value: mode, key: sizeOf(mode), description: [ratesOf(mode), sizeOf(mode) === sizeOf(display.mode) && "Current"].filter(Boolean).join(" · "),
                        })),
                    }),
                    panel.stepper({
                        id: "brightness", label: "Brightness", icon: { symbol: "sun.max" }, min: 0, max: 100, step: 10, format: (percent) => `${percent} %`,
                        when: (display) => levelOf(display) !== null, get: (display) => Math.round((levelOf(display) ?? 0) * 100), set: setBrightness,
                    }),
                    panel.action({ id: "makeMain", label: "Make Main Display", icon: { symbol: "display" }, when: ({ main }) => !main, run: (display) => { attempt(display, "make it the main display", () => cl.host.displays.setMain(display.id)) } }),
                ],
            }),
        ],
    })

    const ICONS = { resolution: "arrow.up.left.and.arrow.down.right", "brightness.increase": "sun.max", "brightness.decrease": "sun.max", makeMain: "display" }
    const entry = { title: "Display", placeholder: "Which display", empty: "No displays", current: "onlyDisplay", preferCurrent: true, options: () => displays().map((display) => ({ label: display.name, value: display.id, key: display.id, description: describe(display) })) }

    return {
        name: "displays", displayName: "Displays",
        description: "Changes the resolution and brightness of a display, and which one is the main display. The brightness of most external displays needs BetterDisplay.",
        links: { BetterDisplay: "https://betterdisplay.pro" },
        commands: parts.commands.map((command) => ({
            ...command, palette: true, icon: { symbol: ICONS[command.id.slice("displays.".length)] }, args: { entry, ...command.args },
            run: async (values) => {
                const display = displays().find(({ id }) => id === values.entry)
                if (!display) { cl.alert("That display is not connected"); return }
                if (command.id.startsWith("displays.brightness.") && levelOf(display) === null) {
                    await refresh()
                    if (levelOf(display) === null) { cl.alert(`macOS cannot change the brightness of ${display.name}. BetterDisplay can.`); return }
                }
                await command.run(values)
            },
        })),
        sources: parts.sources, pickers: parts.pickers,
        context: { onlyDisplay: () => { const all = displays(); return all.length === 1 ? all[0].id : undefined } },
    }
}

module.exports = Object.assign(plugin, { best })
