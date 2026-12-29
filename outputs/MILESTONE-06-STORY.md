# Milestone 06 · Sequential story

## Implemented

The playable sequence follows Kavin and Bruno through Home, New Friends, Mumbai Explorer, School Life, The Coast, The Warning, The Tsunami and The Wrecked Ship.

The story uses marked objectives, voice or accessible interaction buttons, obstacle-aware guidance, an auto journey, a timed non-graphic wave sequence, and a separate explorable ship deck. The radio sequence requires location, damage, help and acknowledgement of the rescue instructions. The ending displays Kavin's message and moves the camera toward the horizon.

The backend owns the chapter, objective and revision in SQLite. It checks the current action, proximity and speech details before advancing. AI dialogue has no story-advance operation. Open dialogue in the warning and rescue chapters uses local responses. Hindi and Tamil story lines are available through the optional Listen control.

## Files

- shared/story.json
- backend/app/services/story_engine.py, story_lines.py
- backend/app/api/story.py and backend/app/main.py
- frontend/src/story/sets.ts, controller.ts
- frontend/src/game/createGame.ts, navigation.ts
- Frontend voice integration, HTML and styles
- Backend story tests and frontend story layout tests

## Run

From the project root, start the backend in one terminal.

    Set-Location backend
    ..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

Start the frontend in another terminal.

    npm.cmd run dev

Open http://127.0.0.1:5173/ and select Begin. Follow the marked objective, use Guide me or say “guide me”. Speak near the marker for dialogue objectives. Use Type instead if microphone access is unavailable. Listen requests synthesized audio and may use Sarvam credits.

## Verification and limits

Automated tests cover the full server-side sequence, invalid actions, stale revisions, saved progress and objective reachability. The frontend build and TypeScript checks passed. The running API returned chapter 1 correctly.

The browser automation session timed out during visual verification. The new scenes and cinematic still need a complete human playthrough, including microphone and audio playback. Progress is one local demo slot. Scene changes resume at the current scene's spawn rather than a saved position. The rescue response confirms help is coming and does not depict a completed rescue.
