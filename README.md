# Mumbai: Little Voices, Big Adventure

A lightweight Three.js, TypeScript and Vite browser prototype with an original flat coastal Mumbai neighborhood. FastAPI serves health and local SQLite progress endpoints.

## Setup on Windows

From the project root, use Node.js 22.12 or newer and Python 3.11 or newer.

```powershell
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Keep an existing .env file if present. Add your Sarvam key locally to SARVAM_API_KEY in .env and keep MOCK_MODE=false. Restart the backend after editing. The key is never needed in frontend configuration.

## Run

Terminal 1, from the project root

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2, from the project root

```powershell
npm.cmd run dev
```

Open http://127.0.0.1:5173/ and select Begin. The backend indicator reports the live API connection. API documentation is at http://127.0.0.1:8000/docs.

## Controls

Walk with WASD or arrow keys, click a walkable point to move there, drag horizontally to turn, and press Space to jump. Touch devices have a virtual stick and Jump button. Reset returns the player and dog to the start.

## Checks

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
Set-Location backend
..\.venv\Scripts\python.exe -m unittest discover -s tests
Set-Location ..
```

## Architecture

- frontend/src/game handles movement, camera and collision.
- frontend/src/world builds the flat coastal town, railway, playground, dock and boats. Static geometry is batched by material.
- frontend/src/characters contains the avatar and dog follower. vehicles contains the parked rickshaw.
- frontend/src/audio and voice handle push-to-talk, playback, language help and local game actions. frontend/src/ui handles backend status.
- backend/app contains API routes, configuration, models, SQLite storage and the Sarvam SDK adapter.

Vite proxies /api to BACKEND_URL in development. For deployment, serve frontend/dist and proxy /api to Uvicorn under the same origin. Persist the database path. The progress API currently uses one local demo save and is not a multi-user save system.

## Current limits

The avatar and dog are procedural prototypes. Voice integration requires a valid key and live verification. The market interaction is a small playable slice. Vehicles and railway elements are scenery. The tsunami chapter and broader story are planned. The visual direction is original and uses no reference-game assets or code.

## Sarvam voice integration

Click Speak to start a short recording. Recording stops on silence, the clip limit, or Stop. Cancel discards it. Text input is an accessibility fallback. Enable spoken replies to request synthesized NPC dialogue. Language help calls the provider only when selected. Navigation and dog commands are resolved locally.

The backend uses Saaras v4 for transcription, Bulbul v4 Flash for speech, Mayura v1 for translation and Sarvam-105B for open-ended dialogue or same-language corrections. Set MOCK_MODE=true for simulated local testing with no provider calls or generated audio. The development usage dashboard is at http://127.0.0.1:5173/usage.html . It counts provider attempts, durations, characters, tokens and errors. Estimates use configurable chat rates and documented unit prices, exclude tax and may differ from billing. Cache and rate limits are per backend process.

### Live verification

The opt-in test makes four small billable requests. Configure the key locally first, set MOCK_MODE=false, then run from the project root

```powershell
Set-Location backend
$env:RUN_SARVAM_LIVE_TESTS="1"
..\.venv\Scripts\python.exe -m unittest discover -s tests -p test_sarvam_live.py
Remove-Item Env:RUN_SARVAM_LIVE_TESTS
Set-Location ..
```

Without a key and explicit opt-in the live test is skipped. Ordinary tests use mocked SDK responses and do not spend credits. Official references: [models](https://docs.sarvam.ai/api/api-guides-tutorials/models), [SDK](https://docs.sarvam.ai/api/getting-started/sdks), [chat](https://docs.sarvam.ai/api/token-factory/chat-completions), [pricing](https://docs.sarvam.ai/api/getting-started/pricing).
