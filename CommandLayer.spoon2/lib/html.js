// A page for `webview.open`, made of text that may hold anything.

"use strict"

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (sign) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[sign])

const STYLE = `:root { color-scheme: light dark } body { margin: 18px; font: 13px/1.5 -apple-system, sans-serif }
pre { margin: 0; font: 13px/1.5 ui-monospace, monospace; white-space: pre-wrap; overflow-wrap: anywhere }
h2 { margin: 18px 0 6px; font-size: 13px } table { border-collapse: collapse; font-variant-numeric: tabular-nums }
th, td { padding: 3px 10px 3px 0; text-align: left; white-space: nowrap; max-width: 260px; overflow: hidden; text-overflow: ellipsis }
th { font-weight: 600; border-bottom: 1px solid color-mix(in srgb, CanvasText 30%, transparent) } .soft { opacity: .6 }`

/** @param {string} body HTML, with every text in it escaped */
const page = (body) => `<!DOCTYPE html><meta charset="utf-8"><style>${STYLE}</style>${body}`

/** A table of objects with the same keys. */
const table = (rows) => rows.length ? `<table><tr>${Object.keys(rows[0]).map((name) => `<th>${escapeHtml(name)}</th>`).join("")}</tr>${rows.map((row) => `<tr>${Object.values(row).map((value) => value === null ? '<td class="soft">null</td>' : `<td>${escapeHtml(typeof value === "object" ? JSON.stringify(value) : value)}</td>`).join("")}</tr>`).join("")}</table>` : ""

module.exports = { escapeHtml, page, table }
