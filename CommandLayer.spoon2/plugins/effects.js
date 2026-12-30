// Short effects over the screen, such as confetti.

"use strict"

module.exports = (cl) => {
    const effect = (name, title, symbol, keywords = []) => ({ id: `effects.${name}`, title, category: "Effects", keywords, icon: { symbol }, run: () => cl.host.effects.play(name) })
    return {
        name: "effects", displayName: "Effects",
        description: "Shows confetti, fireworks, snow, rain, thunder or falling emoji over the screen for a few seconds. A command of your own can end with one.",
        commands: [
            effect("confetti", "Confetti", "sparkles", ["celebrate", "party", "hooray"]),
            effect("fireworks", "Fireworks", "sparkles", ["celebrate", "party", "new year"]),
            effect("snow", "Snow", "cloud", ["winter", "christmas"]),
            effect("rain", "Rain", "cloud", ["weather"]),
            effect("thunder", "Thunder", "bolt", ["lightning", "storm"]),
            {
                id: "effects.emoji", title: "Emoji Rain…", category: "Effects", keywords: ["balloons", "hearts"], icon: { symbol: "face.smiling" },
                args: { text: { text: true, placeholder: "Which emoji, one or more" } }, run: ({ text }) => cl.host.effects.play("emoji", text),
            },
        ],
    }
}
