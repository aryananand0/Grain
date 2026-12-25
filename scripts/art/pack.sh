#!/bin/sh
# Shrinks one rendered portrait for the app: pack.sh in.webp out.webp (needs libwebp's dwebp and cwebp)
t=$(mktemp); q=76; case "$1" in *-parts*) q=60;; esac
dwebp -quiet "$1" -o "$t" && cwebp -quiet -m 6 -q $q -alpha_q 85 "$t" -o "$2"; rm -f "$t"
