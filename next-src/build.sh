#!/bin/sh
# builds everything: the game (into ../next) and the front door (into .. and ../front). Run from next-src
set -e; npx vite build; npx vite build --config front/vite.config.js
