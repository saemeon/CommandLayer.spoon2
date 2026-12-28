// Play, pause and skip in whatever is playing. macOS hands the media keys to the app that is
// playing, so no player is scripted.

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
        name: "media",
        commands: [
            command("playPause", "Play/Pause", "play", "PLAY"),
            command("nextTrack", "Next Track", "arrowtriangle.right.fill", "NEXT"),
            command("previousTrack", "Previous Track", "arrowtriangle.left.fill", "PREVIOUS"),
        ],
    }
}
