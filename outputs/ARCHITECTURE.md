# Architecture and milestone plan

## Repository inspection
The starting workspace contains only work/ and outputs/. No source files, Git metadata or existing implementation were found. This plan assumes a new repository. No application has been built or tested yet.

## Proposed structure
```
frontend/
  src/game/          scene, renderer, camera, collisions, movement
  src/characters/    player, dog, NPC animation
  src/voice/         recording, playback, command dispatch
  src/ui/            HUD, permissions, accessibility
  src/content/       maps, missions, dialogue schemas
backend/
  app/               FastAPI routes, services, persistence
  app/providers/     Sarvam adapter and local development adapter
  tests/
docs/
  REQUIREMENTS.md
  ARCHITECTURE.md
```
Keep source in the eventual repository root. These paths are proposed and do not exist yet.

## Runtime design
Vite serves a TypeScript Three.js client. The render loop owns visual state and collision checks. A small command dispatcher accepts validated intents such as move, stop, interact, talk, travel and dog_follow. Resolve movement against known navigable locations and stop on collision. Manual input uses the same dispatcher.

The browser records short push-to-talk clips with MediaRecorder, negotiates a supported MIME type and sends them to FastAPI. Web Audio handles playback and level feedback. Stop recording before playback and provide cancellation, timeouts and clear error states. Browser support and HTTPS or localhost are prerequisites for microphone capture.

FastAPI owns the Sarvam adapter. Integrate Saaras v4 for recognition, Bulbul v4 Flash for synthesis, Mayura for translation where needed, and Sarvam-105B for constrained dialogue interpretation and feedback. Verify current model identifiers, supported languages, payloads and availability against provider documentation before implementation. Keep calls optional where a deterministic rule suffices. Validate structured model output against an allowlisted intent schema. Never execute model-generated code or arbitrary destinations.

Suggested API boundaries
- POST /api/voice/transcribe accepts bounded audio and returns text and language hints.
- POST /api/dialogue/respond accepts text and a known encounter ID, returning validated intent, reply and optional gentle feedback.
- POST /api/voice/synthesize returns audio for approved short replies.
- GET and PUT /api/progress read and update a validated checkpoint.
- DELETE /api/progress deletes the current save.
- GET /api/health reports service readiness without secrets.

Use a session identifier and server-side ownership checks for saves. SQLite stores checkpoint, mission flags, settings and schema version. Use migrations and parameterized queries. Treat client progress as untrusted and validate against known missions. Provider timeouts and failures return actionable errors; text fallback remains available. Production requires authenticated sessions or equivalent ownership protection, TLS, restricted CORS, rate limits and secret management. Serve static frontend assets behind a reverse proxy or separate configured origin. Persist the SQLite volume and back it up. Scale beyond one writer with a database migration when needed.

## Dialogue and learning
Use authored encounter goals and known entities to ground responses. Normalize language variants and accept multiple phrasings. Return a compact intent, target ID, reply, optional recast and encouragement. Ask a short clarification when intent is uncertain. Reward attempts and successful communication, with no negative scoring. Prefer natural Hindi, with optional Tamil help and English or Marathi support. Do not let generated dialogue alter story state outside validated transitions.

## Milestones and Codex tasks

### M1 — Playable environment
Implement the Vite/TypeScript/Three.js shell, one original compact street, third-person camera, collisions and basic movement fallback. Use a placeholder avatar marker until M2. Acceptance: launch locally, traverse the street, avoid buildings and reset position. Test build, TypeScript checks and browser rendering. Report changed files, run commands and remaining limitations.

### M2 — Boy and dog
Replace the marker with original stylized characters. Add idle/walk animation, dog follow and safe spacing. Acceptance: dog follows around obstacles or recovers safely when stuck. Test movement, collision and camera behavior.

### M3 — Voice pipeline
Add FastAPI, provider adapter, bounded recording and playback, listening indicators and shared command dispatch. Start with deterministic local intents and text fallback. Integrate live Sarvam behind server credentials after verifying contracts. Acceptance: spoken or typed movement and stop commands work, denied permission and provider failure recover. Test API validation, mocked provider errors and a real provider smoke test when credentials are available.

### M4 — Language encounters
Add a grounded NPC interaction, Hindi-first replies, optional Tamil help and gentle feedback. Include one mission with validated transitions and SQLite checkpoints. Acceptance: varied imperfect requests complete the mission and reload restores it. Test paraphrases, unknown targets, save validation and fallback.

### M5 — Demo polish
Improve lighting, animation, audio cues and accessibility. Add a limited vehicle or boat encounter only after the core loop passes. Test the full demo on a supported browser, microphone permission states and hosting configuration. Document known limitations.

### M6 — Story expansion
Extend data-driven encounters and locations in small chapters. Prototype the wrecked ship, exploration and radio communication as a separate compact scene. Validate age-appropriate presentation and narrative continuity. Test chapter transitions and save migration.

## Implementation handoff
For each milestone, Codex should inspect current files first, preserve existing work, implement only the milestone, run relevant checks and record results. Review acceptance criteria against actual behavior before advancing. Record what was implemented, changed files, run instructions, tests and incomplete work. Keep provider secrets in environment variables and commit only an example configuration. Add automated tests alongside implementation.

## First implementation task
Implement M1 only. Produce a runnable frontend with a single original low-poly street and placeholder avatar. Include README commands and a build check. Verify camera, collisions and reset in a browser where available. Report actual results and blockers. Do not implement voice, story chapters or the complete city in this task.
