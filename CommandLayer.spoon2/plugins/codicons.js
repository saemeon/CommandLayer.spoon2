// An icon theme: VS Code's codicons in place of SF Symbols, where a symbol has a codicon.
// Switched on with `"quickOpen.iconTheme": "codicons"`. Nothing is shipped: the glyphs come
// from the font `codicon.ttf`, which has to be installed (in `~/Library/Fonts`); without it
// the host draws the SF Symbols.

"use strict"

/** @type {Record<string, [string, number]>} An SF Symbol's name, its codicon and the codicon's place in the font. */
const CODICONS = {
    "ant": ["bug", 0xeaaf],
    "antenna.radiowaves.left.and.right": ["radio-tower", 0xeb34],
    "app": ["window", 0xeb7f],
    "apple.terminal": ["terminal", 0xea85],
    "apple.terminal.fill": ["terminal", 0xea85],
    "applewatch": ["watch", 0xeb7c],
    "archivebox": ["archive", 0xea98],
    "archivebox.fill": ["archive", 0xea98],
    "arrow.clockwise": ["refresh", 0xeb37],
    "arrow.clockwise.circle": ["refresh", 0xeb37],
    "arrow.counterclockwise": ["discard", 0xeae2],
    "arrow.down": ["repo-pull", 0xeb40],
    "arrow.down.circle": ["repo-fetch", 0xec1d],
    "arrow.down.circle.fill": ["arrow-circle-down", 0xebfc],
    "arrow.down.right.and.arrow.up.left": ["screen-normal", 0xeb4d],
    "arrow.down.to.line": ["desktop-download", 0xea78],
    "arrow.left": ["arrow-left", 0xea9b],
    "arrow.left.and.right": ["arrow-both", 0xea99],
    "arrow.left.arrow.right": ["arrow-swap", 0xebcb],
    "arrow.left.circle": ["arrow-circle-left", 0xebfd],
    "arrow.right": ["arrow-right", 0xea9c],
    "arrow.right.circle": ["arrow-circle-right", 0xebfe],
    "arrow.triangle.2.circlepath": ["sync", 0xea77],
    "arrow.triangle.2.circlepath.circle": ["sync", 0xea77],
    "arrow.triangle.branch": ["git-branch", 0xea68],
    "arrow.triangle.merge": ["git-merge", 0xeafe],
    "arrow.triangle.pull": ["git-pull-request", 0xea64],
    "arrow.triangle.swap": ["git-compare", 0xeafd],
    "arrow.trianglehead.2.clockwise.rotate.90": ["sync", 0xea77],
    "arrow.up": ["repo-push", 0xeb41],
    "arrow.up.and.down.and.arrow.left.and.right": ["move", 0xeb22],
    "arrow.up.arrow.down": ["arrow-swap", 0xebcb],
    "arrow.up.circle": ["arrow-circle-up", 0xebff],
    "arrow.up.forward.app": ["link-external", 0xeb14],
    "arrow.up.forward.square": ["link-external", 0xeb14],
    "arrow.up.left.and.arrow.down.right": ["screen-full", 0xeb4c],
    "arrow.up.left.and.arrow.down.right.circle": ["screen-full", 0xeb4c],
    "arrow.up.right.square": ["link-external", 0xeb14],
    "arrow.uturn.backward": ["discard", 0xeae2],
    "arrow.uturn.forward": ["redo", 0xebb0],
    "arrowshape.turn.up.left": ["reply", 0xea7d],
    "arrowshape.turn.up.left.fill": ["reply", 0xea7d],
    "arrowtriangle.down.fill": ["triangle-down", 0xeb6e],
    "arrowtriangle.left.fill": ["triangle-left", 0xeb6f],
    "arrowtriangle.right.fill": ["triangle-right", 0xeb70],
    "arrowtriangle.up.fill": ["triangle-up", 0xeb71],
    "at": ["mention", 0xeb1f],
    "bell": ["bell", 0xeaa2],
    "bell.badge": ["bell-dot", 0xeb9a],
    "bell.fill": ["bell", 0xeaa2],
    "bell.slash": ["bell-slash", 0xec08],
    "bold": ["bold", 0xeaa3],
    "bolt": ["zap", 0xea86],
    "bolt.fill": ["zap", 0xea86],
    "bolt.horizontal": ["debug-disconnect", 0xead0],
    "book": ["book", 0xeaa4],
    "book.closed": ["repo", 0xea62],
    "book.fill": ["book", 0xeaa4],
    "bookmark": ["bookmark", 0xeaa5],
    "bookmark.fill": ["bookmark", 0xeaa5],
    "books.vertical": ["library", 0xeb9c],
    "books.vertical.fill": ["library", 0xeb9c],
    "briefcase": ["briefcase", 0xeaac],
    "briefcase.fill": ["briefcase", 0xeaac],
    "bubble": ["comment", 0xea6b],
    "bubble.left": ["comment", 0xea6b],
    "bubble.left.and.bubble.right": ["comment-discussion", 0xeac7],
    "calendar": ["calendar", 0xeab0],
    "calendar.badge.clock": ["calendar", 0xeab0],
    "camera": ["device-camera", 0xeada],
    "camera.fill": ["device-camera", 0xeada],
    "camera.viewfinder": ["device-camera", 0xeada],
    "chart.bar": ["graph", 0xeb03],
    "chart.bar.fill": ["graph", 0xeb03],
    "chart.dots.scatter": ["graph-scatter", 0xebe3],
    "chart.line.uptrend.xyaxis": ["graph-line", 0xebe2],
    "chart.pie": ["pie-chart", 0xebe4],
    "chart.xyaxis.line": ["graph-line", 0xebe2],
    "checklist": ["checklist", 0xeab3],
    "checkmark": ["check", 0xeab2],
    "checkmark.circle": ["pass", 0xeba4],
    "checkmark.circle.fill": ["pass-filled", 0xebb3],
    "checkmark.seal": ["verified", 0xeb77],
    "checkmark.seal.fill": ["verified-filled", 0xebe9],
    "checkmark.shield": ["verified", 0xeb77],
    "checkmark.shield.fill": ["verified-filled", 0xebe9],
    "chevron.down": ["chevron-down", 0xeab4],
    "chevron.left": ["chevron-left", 0xeab5],
    "chevron.left.forwardslash.chevron.right": ["file-code", 0xeae9],
    "chevron.left.slash.chevron.right": ["code", 0xeac4],
    "chevron.right": ["chevron-right", 0xeab6],
    "chevron.up": ["chevron-up", 0xeab7],
    "circle": ["circle-outline", 0xeabc],
    "circle.fill": ["circle-filled", 0xea71],
    "circle.lefthalf.filled": ["color-mode", 0xeac6],
    "circle.slash": ["circle-slash", 0xeabd],
    "clock": ["history", 0xea82],
    "clock.arrow.circlepath": ["history", 0xea82],
    "clock.fill": ["history", 0xea82],
    "cloud": ["cloud", 0xebaa],
    "command": ["keyboard", 0xea65],
    "cpu": ["chip", 0xec19],
    "creditcard": ["credit-card", 0xeac9],
    "creditcard.fill": ["credit-card", 0xeac9],
    "cube": ["package", 0xeb29],
    "cube.box": ["package", 0xeb29],
    "cup.and.saucer": ["coffee", 0xec15],
    "cup.and.saucer.fill": ["coffee", 0xec15],
    "curlybraces": ["json", 0xeb0f],
    "cylinder": ["database", 0xeace],
    "cylinder.split.1x2": ["database", 0xeace],
    "desktopcomputer": ["device-desktop", 0xea7a],
    "display": ["device-desktop", 0xea7a],
    "display.2": ["multiple-windows", 0xeb23],
    "doc": ["file", 0xea7b],
    "doc.badge.plus": ["new-file", 0xea7f],
    "doc.fill": ["file", 0xea7b],
    "doc.on.clipboard": ["clippy", 0xeac0],
    "doc.on.doc": ["copy", 0xebcc],
    "doc.on.doc.fill": ["files", 0xeaf0],
    "doc.plaintext": ["file-text", 0xea7b],
    "doc.richtext": ["file-pdf", 0xeaeb],
    "doc.text": ["file-text", 0xea7b],
    "doc.text.fill": ["file-text", 0xea7b],
    "doc.text.magnifyingglass": ["search", 0xea6d],
    "doc.zipper": ["file-zip", 0xeaef],
    "dot.radiowaves.left.and.right": ["broadcast", 0xeaad],
    "ellipsis": ["ellipsis", 0xea7c],
    "ellipsis.circle": ["ellipsis", 0xea7c],
    "envelope": ["mail", 0xeb1c],
    "envelope.fill": ["mail", 0xeb1c],
    "envelope.open": ["mail-read", 0xeb1b],
    "equal": ["symbol-operator", 0xeb64],
    "exclamationmark.circle": ["issues", 0xeb0c],
    "exclamationmark.circle.fill": ["issues", 0xeb0c],
    "exclamationmark.triangle": ["warning", 0xea6c],
    "exclamationmark.triangle.fill": ["warning", 0xea6c],
    "externaldrive": ["database", 0xeace],
    "externaldrive.connected.to.line.below": ["remote-explorer", 0xeb39],
    "eye": ["eye", 0xea70],
    "eye.fill": ["eye", 0xea70],
    "eye.slash": ["eye-closed", 0xeae7],
    "eye.slash.fill": ["eye-closed", 0xeae7],
    "face.smiling": ["smiley", 0xeb54],
    "face.smiling.inverse": ["smiley", 0xeb54],
    "filemenu.and.selection": ["menu", 0xeb94],
    "flag": ["milestone", 0xeb20],
    "flag.fill": ["milestone", 0xeb20],
    "flame": ["flame", 0xeaf2],
    "flame.fill": ["flame", 0xeaf2],
    "folder": ["folder", 0xea83],
    "folder.badge.gearshape": ["folder-active", 0xeaf6],
    "folder.badge.plus": ["new-folder", 0xea80],
    "folder.fill": ["folder", 0xea83],
    "function": ["symbol-method", 0xea8c],
    "gamecontroller": ["game", 0xec17],
    "gamecontroller.fill": ["game", 0xec17],
    "gauge": ["dashboard", 0xeacd],
    "gear": ["gear", 0xeaf8],
    "gearshape": ["settings-gear", 0xeb51],
    "gearshape.2": ["settings", 0xeb52],
    "gearshape.fill": ["gear", 0xeaf8],
    "gift": ["gift", 0xeaf9],
    "globe": ["globe", 0xeb01],
    "globe.americas": ["globe", 0xeb01],
    "globe.europe.africa": ["globe", 0xeb01],
    "graduationcap": ["mortar-board", 0xeb21],
    "hammer": ["tools", 0xeb6d],
    "hammer.fill": ["tools", 0xeb6d],
    "hand.thumbsdown": ["thumbsdown", 0xeb6b],
    "hand.thumbsdown.fill": ["thumbsdown-filled", 0xec13],
    "hand.thumbsup": ["thumbsup", 0xeb6c],
    "hand.thumbsup.fill": ["thumbsup-filled", 0xec14],
    "heart": ["heart", 0xeb05],
    "heart.fill": ["heart-filled", 0xec04],
    "house": ["home", 0xeb06],
    "house.fill": ["home", 0xeb06],
    "icloud": ["cloud", 0xebaa],
    "icloud.and.arrow.down": ["cloud-download", 0xeac2],
    "icloud.and.arrow.up": ["cloud-upload", 0xeac3],
    "increase.indent": ["indent", 0xebf9],
    "info": ["info", 0xea74],
    "info.circle": ["info", 0xea74],
    "iphone": ["device-mobile", 0xeadb],
    "italic": ["italic", 0xeb0d],
    "key": ["key", 0xeb11],
    "key.fill": ["key", 0xeb11],
    "keyboard": ["keyboard", 0xea65],
    "keyboard.fill": ["keyboard", 0xea65],
    "ladybug": ["bug", 0xeaaf],
    "ladybug.fill": ["bug", 0xeaaf],
    "laptopcomputer": ["device-desktop", 0xea7a],
    "lightbulb": ["lightbulb", 0xea61],
    "lightbulb.fill": ["lightbulb", 0xea61],
    "line.3.horizontal": ["three-bars", 0xeb6a],
    "line.3.horizontal.decrease": ["filter", 0xeaf1],
    "line.3.horizontal.decrease.circle": ["filter", 0xeaf1],
    "line.3.horizontal.decrease.circle.fill": ["filter-filled", 0xebce],
    "line.horizontal.3": ["three-bars", 0xeb6a],
    "link": ["link", 0xeb15],
    "list.bullet": ["list-unordered", 0xeb17],
    "list.bullet.indent": ["list-tree", 0xeb86],
    "list.dash": ["list-unordered", 0xeb17],
    "list.number": ["list-ordered", 0xeb16],
    "location": ["location", 0xeb1a],
    "lock": ["lock", 0xea75],
    "lock.fill": ["lock", 0xea75],
    "lock.open": ["unlock", 0xeb74],
    "lock.open.fill": ["unlock", 0xeb74],
    "macwindow": ["window", 0xeb7f],
    "macwindow.badge.plus": ["empty-window", 0xeae4],
    "macwindow.on.rectangle": ["multiple-windows", 0xeb23],
    "magnifyingglass": ["search", 0xea6d],
    "magnifyingglass.circle": ["search", 0xea6d],
    "map": ["map", 0xec05],
    "map.fill": ["map-filled", 0xec06],
    "mappin": ["location", 0xeb1a],
    "mappin.and.ellipse": ["location", 0xeb1a],
    "megaphone": ["megaphone", 0xeb1e],
    "memorychip": ["chip", 0xec19],
    "menubar.rectangle": ["layout-menubar", 0xebf6],
    "mic": ["mic", 0xec12],
    "mic.fill": ["mic-filled", 0xec1c],
    "mic.slash": ["mute", 0xeb24],
    "minus": ["chrome-minimize", 0xeaba],
    "minus.circle": ["remove", 0xeb3b],
    "minus.magnifyingglass": ["zoom-out", 0xeb82],
    "moon": ["color-mode", 0xeac6],
    "moon.zzz": ["watch", 0xeb7c],
    "moon.zzz.fill": ["watch", 0xeb7c],
    "music.note": ["music", 0xec1b],
    "network": ["remote", 0xeb3a],
    "network.badge.shield.half.filled": ["remote", 0xeb3a],
    "note.text": ["note", 0xeb26],
    "number": ["symbol-numeric", 0xea90],
    "paintbrush": ["paintcan", 0xeb2a],
    "paintbrush.fill": ["paintcan", 0xeb2a],
    "paintpalette": ["symbol-color", 0xeb5c],
    "paperplane": ["send", 0xec0f],
    "paperplane.fill": ["send", 0xec0f],
    "pause": ["debug-pause", 0xead1],
    "pause.fill": ["debug-pause", 0xead1],
    "pencil": ["edit", 0xea73],
    "pencil.line": ["edit", 0xea73],
    "percent": ["percentage", 0xec33],
    "person": ["person", 0xea67],
    "person.2": ["organization", 0xea7e],
    "person.2.fill": ["organization-filled", 0xea7e],
    "person.3": ["organization", 0xea7e],
    "person.badge.plus": ["person-add", 0xebcd],
    "person.circle": ["account", 0xeb99],
    "person.crop.circle": ["account", 0xeb99],
    "person.fill": ["person-filled", 0xea67],
    "phone.arrow.down.left": ["call-incoming", 0xeb92],
    "phone.arrow.up.right": ["call-outgoing", 0xeb93],
    "photo": ["file-media", 0xeaea],
    "pianokeys": ["piano", 0xec1a],
    "pin": ["pin", 0xeb2b],
    "pin.fill": ["pinned", 0xeba0],
    "play": ["play", 0xeb2c],
    "play.circle": ["play-circle", 0xeba6],
    "play.fill": ["play", 0xeb2c],
    "play.rectangle": ["open-preview", 0xeb28],
    "plus": ["add", 0xea60],
    "plus.bubble": ["comment-add", 0xea6b],
    "plus.circle": ["add", 0xea60],
    "plus.magnifyingglass": ["zoom-in", 0xeb81],
    "plus.rectangle": ["empty-window", 0xeae4],
    "power": ["debug-stop", 0xead7],
    "power.circle": ["debug-stop", 0xead7],
    "powerplug": ["plug", 0xeb2d],
    "puzzlepiece": ["extensions", 0xeae6],
    "puzzlepiece.extension": ["extensions", 0xeae6],
    "questionmark": ["question", 0xeb32],
    "questionmark.circle": ["question", 0xeb32],
    "questionmark.circle.fill": ["question", 0xeb32],
    "quote.bubble": ["quote", 0xeb33],
    "record.circle": ["record", 0xeba7],
    "record.circle.fill": ["record", 0xeba7],
    "rectangle.3.group": ["layout", 0xebeb],
    "rectangle.and.text.magnifyingglass": ["preview", 0xeb2f],
    "rectangle.bottomhalf.filled": ["layout-panel", 0xebf2],
    "rectangle.bottomthird.inset.filled": ["layout-panel", 0xebf2],
    "rectangle.center.inset.filled": ["layout-centered", 0xebf7],
    "rectangle.grid.2x2": ["editor-layout", 0xeae3],
    "rectangle.inset.filled": ["chrome-maximize", 0xeab9],
    "rectangle.leadinghalf.filled": ["layout-sidebar-left", 0xebf3],
    "rectangle.lefthalf.filled": ["layout-sidebar-left", 0xebf3],
    "rectangle.leftthird.inset.filled": ["layout-sidebar-left", 0xebf3],
    "rectangle.on.rectangle": ["multiple-windows", 0xeb23],
    "rectangle.portrait.and.arrow.forward": ["sign-out", 0xea6e],
    "rectangle.portrait.and.arrow.right": ["sign-out", 0xea6e],
    "rectangle.righthalf.filled": ["layout-sidebar-right", 0xebf4],
    "rectangle.rightthird.inset.filled": ["layout-sidebar-right", 0xebf4],
    "rectangle.split.1x2": ["split-vertical", 0xeb57],
    "rectangle.split.2x1": ["split-horizontal", 0xeb56],
    "rectangle.tophalf.filled": ["layout-panel", 0xebf2],
    "restart": ["debug-restart", 0xead2],
    "rosette": ["verified", 0xeb77],
    "ruler": ["symbol-ruler", 0xea96],
    "safari": ["browser", 0xeaae],
    "safari.fill": ["compass", 0xebd5],
    "scalemass": ["law", 0xeb12],
    "scope": ["target", 0xebf8],
    "server.rack": ["server", 0xeb50],
    "shield": ["shield", 0xeb53],
    "shield.fill": ["shield", 0xeb53],
    "shippingbox": ["package", 0xeb29],
    "shippingbox.fill": ["package", 0xeb29],
    "sidebar.leading": ["layout-sidebar-left", 0xebf3],
    "sidebar.left": ["layout-sidebar-left", 0xebf3],
    "sidebar.right": ["layout-sidebar-right", 0xebf4],
    "sidebar.trailing": ["layout-sidebar-right", 0xebf4],
    "slider.horizontal.3": ["settings", 0xeb52],
    "sparkle": ["sparkle", 0xec10],
    "sparkles": ["sparkle", 0xec10],
    "speaker.slash": ["mute", 0xeb24],
    "speaker.slash.fill": ["mute", 0xeb24],
    "speaker.wave.2": ["unmute", 0xeb75],
    "speaker.wave.2.fill": ["unmute", 0xeb75],
    "speaker.wave.3": ["unmute", 0xeb75],
    "speaker.wave.3.fill": ["unmute", 0xeb75],
    "speedometer": ["dashboard", 0xeacd],
    "square.2.layers.3d": ["layers", 0xebd2],
    "square.3.layers.3d": ["layers", 0xebd2],
    "square.and.arrow.down": ["repo-clone", 0xeb3e],
    "square.and.arrow.down.fill": ["save", 0xeb4b],
    "square.and.arrow.up": ["share", 0xec25],
    "square.and.arrow.up.fill": ["share", 0xec25],
    "square.and.pencil": ["edit", 0xea73],
    "square.fill": ["primitive-square", 0xea72],
    "square.grid.2x2": ["editor-layout", 0xeae3],
    "square.on.square": ["copy", 0xebcc],
    "square.stack.3d.up": ["layers", 0xebd2],
    "star": ["star-empty", 0xea6a],
    "star.fill": ["star-full", 0xeb59],
    "star.leadinghalf.filled": ["star-half", 0xeb5a],
    "stethoscope": ["pulse", 0xeb31],
    "stop": ["debug-stop", 0xead7],
    "stop.circle": ["stop-circle", 0xeba5],
    "stop.fill": ["debug-stop", 0xead7],
    "stopwatch": ["watch", 0xeb7c],
    "sun.max": ["color-mode", 0xeac6],
    "tablecells": ["table", 0xebb7],
    "tag": ["tag", 0xea66],
    "tag.fill": ["tag", 0xea66],
    "target": ["target", 0xebf8],
    "terminal": ["terminal", 0xea85],
    "terminal.fill": ["terminal", 0xea85],
    "text.bubble": ["comment", 0xea6b],
    "text.magnifyingglass": ["search", 0xea6d],
    "text.quote": ["quote", 0xeb33],
    "textformat": ["case-sensitive", 0xeab1],
    "textformat.abc": ["symbol-string", 0xeb8d],
    "textformat.size": ["text-size", 0xeb69],
    "timer": ["watch", 0xeb7c],
    "trash": ["trash", 0xea81],
    "trash.fill": ["trash", 0xea81],
    "tray": ["inbox", 0xeb09],
    "tray.and.arrow.down": ["git-stash", 0xec26],
    "tray.and.arrow.up": ["git-stash-pop", 0xec28],
    "tray.fill": ["inbox", 0xeb09],
    "video": ["device-camera-video", 0xead9],
    "video.fill": ["device-camera-video", 0xead9],
    "wand.and.rays": ["wand", 0xebcf],
    "wand.and.stars": ["wand", 0xebcf],
    "waveform.path.ecg": ["pulse", 0xeb31],
    "wrench": ["wrench", 0xeb65],
    "wrench.and.screwdriver": ["tools", 0xeb6d],
    "wrench.and.screwdriver.fill": ["tools", 0xeb6d],
    "wrench.fill": ["wrench", 0xeb65],
    "xmark": ["close", 0xea76],
    "xmark.circle": ["close", 0xea76],
    "xmark.circle.fill": ["close", 0xea76],
    "xmark.octagon": ["stop", 0xea87],
    "xmark.octagon.fill": ["error", 0xea87],
    "xmark.square": ["close-all", 0xeac1],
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

const escaped = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;")

/**
 * Writes every icon of the table as one HTML page: a grid of tiles, each the glyph, the SF
 * Symbol's name and the codicon's name. Typing filters the tiles; a click copies the SF name.
 * @param {string} fontPath The path of `codicon.ttf`, for a browser that hides installed fonts
 * @returns {string}
 */
function tablePage(fontPath) {
    const tiles = Object.entries(CODICONS).map(([symbol, [name, place]]) =>
        `<button class="tile" data-name="${symbol}" data-find="${symbol} ${name}"><i>&#x${place.toString(16)};</i><b>${symbol}</b><span>${name}</span></button>`)
    const page = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Command Layer icons</title>
<style>
@font-face { font-family: "codicon"; src: local("codicon"), url("file://${escaped(encodeURI(fontPath))}"); }
:root { color-scheme: light dark; }
body { font: 13px system-ui; margin: 0; padding: 16px; }
header { position: sticky; top: 0; padding: 8px 0 12px; background: Canvas; display: flex; gap: 12px; align-items: center; }
input { font: inherit; padding: 6px 10px; width: 320px; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.tile { font: inherit; color: inherit; background: none; border: 1px solid color-mix(in srgb, CanvasText 15%, transparent); border-radius: 8px; padding: 12px 6px; display: flex; flex-direction: column; align-items: center; gap: 6px; cursor: pointer; overflow-wrap: anywhere; }
.tile:hover { background: color-mix(in srgb, CanvasText 8%, transparent); }
.tile i { font: 32px codicon; font-style: normal; }
.tile b { font-weight: 600; }
.tile span { opacity: 0.6; }
[hidden] { display: none; }
</style></head><body>
<header><input id="find" type="search" placeholder="Find an icon" autofocus><span id="said">${tiles.length} icons. The bold name is the SF Symbol to write; a click copies it.</span></header>
<main>
${tiles.join("\n")}
</main>
<script>
const tiles = [...document.querySelectorAll(".tile")]
document.getElementById("find").addEventListener("input", (event) => {
    const words = event.target.value.toLowerCase().split(" ").filter(Boolean)
    for (const tile of tiles) tile.hidden = !words.every((word) => tile.dataset.find.includes(word))
})
document.querySelector("main").addEventListener("click", (event) => {
    const tile = event.target.closest(".tile")
    if (!tile) return
    const area = document.createElement("textarea")
    area.value = tile.dataset.name
    document.body.append(area)
    area.select()
    document.execCommand("copy")
    area.remove()
    document.getElementById("said").textContent = "Copied " + tile.dataset.name
})
</script></body></html>
`
    return page
}

function plugin(cl) {
    async function showTable() {
        const path = cl.host.pages.write("icons.html", tablePage(cl.host.expand("~/Library/Fonts/codicon.ttf")))
        if (!path) { cl.alert("Could not write the icon table"); return undefined }
        return cl.executeCommand("system.open", { target: path, title: "the icon table" })
    }

    // Every icon the table knows, for a person who looks for the name to write. The codicon is
    // drawn whatever the theme; without the font the host draws the SF Symbol.
    const rows = () => Object.entries(CODICONS).map(([symbol, [name]]) => ({
        kind: "icon", id: symbol, label: symbol, description: `codicon ${name}`, keywords: [name],
        icon: { ...codicon({ symbol }), fallback: { symbol } }, command: "codicons.copyName",
    }))

    return {
        name: "codicons", displayName: "Codicons",
        description: "Draws the rows with VS Code's icons in place of Apple's SF Symbols, and lists all icons to copy a name.",
        links: { "VS Code's icons": "https://github.com/microsoft/vscode-codicons" },
        requires: { name: "the Codicon font", optional: true, installed: () => ["~/Library/Fonts", "/Library/Fonts"].some((folder) => cl.host.fs.exists(`${folder}/codicon.ttf`)), install: "brew install --cask font-codicon" },
        iconThemes: { codicons: codicon },
        commands: [{
            id: "codicons.showTable", title: "Show Icon Table", category: "Icons", icon: { symbol: "square.grid.2x2" }, run: showTable,
        }, {
            id: "codicons.copyName", title: "Copy Icon Name", category: "Icons", icon: { symbol: "doc.on.doc" }, palette: false,
            args: { icon: { kind: "icon", placeholder: "Which icon" } },
            run: async ({ icon }) => {
                const name = typeof icon === "string" ? icon : icon.id
                await cl.executeCommand("system.copy", { text: name })
                cl.alert(`Copied ${name}`)
            },
        }],
        previews: { icon: ({ icon }) => ({ icon }) },
        sources: { "codicons.icons": { mode: "list", kinds: ["icon"], pickers: ["icons"], rows } },
        pickers: [{ name: "icons", description: "The icons a plugin or a list can use. Return copies the name.", title: "Icons", prefix: "icons ", placeholder: "Find an icon by its SF Symbol or codicon name", empty: "No such icon" }],
    }
}

module.exports = Object.assign(plugin, { codicon, CODICONS, tablePage })
