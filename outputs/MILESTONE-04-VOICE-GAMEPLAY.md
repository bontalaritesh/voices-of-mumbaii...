# Milestone 04 · Voice-first gameplay

## Implemented

- Local intent recognition for movement, landmark navigation, directions, NPCs, help, Bruno and auto rides. English, Hindi, Tamil and Marathi examples and some romanized forms are supported.
- Obstacle-aware paths to the home, school, tea stall, station, beach and playground. A ball is present at the playground. Bruno can wait, follow or search for it.
- An auto boards the player, travels to a road stop and lets the player walk to the destination. Saying “take an auto” boards first and allows a destination to be spoken afterward.
- Explicit IDLE, LISTENING, TRANSCRIBING, UNDERSTANDING, RESPONDING and SPEAKING phases. Speech can be interrupted, replayed, or retried after an unsuccessful transcription. Silence is discarded before upload.
- Push-to-talk, microphone permission guidance, optional typed commands and optional spoken replies. Predictable commands use local logic. Open-ended dialogue uses Sarvam-105B.

## Files

Backend intent and dialogue services, voice models, and intent/route tests. Frontend navigation, landmarks, game actions, world landmarks, voice session and controls, HTML and CSS were updated.

## Run

From the project root, start the backend in one terminal and the frontend in another.

    Set-Location backend
    ..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

    npm.cmd run dev

Open http://127.0.0.1:5173/ and select Begin, then Speak. Microphone access requires browser permission. Turn off Speak replies to avoid synthesis charges for replies. Usage is shown at /usage.html.

## Verification and limits

Frontend tests and build pass. Backend tests cover command variants and verify local commands do not call the provider. The browser was checked with a typed movement command and the voice interface. A physical microphone and speaker session was not tested in this milestone. The existing live Sarvam integration was previously verified separately.

Intent recognition is rule-based and cannot understand every phrasing. The world remains a small prototype. Auto rides and NPC conversations are limited to the current neighborhood. Speech detection uses an audio energy threshold, so nearby voices or loud noise can affect detection.
