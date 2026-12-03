# ToonCraft Studio

An original, mobile-first **2D Cartoon & Video Editing Studio** built with React, TypeScript, Vite, and HTML5 Canvas. Designed for Android touchscreens and desktop browsers, ready to grow into a full cross-platform web app.

## Features

- **2D Scene Canvas & Layers:** Interactive stage with pointer drag, resize, rotation, flip, opacity, lock/hide, and z-index layer ordering.
- **Original Vector Library & Custom Assets:** Built-in cartoon characters (with customizable expressions/poses and idle/talking animation), props, stickers, and scene backgrounds, plus local image upload.
- **Timeline & Keyframe Animation:** Per-layer keyframes (`x`, `y`, `scale`, `rotation`, `opacity`) with Linear and Ease-In-Out interpolation, multi-scene sequencing, playback speed, and scrubbing.
- **Text, Speech Bubbles & Stickers:** Comic speech bubbles (round, thought cloud, shout burst) and stylized captions with editable fonts, colors, and tail directions.
- **Audio, Voiceover & SFX Track:** Record live microphone voiceovers, import local audio files, or add synthesized Web Audio sound effects with per-clip timing and volume control.
- **Export & Project Persistence:** Auto-save to `localStorage`, `.tooncraft.json` project export/import, PNG frame snapshot, and client-side WebM video rendering via `MediaRecorder` + `captureStream`.

## Development

```bash
pnpm install
pnpm dev
pnpm test
pnpm build
```
