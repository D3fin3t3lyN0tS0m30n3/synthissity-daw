# Synthissity DAW

A touch-first, iPad-friendly browser DAW built with the Web Audio API. This repository is dependency-free and can be served as a static site or deployed with GitHub Pages.

## MVP features

- Arrangement timeline with bar ruler, playhead and draggable MIDI/audio regions
- Piano-roll editor with a 16-step note grid
- Built-in synth, bass, pad and synthesized drum voices
- Track volume, pan, mute, solo, low-pass filter, delay and reverb
- Audio file import and microphone recording (requires HTTPS and permission)
- Transport, tempo, metronome and 4-bar loop playback
- Local project autosave in browser local storage
- Imported audio and recorded takes stored locally in IndexedDB
- Stereo WAV mixdown using OfflineAudioContext
- PWA manifest and basic offline shell caching

## Run locally

No build step or package manager is required. Serve this folder from a local HTTP server; microphone access and service workers require localhost or HTTPS.

With Python installed:

    python3 -m http.server 8000

Then open http://localhost:8000.

## Deploy on GitHub Pages

The workflow in .github/workflows/pages.yml deploys the static app whenever code is pushed to the main branch. In the repository settings, choose Pages > Build and deployment > Source > GitHub Actions if it is not already selected.

## iPad

Open the published Pages URL in Safari, preferably in landscape orientation. Tap Play or a note once to activate Web Audio. Use Share > Add to Home Screen to add the web app to the Home Screen.

## Platform note

This repository is a browser-based DAW. It uses the Web Audio API and browser microphone APIs. It does **not** contain native AudioKit, AUv3 hosting, CoreAudio device routing, or App Store signing. Native AUv3 support requires a separate native iPadOS application and Apple's Xcode toolchain.

## Data and privacy

Project metadata is stored in this browser's local storage. Imported audio and recordings are stored locally in IndexedDB. The app does not upload project audio to a server. Clearing Safari website data can remove local projects and audio assets; export your mix to WAV for a separate backup.

## Status

Early MVP. Browser and device behavior should be tested on the target iPad and Safari version before relying on it for a live session.

## WARNING


This is Nightly release 0.01 . Please be cautious as this is not intended for use on a normal iPad and should be tested first.
