// A few emoji, in place of the files of macOS.

"use strict"

const EMOJI = {
    "😀": ["grinning face", "happy smile"], "😂": ["face with tears of joy", "lol funny"], "🤣": ["rolling on the floor laughing", "lol rofl"], "😅": ["grinning face with sweat", "phew"],
    "🙂": ["slightly smiling face", "smile"], "😍": ["smiling face with heart-shaped eyes", "love"], "🤔": ["thinking face", "hmm"], "👍": ["thumbs up", "yes good"],
    "👋": ["waving hand", "hello bye"], "🎉": ["party popper", "congrats party"], "🎂": ["birthday cake", "party"], "🥳": ["face with party horn", "congrats party"],
    "🐝": ["honeybee", "honey"], "🍎": ["red apple", "fruit"], "☕": ["hot beverage", "coffee"], "🚀": ["rocket", "launch"], "🏆": ["trophy", "congrats win"], "💡": ["light bulb", "idea"],
}
const all = Object.entries(EMOJI)
const files = {
    "AppleName.strings": JSON.stringify(Object.fromEntries(all.map(([emoji, [name]]) => [emoji, name]))),
    "document_index.plist": JSON.stringify(Object.fromEntries(all.map(([, [, words]], index) => [index + 1, Object.fromEntries(words.split(" ").map((word) => [word, { w: 5 }]))]))),
    "emojimeta.dat": `${all.map(([emoji]) => emoji).join("\n")}\n`,
}

module.exports = { answers: (command, args) => ({ stdout: files[args.at(-1).split("/").at(-1)] ?? "" }) }
