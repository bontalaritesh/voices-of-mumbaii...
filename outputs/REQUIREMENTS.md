# Mumbai: Little Voices, Big Adventure

## Product requirements

### Experience
A third-person browser adventure follows a 10-year-old Tamil boy who moves to Mumbai with his parents. His dog accompanies him. He builds confidence through everyday encounters, beginning with Hindi and optionally using English and Marathi. Tamil remains available for help. The final chapter takes place aboard a tsunami-wrecked ship, where the boy and dog are the only known survivors and use a radio to seek help.

### Core requirements
- Original colorful low-poly art, warm lighting, expressive characters and recognizable Mumbai neighborhood details. Roohi is a tonal reference only. Create original assets, layouts and characters.
- Voice is the primary interface for conversation, destinations, interaction, movement and dog commands. Provide visible listening status and an accessible text and basic movement fallback.
- Accept imperfect grammar, transliteration and Tamil-influenced Hindi. Reward attempts, offer gentle optional recasts, and never shame or penalize mistakes.
- Start with one compact neighborhood and a short playable mission. Vehicles, boats and later chapters are staged extensions.
- Keep progress locally on the server in SQLite. Provide reset and clear microphone permission guidance.
- All Sarvam calls go through FastAPI. Keep credentials server-side. Treat transcripts as untrusted input.

## Scope and acceptance

A hackathon demo is complete when a player can enter the neighborhood, meet an NPC, speak a request in imperfect Hindi, receive a helpful spoken response, command the dog, finish a short mission and resume progress after reload. A text fallback must complete the same flow when microphone or provider access is unavailable. A clearly identified local development mode may use deterministic responses and browser speech synthesis if available. Label it accurately and never imply a live provider call occurred.

The first demo does not require a full city, multiplayer, photorealism, full driving physics or a finished tsunami chapter. Later milestones extend the same systems.

## Story and art rules
Use a small set of original named characters, consistent proportions and a shared palette. Build environmental storytelling through shop signs, balconies, street greenery and everyday objects. Avoid stereotypes and use culturally grounded details. Keep the disaster chapter age-appropriate, with no graphic harm. Review language and cultural details with fluent speakers before release.

## Safety and privacy
Request microphone access only after an explicit listen action. Show when recording is active and allow cancellation. Do not retain raw audio by default. Store minimal progress and consent information, avoid logging transcripts or audio, and provide deletion. For child-facing deployment, review applicable consent and data-retention requirements before collecting data. Limit recording size and duration, restrict origins and rate-limit provider calls. Never expose provider keys to the browser.
