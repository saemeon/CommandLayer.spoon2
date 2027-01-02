<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Voice

Runs a command that you say, or writes what you dictate into the app in front. Hold ctrl+alt+v, speak and let go; escape stops it. Give Dictate a key of its own. Needs the Spoon VoiceInput and the microphone. Your voice stays on this Mac.

[The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/voice.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Voice%3A%20)

## Before you start

- Load the Spoon [VoiceInput](../spoons/VoiceInput.md) first.
- Allow [Control of Other Apps](../using.md#permissions) to paste what you dictate.
- Allow [Microphone](../using.md#permissions) to hear you.

<!-- Written by hand from here on. -->

Say a command instead of typing it. This is an experiment. The Spoon [VoiceInput](https://github.com/saemeon/Spoons2#voiceinput) listens: [load it](../configuration.md#other-spoons) in your `init.js` first. It needs macOS 26 and Apple's command line tools (`xcode-select --install`). Your voice stays on this Mac. The key is `ctrl+alt+v`, in every app. Change it, and everything else about voice, in the settings window under **Voice**, which is there once the Spoon is loaded.

Tap the key and speak: it sends when you stop. Or hold it, speak and let go. Escape stops it. The first time it builds a small program, which takes some seconds, and macOS asks for the microphone.

| You say | What happens |
| --- | --- |
| "dark mode", "open Safari, please" | The command or app with that name runs. |
| "project wiki", "open the wiki project" | The project wiki opens. The word says which list is meant, first or last. |
| "Reddit tab", "music folder", "Notes app" | The same for an open tab, a folder zoxide knows, and an app. |
| "close Spotify", "hide Safari" | The command for the app that you named. Quit asks first. |
| "put this window on the left" | Window: Left Half runs. "It" and "this" are the window in front. |
| "open Safari and continue" | Safari opens, and it listens for the next command. |
| "watch House" | A command with a prefix gets the rest, here the one of Plex. `voice.prefixes` lists the prefixes that you can say. |

When several rows of that list fit, they are shown. `voice.lists` has these words, each with its list, so you can add one: `"bookmark": "browser.bookmarks"`. It replaces the shipped words, so keep those you use.

A word that is heard wrongly again and again becomes a search word of the right command or app: `cmd+k`, "Add Search Words…". For a row of a list, such as a project, it helps only when you type. When nothing fits, the search opens with what you said, without words such as "could you please".

While a list is open after you spoke, it listens for your pick for some seconds:

| You say | What happens |
| --- | --- |
| "two", "number two", "the second one" | The second row runs. |
| "yes" | The highlighted row runs. |
| "continue" | The highlighted row runs, and it listens for the next command. |
| "stop", "cancel", "wrong" | The list closes. |
| "no" | Nothing, because "go" is often heard as "no". It listens again. |
| anything else | It is taken as the next command. |

What you mean is found by matchers, one after the other: a name, a row of a list, a prefix with a text, then Apple's language model. `voice.matchers` has their order. A [plugin](../writing-plugins.md#a-matcher-for-what-you-say) can add one.

`voice.languages` has the languages you speak, `en_US` at first. Each must be a language of Dictation in System Settings, Keyboard. `voice.silence` is how long you are quiet until it sends.

## Dictate

"Dictate" writes what you say into the app in front, in place of running it. Give it a key, which works like that of "Speak a Command":

```json
{ "key": "ctrl+alt+d", "global": true, "command": "voice.dictate" }
```

It waits twice as long for you to go on, and stops after five minutes. The text is pasted at the end, so it stays on the clipboard.

These are off at first, and need VoiceInput 0.3 or newer. They are in the settings window under Voice, or in `settings.json`:

```json
"voice.words": ["Zotero", "Typst"],
"voice.replace": { "cordo": "Quarto" },
"voice.cleanUp": true,
"voice.mute": true
```

- `voice.words`: names and terms that it should know, 100 at most. Short ones work best.
- `voice.replace`: what it hears and what it writes for it. It looks for whole words, and capitals do not matter.
- `voice.cleanUp`: filler words go, and Apple's language model on this Mac corrects spelling and punctuation. The text comes about a second later. It needs macOS 27 with Apple Intelligence, and its terms accepted once with `sudo fm license`. If the model fails, only the filler words go, and you read why. Read the result: a model can make mistakes.
- `voice.mute`: the sound of the Mac is off while it listens.

After an update of VoiceInput, the first press of the key builds its small program again.

macOS has a dictation of its own, "Start Dictation", which shows the words while you speak.

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Dictate | Writes what you say into the app in front. | `voice.dictate` |
| Find a Name in What Was Said |  | `voice.matchName` |
| Find a Prefix in What Was Said |  | `voice.matchPrefix` |
| Find a Row of a List in What Was Said |  | `voice.matchList` |
| Speak a Command | Listens, and runs what you say. | `voice.search` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `voice.cleanUp` | `false` | Takes filler words out of what you dictate, and corrects spelling and punctuation with Apple's language model on this Mac. The text comes about a second later. Needs macOS 27 with Apple Intelligence. |
| `voice.languages` | `["en_US"]` | The languages you speak, such as en_US and de_CH. All are listened for at once. Each must be a language of Dictation in System Settings, Keyboard. |
| `voice.lists` | a list | The lists whose rows you can say, each with the word that stands for it, such as in project wiki. It can come first or last. |
| `voice.matchers` | a list | The commands that find what you meant, asked in this order until one finds something: a name, a row of a list such as a project, a prefix with a text, and Apple's language model if it is switched on. When none does, the search opens. |
| `voice.mute` | `false` | Turns the sound of the Mac off while Dictate listens. |
| `voice.prefixes` | `["watch"]` | The prefixes of commands that you can say before a text, such as watch of the Spoon MediaStack in “watch House”. |
| `voice.replace` |  | What Dictate hears and what it writes for it, such as Quarto for cordo. Whole words; capitals do not matter. |
| `voice.silence` | `1.2` | For how many seconds you are quiet until what you said is sent, and twice as long for Dictate. 0 waits for the key. |
| `voice.words` |  | Names and terms that Dictate should know, such as Zotero. Short ones work best. |

## What leaves this Mac

Nothing. Your voice stays on this Mac.

## More like this

[Aliases](aliases.md) · [Ambient Context](ambient.md) · [Codicons](codicons.md) · [Context](context.md) · [Developer Tools](developer.md) · [Favorites](favorites.md) · [Find Spoons](findspoons.md) · [Forms](form.md) · [Hammerspoon Chooser](chooser.md) · [Help](help.md) · [Key Panel](keypanel.md) · [Launcher](workbench.md) · [Menu Bar](menubar.md) · [Other Spoons](spoons.md) · [Ranking](ranking.md) · [RichChooser](richchooser.md) · [Run Again](rerun.md) · [Secure Input](secureinput.md) · [Settings Window](settingswindow.md) · [States](states.md) · [Welcome](welcome.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `voice.search`, `voice.dictate`; the matchers `voice.matchName`, `voice.matchList`, `voice.matchPrefix` with `{ text, guesses }`.

<!-- Written by hand up to here. -->
