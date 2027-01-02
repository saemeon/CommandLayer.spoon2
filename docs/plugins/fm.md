<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Do What I Say

Runs the command that you describe in your own words, such as make it darker. Apple's language model on this Mac finds it. You see the command before it runs. Nothing leaves this Mac.

[AI](../plugins/README.md#ai), [The Launcher](../plugins/README.md#the-launcher) · [Source](../../CommandLayer.spoon2/plugins/fm.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Do%20What%20I%20Say%3A%20)

## Before you start

- This plugin is off at first. [Switch it on](../using.md#plugins-that-are-off).
- It needs Apple's language model: It comes with macOS 27 and needs Apple Intelligence. Accept its terms once with sudo fm license.

<!-- Written by hand from here on. -->

**Do What I Say** takes a sentence that names no command, such as "make it darker". Words that several names have, such as "screen", open the search. Apple's language model on this Mac picks the command, and nothing is sent anywhere. It needs macOS 27 with Apple Intelligence. Accept its terms once with `sudo fm license`, and switch the plugin Apple's Language Model on. Then voice passes such sentences on. You can also pick "Do What I Say" and type the sentence.

You see what was picked before it runs. Press return, or say it as above. `"fm.askFirst": false` runs it at once.

<!-- Written by hand up to here. -->

## Commands

| Command | Id |
| --- | --- |
| Do What I Say | `fm.run` |
| Find What a Sentence Means | `fm.match` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `fm.askFirst` | `true` | Show what the model picked and wait for return. A name you say exactly runs at once. |

## What leaves this Mac

Nothing. Apple's language model on this Mac does the work.

## More like this

[AI](ai.md) · [ChatGPT](chatgpt.md) · [Claude](claude.md) · [Gemini](gemini.md) · [Perplexity](perplexity.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- `fm.run` with `{ text }`, a sentence in any words; the matcher `fm.match` with `{ text }`.

<!-- Written by hand up to here. -->
