// Play, pause and skip in whatever is playing. macOS hands the media keys to the app that is
// playing, so no player is scripted.

"use strict"

module.exports = (cl) => {
    const command = (id, title, symbol, key) => ({
        id: `media.${id}`, title, category: "Media", icon: { symbol }, run: () => cl.host.systemKeyStroke(key),
    })

    return {
        name: "media",
        commands: [
            command("playPause", "Play/Pause", "play", "PLAY"),
            command("nextTrack", "Next Track", "arrowtriangle.right.fill", "NEXT"),
            command("previousTrack", "Previous Track", "arrowtriangle.left.fill", "PREVIOUS"),
        ],
    }
}
