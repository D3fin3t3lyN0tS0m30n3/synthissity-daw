# Synthissity

A SwiftUI + AudioKit iPad DAW foundation, designed for a touch-first professional studio workflow.

## First implementation
- Studio-style dark interface with Arrange, Mixer, and Keys workspaces
- Transport play/stop and tempo display
- Track lanes with track creation for audio, instrument, and drum tracks
- Mixer channel strips with per-track level controls and a master level
- AudioKit oscillator audition keyboard

## Open in Swift Playgrounds
1. Download this repository or open it from GitHub in Swift Playgrounds.
2. Open the Swift package at the repository root.
3. Allow Swift Playgrounds to resolve the AudioKit dependency.
4. Run on iPad.

## Source layout
```
Package.swift
Sources/Synthissity/
  SynthissityApp.swift
  Models.swift
  AudioEngineManager.swift
  StudioViewModel.swift
  MainStudioView.swift
  StudioViews.swift
```

This is the initial app foundation, not yet a complete Logic Pro replacement. Next milestones: real timeline clips, MIDI note editing and recording, project persistence, audio-file import, automation, effects, and offline bounce/export.
