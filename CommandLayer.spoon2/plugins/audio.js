/**
 * "Set Volume to…" asks for a number from 0 to 100. macOS cannot change the volume of some devices, such as many external displays. A key can name the number: `{ "key": "ctrl+alt+0", "global": true, "command": "audio.setVolume", "args": { "percent": 30 } }`.
 *
 * ```launcher
 * # The sound goes to the device that you pick
 * type output
 * press return
 * press down
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - `audio.setOutputDevice`, `audio.setInputDevice` with `{ device }` (a UID), `audio.setVolume` with `{ percent }` (0 to 100), `audio.toggleMicrophoneMute` with `{ muted }`.
 */

// Sound: which device plays it and how loud, which one listens, and muting the microphones.

"use strict"

/**
 * Reads a volume in percent, such as "30" or "30 %".
 * @param {unknown} text
 * @returns {number | null} A whole number from 0 to 100, or null
 */
function parsePercent(text) {
    const found = /^(\d{1,3})\s*%?$/.exec(String(text ?? "").trim())
    return found && Number(found[1]) <= 100 ? Number(found[1]) : null
}

function plugin(cl) {
    // The key is the UID, since two devices can share a name.
    const rows = (devices) => devices
        .map((device) => ({
            key: device.uid, label: device.name, value: device.uid, description: device.current ? "Current" : undefined,
        }))
        .sort((a, b) => a.label.localeCompare(b.label))

    function choose(kind, devices, set, uid) {
        const device = devices.find((each) => each.uid === uid)
        if (!device) cl.alert(`No such ${kind} device`)
        else if (!set(uid)) cl.alert(`Could not switch to ${device.name}`)
    }

    const NO_PERCENT = "A whole number from 0 to 100"

    function setVolume({ percent }) {
        const volume = parsePercent(percent)
        if (volume === null) cl.alert(`Volume: ${NO_PERCENT.toLowerCase()}`)
        else if (!cl.host.audio.setVolume(volume / 100)) cl.alert(`macOS cannot change the volume of ${cl.host.audio.outputs().find((device) => device.current)?.name ?? "this device"}`)
    }

    const anyMuted = () => cl.host.audio.inputs().some((device) => cl.host.audio.inputMuted(device.uid))

    // Answers whether a microphone changed. One without a mute takes the value silently and
    // still reads as not muted, so each is read again.
    function setMuted(muted) {
        const { inputs, inputMuted, setInputMuted } = cl.host.audio
        const others = inputs().filter((device) => inputMuted(device.uid) !== muted)
        for (const device of others) setInputMuted(device.uid, muted)
        return others.some((device) => inputMuted(device.uid) === muted)
    }

    // Every microphone, not only the current one: an app may be listening to another.
    // `muted` says which way; without it they are muted, unless none is left that can be.
    function toggleMute(values) {
        const muted = typeof values.muted === "boolean" ? values.muted : setMuted(true) || !anyMuted()
        setMuted(muted)
        if (anyMuted() === muted) cl.alert(muted ? "Microphones muted" : "Microphones on")
        else cl.alert(muted ? "No microphone can be muted" : "Could not unmute the microphones")
    }

    return {
        name: "audio", displayName: "Audio Devices", version: "0.1.0",
        description: "Chooses the device that plays sound and the one that records it. Sets the volume to a number. Mutes and unmutes all microphones.",
        categories: ["The Mac"],
        commands: [
            {
                id: "audio.setOutputDevice", title: "Set Output Device…", category: "Audio", keywords: ["sound", "speakers", "headphones"], icon: { symbol: "speaker.wave.2" },
                args: { device: { placeholder: "Output device", empty: "No output devices", options: () => rows(cl.host.audio.outputs()) } },
                run: ({ device }) => choose("output", cl.host.audio.outputs(), cl.host.audio.setOutput, device),
            },
            {
                id: "audio.setInputDevice", title: "Set Input Device…", category: "Audio", icon: { symbol: "mic" },
                args: { device: { placeholder: "Input device", empty: "No input devices", options: () => rows(cl.host.audio.inputs()) } },
                run: ({ device }) => choose("input", cl.host.audio.inputs(), cl.host.audio.setInput, device),
            },
            {
                id: "audio.setVolume", title: "Set Volume to…", category: "Audio", keywords: ["sound", "loud"], icon: { symbol: "speaker.wave.3" },
                args: { percent: { text: true, placeholder: "Volume from 0 to 100", validate: (text) => parsePercent(text) === null ? NO_PERCENT : null } },
                run: setVolume,
            },
            {
                id: "audio.toggleMicrophoneMute", title: "Toggle Microphone Mute", category: "Audio", icon: { symbol: "mic.slash" }, toggled: "microphoneMuted",
                args: { muted: { optional: true } }, run: toggleMute,
            },
        ],
        context: { microphoneMuted: anyMuted },
    }
}

module.exports = Object.assign(plugin, { parsePercent })
