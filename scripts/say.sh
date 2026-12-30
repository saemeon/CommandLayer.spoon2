#!/bin/sh
# Gives a sentence to the launcher, which does it: say.sh "make the window full screen".
# For a shortcut that Siri starts, see docs/using.md. Needs the plugin fm.
set -eu
[ $# -gt 0 ] || { echo 'say.sh "what to do"' >&2; exit 2; }
# jq writes the sentence as a JSON text, so nothing in it can run as a script.
/usr/bin/jq -rn --arg text "$*" '"hs.spoons.CommandLayer.executeCommand(\"fm.run\", \({ text: $text } | tojson)); \"\""' |
    "/Applications/Hammerspoon 2.app/Contents/MacOS/hs2" --no-prompt
