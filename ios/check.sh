#!/bin/sh
# 1 pure logic, 2 the export file against the website's validator, 3 a Simulator build without signing.
# This is not a device build. Signing, sensors and the Lock Screen need an iPhone.
set -eu
export DEVELOPER_DIR=/Library/Developer/CommandLineTools
cd "$(dirname "$0")/.."
work=$(mktemp -d "${TMPDIR:-/tmp}/lab.XXXXXX")
trap 'rm -rf "$work"' EXIT
swiftc -module-cache-path "$work/cache" ios/Shared/Core.swift ios/Checks/main.swift -o "$work/core"
"$work/core" >"$work/export.json"
node --input-type=module -e '
import {readFileSync} from "node:fs";
import {parseHealth} from "./src/store.js";
const d=parseHealth(readFileSync(process.argv[1],"utf8"));
console.log("Website accepts the export:",Object.keys(d.metrics).join(", "),d.workouts.length,"workouts",d.pulse.length,"BPM");
' "$work/export.json"

# Xcode is needed from here: the app uses the Firebase and Google Sign-In packages.
unset DEVELOPER_DIR
xcodebuild -project ios/AthleteLab.xcodeproj -scheme AthleteLab -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "${LAB_BUILD:-$work/build}" CODE_SIGNING_ALLOWED=NO -quiet build
echo "App and widget build for the Simulator"
