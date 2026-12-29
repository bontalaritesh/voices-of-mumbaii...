# Milestone 05 · Interactive language learning

## Implemented

- Optional conversation learning moments show the original sentence, interpreted meaning, a natural Hindi example and a Tamil explanation.
- A local phrase library covers directions, greetings, asking questions, explaining problems, sentence formation, social confidence, storytelling, and environmental vocabulary.
- Listen to Hindi examples through Bulbul, practise aloud with the existing microphone, try a written sentence, or answer a listening question. Speech feedback checks recognized meaning and does not assess pronunciation accuracy.
- Local examples require no model request. Open-ended dialogue can include a learning example in its existing Sarvam-105B response. Translation is available on demand through the existing language-assist endpoint.
- SQLite stores activity counts, encountered words, the market introduction completion and a simple adaptive practice level. The existing save remains intact.

## Files

Added backend learning models, service, store, routes and tests. Updated voice dialogue, progress integration, frontend voice controls, learning UI and styles.

## Run

From the project root, start the backend in one terminal.

    Set-Location backend
    ..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

Start the frontend in another terminal.

    npm.cmd run dev

Open http://127.0.0.1:5173/ and select Begin. Use Learning moment after a command or Practice & words for the library.

## Tests and limits

The production build, TypeScript checks and backend tests passed. The browser displayed the “Main station jaana” example with its Hindi expression and Tamil explanation. Live speech and pronunciation were not tested in this milestone. The opt-in live provider test was skipped.

Practice levels are simple activity-based suggestions. Counts describe in-game activity and are not a validated language assessment. The current save and learning records are shared by the local demo slot. The only tracked chapter is the market introduction.
