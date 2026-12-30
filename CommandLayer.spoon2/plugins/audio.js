// Sound: which device plays it, which one listens, and muting the microphones.

"use strict"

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
        name: "audio", displayName: "Audio Devices",
        description: "Chooses the device that plays sound and the one that records it. Mutes and unmutes the microphone. Changes the same devices as the Sound page of System Settings.",
        commands: [
            {
                id: "audio.setOutputDevice", title: "Set Output Device…", category: "Audio", keywords: ["sound", "speakers", "headphones"], icon: { symbol: "speaker.wave.2" },
                args: { device: { placeholder: "Output device", empty: "No output devices", options: () => rows(cl.host.audio.outputs()) } },
                run: ({ device }) => choose("output", cl.host.audio.outputs(), cl.host.audio.setOutput, device),
            },
            {
                id: "audio.setInputDevice", title: "Set Input Device…", category: "Audio", keywords: ["sound", "microphone"], icon: { symbol: "mic" },
                args: { device: { placeholder: "Input device", empty: "No input devices", options: () => rows(cl.host.audio.inputs()) } },
                run: ({ device }) => choose("input", cl.host.audio.inputs(), cl.host.audio.setInput, device),
            },
            {
                id: "audio.toggleMicrophoneMute", title: "Toggle Microphone Mute", category: "Audio", keywords: ["silence"], icon: { symbol: "mic.slash" }, toggled: "microphoneMuted",
                args: { muted: { optional: true } }, run: toggleMute,
            },
        ],
        context: { microphoneMuted: anyMuted },
    }
}

module.exports = plugin
