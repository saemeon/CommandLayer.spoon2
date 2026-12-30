// Confetti over the screen, to celebrate.

"use strict"

module.exports = (cl) => ({
    name: "confetti", displayName: "Confetti",
    description: "Throws confetti over the screen. A command of your own can end with it.",
    commands: [{ id: "confetti.show", title: "Confetti", category: "Fun", keywords: ["celebrate", "party", "hooray"], icon: { symbol: "sparkles" }, run: () => { cl.host.confetti.show() } }],
})
