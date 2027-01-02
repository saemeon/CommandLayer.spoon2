# Voice: what was tried and what is left

The plugins `voice` (listens, and runs what was named) and `fm` (a sentence becomes a command), with `lib/sentence.js` for the way from a sentence to what runs, `lib/spoken.js` for the names, the Spoon VoiceInput for the listening, and `tests/voice.test.js`.

All numbers are from sound files made with `say`, one run each; no real voice was measured.

## Tried
| Way | Result |
| --- | --- |
| `hs.voicecontrol`, fixed phrases | Hears, but matches nothing on macOS 27.2. Dropped. |
| macOS's dictation in the search field | One language only (24 of 40 right), stayed on in Hammerspoon, cannot be steered. Dropped. |
| Own listener (now the Spoon VoiceInput, Apple's Speech library), English and German at once | 32 of 40 right, 0.1 to 0.2 s. Still possible with `voice.languages`. |
| English only (owner, 2026-12-30), both of Apple's recognisers at once with their other guesses | On 32 English files 26 right, as many as before, but more of them at once by name (23 of 36 with four new sentences, none wrong). In use. |
| Names, sentences, misheard apps (`spoken.js`) | At once, no model. In use. |
| Apple's model on the Mac (`fm`) for other sentences | Whole list: 23 of 28 typed sentences, 2.4 s. The 12 best rows of the search: 13 of 28, 0.4 s. In use, asks first. |
| Word list for the recogniser (`contextualStrings`) | 2 more of 16 right with a German accent, about 1 s slower. Not used. |
| Both texts to the model | Worse (German 2 of 8). Dropped. |
| Siri with a shortcut and `say.sh` | Taken out before it was tried, as it needs `hs2`. It is `scripts/say.sh` in commit c1533f9, and its steps are in `docs/use/search.md` there. |
| Training the recogniser with our names (`SFCustomLanguageModelData`) | The system refuses to build the model from a plain program: once "Caller lacks write access to outDirectory", then no reason given. Open. |

## Answering a pick by voice
When a list opens after a spoken sentence, the listener starts by itself for up to 12 seconds. "Yes", "do it", "run it", "okay" or "go" runs it, "continue" runs it and listens for the next command, "stop" or "cancel" closes it, another sentence is the next command. In four computer voices a lone "go" was understood 0 of 4 times (heard as "no", "cool" or nothing), the others and "stop" 4 of 4. So "no" is no answer: it asks again.

"Continue" as the last word of a command ("open Safari and continue") also listens again after it.

"Watch House" gives "House" to the command with the prefix `watch ` (`plex.watch`). `voice.prefixes` lists the words that may be said so.

## Left
1. Keep what was heard and what was picked in a file, to work from real mistakes.
2. Whisper or Parakeet in place of Apple's recogniser. Whisper takes a list of words before it listens; Parakeet is faster; FluidAudio, which runs it, has own words for it (not checked here).
3. Training as above, from a signed app with a bundle.
4. One shortcut per favourite command, for the normal Siri.
5. Siri AI: a small app with `@AppIntent(.tool)`. Needs macOS 27.3, Xcode and a development signature; a tool can take a value from a list that the app gives, such as our commands (https://developer.apple.com/documentation/appintents/toolintent). Not stated: whether a free Apple ID is enough. English works, German does not.
6. macOS's Voice Control with own commands: each is made by hand.
