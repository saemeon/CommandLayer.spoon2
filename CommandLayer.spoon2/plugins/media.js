/**
 * ## For keys and plugins of your own
 *
 * - `media.playPause`, `media.nextTrack`, `media.previousTrack`, `media.volumeUp`, `media.volumeDown`, `media.mute` (through `host.systemKeyStroke(key)`), `media.showControls`: the view `media.controls` in the key panel.
 */

// Play, pause and skip in whatever is playing, and the volume. macOS hands the media keys to the
// app that is playing, so no player is scripted.

"use strict"

module.exports = (cl) => {
    // Pressed after the launcher has closed: a password field has its Secure Input back only
    // then. The host is asked at that moment, as the context key keeps the value it was first
    // read with. The key exists only while the plugin `secureinput` is on. A media key may get
    // through Secure Input, so it is pressed all the same.
    const press = (key, title, ctx) => cl.host.after(0.1, () => {
        const held = "secureInput" in ctx ? cl.host.secureInput() : null
        cl.host.systemKeyStroke(key)
        if (held) cl.alert(`${title} may not have arrived: Secure Input is on${held.app ? ` in ${held.app}` : ""}`)
    })

    const command = (id, title, symbol, key) => ({
        id: `media.${id}`, title, category: "Media", icon: { symbol }, run: (args, ctx) => press(key, title, ctx),
    })

    return {
        name: "media", displayName: "Media", version: "0.1.0",
        description: "Plays, pauses and skips in the app that is playing, and changes or mutes the volume. Show Controls puts these on one panel.",
        categories: ["The Mac"],
        commands: [
            command("playPause", "Play/Pause", "play", "PLAY"),
            command("nextTrack", "Next Track", "arrowtriangle.right.fill", "NEXT"),
            command("previousTrack", "Previous Track", "arrowtriangle.left.fill", "PREVIOUS"),
            command("volumeDown", "Volume Down", "speaker.wave.2.fill", "SOUND_DOWN"),
            command("volumeUp", "Volume Up", "speaker.wave.3.fill", "SOUND_UP"),
            command("mute", "Mute", "speaker.slash.fill", "MUTE"),
            {
                id: "media.showControls", title: "Show Controls", category: "Media", keywords: ["music", "play", "pause", "song"], icon: { symbol: "play" },
                run: () => cl.executeCommand("quickOpen", { picker: "media.controls" }),
            },
        ],
        // A view of the commands above, under the fingers of both hands.
        pickers: [{
            name: "media.controls", palette: false, description: "Play, skip and volume, each on one key.", title: "Media", presenter: "keyPanel",
            commands: [
                { command: "media.previousTrack", mnemonic: "s", after: "stay" },
                { command: "media.playPause", mnemonic: "d", after: "stay" },
                { command: "media.nextTrack", mnemonic: "f", after: "stay" },
                { command: "media.volumeDown", mnemonic: "j", after: "stay", repeat: true },
                { command: "media.volumeUp", mnemonic: "k", after: "stay", repeat: true },
                { command: "media.mute", mnemonic: "l", after: "stay" },
            ],
        }],
    }
}
