// An icon theme: VS Code's codicons in place of SF Symbols, where a symbol has a codicon.
// Switched on with `"quickOpen.iconTheme": "codicons"`. Nothing is shipped: the glyphs come
// from the font `codicon.ttf`, which has to be installed (in `~/Library/Fonts`); without it
// the host draws the SF Symbols.

"use strict"

/** @type {Record<string, [string, number]>} An SF Symbol's name, its codicon and the codicon's place in the font. */
const CODICONS = {
    "arrow.triangle.branch": ["git-branch", 0xea68],
    "arrow.down": ["repo-pull", 0xeb40],
    "arrow.up": ["repo-push", 0xeb41],
    "arrow.triangle.2.circlepath": ["sync", 0xea77],
    "arrow.down.circle": ["repo-fetch", 0xec1d],
    "tray.and.arrow.down": ["git-stash", 0xec26],
    "tray.and.arrow.up": ["git-stash-pop", 0xec28],
    "trash": ["trash", 0xea81],
    "plus": ["add", 0xea60],
    "pencil": ["edit", 0xea73],
    "arrow.uturn.backward": ["discard", 0xeae2],
    "arrow.triangle.merge": ["git-merge", 0xeafe],
    "square.and.arrow.down": ["repo-clone", 0xeb3e],
    "sparkles": ["sparkle", 0xec10],
    "macwindow": ["window", 0xeb7f],
    "xmark": ["close", 0xea76],
    "minus": ["chrome-minimize", 0xeaba],
    "arrow.up.left.and.arrow.down.right": ["screen-full", 0xeb4c],
    "display.2": ["multiple-windows", 0xeb23],
    "lock": ["lock", 0xea75],
    "face.smiling": ["smiley", 0xeb54],
    "camera.viewfinder": ["device-camera", 0xeada],
    "camera": ["device-camera", 0xeada],
    "doc.on.clipboard": ["clippy", 0xeac0],
    "doc.on.doc": ["copy", 0xebcc],
    "folder": ["folder", 0xea83],
    "doc": ["file", 0xea7b],
    "terminal": ["terminal", 0xea85],
    "chevron.left.forwardslash.chevron.right": ["file-code", 0xeae9],
    "magnifyingglass": ["search", 0xea6d],
    "safari": ["browser", 0xeaae],
    "globe": ["globe", 0xeb01],
    "link": ["link", 0xeb15],
    "xmark.square": ["close-all", 0xeac1],
    "power": ["debug-stop", 0xead7],
    "eye.slash": ["eye-closed", 0xeae7],
    "arrow.clockwise": ["refresh", 0xeb37],
    "exclamationmark.triangle": ["warning", 0xea6c],
    "gearshape": ["settings-gear", 0xeb51],
    "keyboard": ["keyboard", 0xea65],
    "cup.and.saucer.fill": ["coffee", 0xec15],
    "moon.zzz": ["watch", 0xeb7c],
    "questionmark.circle": ["question", 0xeb32],
    "filemenu.and.selection": ["menu", 0xeb94],
    "exclamationmark.circle": ["issues", 0xeb0c],
    "arrow.triangle.pull": ["git-pull-request", 0xea64],
    "app": ["window", 0xeb7f],
    "network": ["remote", 0xeb3a],
    "rectangle.inset.filled": ["chrome-maximize", 0xeab9],
    "rectangle.lefthalf.filled": ["layout-sidebar-left", 0xebf3],
    "rectangle.righthalf.filled": ["layout-sidebar-right", 0xebf4],
    "rectangle.tophalf.filled": ["layout-panel", 0xebf2],
    "rectangle.bottomhalf.filled": ["layout-panel", 0xebf2],
    "rectangle.center.inset.filled": ["layout-centered", 0xebf7],
    "shippingbox": ["package", 0xeb29],
    "info.circle": ["info", 0xea74],
    "arrow.up.circle": ["arrow-circle-up", 0xebff],
    "list.bullet": ["list-unordered", 0xeb17],
    "stethoscope": ["pulse", 0xeb31],
    "equal": ["symbol-operator", 0xeb64],
    "mic": ["mic", 0xec12],
    "mic.slash": ["mute", 0xeb24],
    "play": ["play", 0xeb2c],
    "speaker.wave.2": ["unmute", 0xeb75],
    "waveform.path.ecg": ["pulse", 0xeb31],
    "xmark.octagon": ["stop", 0xea87],
}

/**
 * The codicon for an icon.
 * @param {any} icon An icon descriptor
 * @returns {{ font: string, glyph: string } | undefined} Nothing for an icon that is no SF
 *   Symbol or has no codicon
 */
function codicon(icon) {
    const found = typeof icon?.symbol === "string" ? CODICONS[icon.symbol] : undefined
    return found ? { font: "codicon", glyph: String.fromCodePoint(found[1]) } : undefined
}

function plugin() {
    return { name: "codicons", iconThemes: { codicons: codicon } }
}

module.exports = Object.assign(plugin, { codicon, CODICONS })
