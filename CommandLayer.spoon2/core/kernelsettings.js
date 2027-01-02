// The launcher's own settings. A default that names a part of a plugin is in that plugin's `configurationDefaults`.

"use strict"

const styles = require("./style.js")

/** @type {Record<string, import("./settings.js").SettingDeclaration>} */
module.exports = {
    "quickOpen.defaultPicker": { category: "General", type: "string", description: "The list the launcher opens with." },
    "quickOpen.screen": { category: "General", type: "string", default: "focusedWindow", enum: ["focusedWindow", "mouse", "primary"], enumItemLabels: ["With the focused window", "With the mouse", "The main screen"], description: "The screen the launcher opens on." },
    "quickOpen.preserveInput": { category: "General", type: "number", default: 90, minimum: 0, description: "For how many seconds after closing the launcher without a pick it opens again with the same text. The text is selected, so typing replaces it. 0 always opens it empty." },
    "quickOpen.iconTheme": { category: "Appearance", type: "string", default: "", description: "The icons of the rows. A plugin can add a theme; empty is Apple's SF Symbols." },
    "quickOpen.guidePresenter": { category: "Keybindings", type: "string", default: "", description: "The presenter that shows the keys that can follow the first key of a sequence." },
    "quickOpen.guideDelay": { category: "Keybindings", type: "number", default: 0.2, minimum: 0, description: "The seconds before the guide is drawn. Its keys work at once, so keys you know show nothing." },
    "quickOpen.keyGroups": { category: "Keybindings", type: "object", default: {}, additionalProperties: { type: "object", required: ["title"], additionalProperties: false, properties: { title: { type: "string", description: "The name in the tiles." }, icon: { type: "object", description: "An icon, such as { \"symbol\": \"play\" }." } } }, description: "Names for the keys that more keys follow. The name is the first keys, such as ctrl+alt+k m." },
    "quickOpen.preview": { category: "Appearance", type: "boolean", default: false, description: "Experimental. Shows what is in the highlighted file or folder, or around a line that was found, beside the list." },
    "quickOpen.matchType": { category: "Search", type: "string", default: "fuzzy", enum: ["fuzzy", "words", "contiguous"], enumItemLabels: ["Fuzzy", "Words", "Contiguous"], enumDescriptions: ["Other letters may stand between the typed ones: vsc finds Visual Studio Code.", "The typed letters stand together, or each part starts a word, in this order: vsc and vis code find Visual Studio Code, and stdio does not.", "The typed letters stand together: stud finds Visual Studio Code, and vsc does not. Words can be typed in any order."], order: 1, description: "How a text finds a row. Words finds less than fuzzy, as VS Code's command palette does, and contiguous finds the least." },
    "quickOpen.matchStrictness": { category: "Search", order: 1.05, type: "string", default: "medium", enum: ["low", "medium"], enumItemLabels: ["Low", "Medium"], enumDescriptions: ["The letters can be anywhere in the title, in their order.", "Most letters stand together or start words: setings finds Settings, and dspl does not find Command: Show Problems."], description: "How loose a fuzzy match can be. Words and Contiguous are stricter than both." },
    "quickOpen.synonyms": { category: "Search", order: 1.3, type: "array", default: [], items: { type: "string", pattern: ",", patternErrorMessage: "Write at least two words with a comma between them" }, description: "Words of your own that mean the same, such as bill, invoice: a title with one of them is found by the other. Many are there already, such as restart, reboot and settings, preferences." },
    "quickOpen.smartCase": { category: "Search", order: 1.1, type: "boolean", default: false, description: "A capital you type finds only a capital. Off, capitals make no difference. Accents never do: zurich finds Zürich." },
    "quickOpen.typoTolerance": { category: "Search", order: 1.2, type: "integer", default: 2, minimum: 0, maximum: 4, description: "When nothing is found, how many wrong, missing, extra or swapped letters a word can have: settigns finds System Settings. A word needs four letters for each, so 3 needs 12 letters. The first letter has to be right. 0 allows none." },
    "quickOpen.ranker": { category: "Search", order: 2, type: "string", default: "", description: "What orders the rows. A plugin can add another; empty puts the better match first and does not look at your use." },
    "quickOpen.countUnfinished": { category: "Search", order: 2.1, type: "boolean", default: false, description: "Whether a row also counts as used when you leave the question of its command." },
    "quickOpen.fallbacks": { category: "Search", type: "array", default: [], items: { type: "string", format: "command" }, description: "The commands that are offered with your text when nothing matches it, in this order. Empty offers every command that takes a text." },
    "quickOpen.without": { category: "Search", type: "array", default: [], items: { type: "string", format: "command" }, description: "Commands that are switched off: no list shows them and Voice does not find them. Their keys still run them." },
    "workbench.settings.applyToAllProfiles": { category: "General", type: "array", default: [], items: { type: "string" }, description: "The settings that have one value in all profiles, such as quickOpen.iconTheme. It is the one in the settings.json of the default profile." },
    "contextKeys": { category: "General", type: "object", default: {}, additionalProperties: { type: "object", required: ["check"], additionalProperties: false, properties: {
        check: { type: "string", minLength: 1, description: "A command line. The key is true when it succeeds, and false when it does not." },
        title: { type: "string", description: "What to call it." },
        command: { type: "string", format: "command", description: "The command that makes it true, such as shell.run." },
        args: { type: "object", description: "The arguments of that command." },
        hint: { type: "string", description: "What you are told when it is not true and no command helps." },
    } }, description: "Experimental. Context keys of your own, by name, for a when clause or for what a command requires." },
    "quickOpen.showToggled": { category: "Appearance", type: "boolean", default: true, description: "Shows On or Off beside a command that switches something, such as Toggle Dark Mode." },
    "quickOpen.showKeybindings": { category: "Appearance", type: "boolean", default: true, description: "Shows the key of a command beside it. Drawn as keys it takes a little longer; switch it off on a slow Mac." },
    "quickOpen.showRowKeys": { category: "Appearance", type: "boolean", default: true, description: "Shows ⌘1 to ⌘9 and ⌘0 on the first ten rows, in place of a key of their own. The keys pick a row also while this is off." },
    "quickOpen.footerCommands": { category: "Appearance", type: "array", default: [], items: { type: ["string", "object"], format: "command", additionalProperties: false, properties: { command: { type: "string" }, title: { type: "string", minLength: 1 }, args: { type: "object" } } }, description: "The commands in the line below the rows, from left to right, each with its key. One that cannot be used on the highlighted row is left out. Empty shows what return does and the key for the commands on the row." },
    "quickOpen.compact": { category: "Appearance", type: "boolean", default: false, description: "Shows only the search field until you type. Arrow down shows the list, with your favorites." },
    "quickOpen.presenter": { category: "Appearance", order: 0, type: "string", default: "", description: "What draws the launcher. A plugin can add another." },
    "quickOpen.style": { category: "Appearance", type: "object", default: {}, properties: { ...styles.PROPERTIES, ...styles.MOVED }, additionalProperties: false, description: "How the launcher looks. A colour is #RRGGBB, or #RRGGBBAA with its opacity." },
    "pickers": { type: "object", default: {}, description: "Changes to lists by name, and lists of your own." },
}
