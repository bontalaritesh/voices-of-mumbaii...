# Reference-inspired browser update

## Implemented
Replaced the flat street prototype with an original spherical miniature town. Added curved roads, colorful buildings, balconies, trees, parked rickshaws, a title screen, a follow camera, jumping, click-to-walk and touch controls.

## Changed files
frontend/index.html, frontend/src/main.ts, frontend/src/style.css, frontend/src/collision.ts, tests/collision.test.mjs and README.md.

## Run
From the project root run `npm.cmd run dev`, open http://127.0.0.1:5173/ and select Begin. Use WASD or arrows, click ground to walk, drag to turn and press Space to jump.

## Verification
TypeScript checks, two collision tests and the production build passed. The title screen and follow camera were visually inspected in the browser. Mobile touch and extended traversal remain unverified.

## Limits
The world and artwork are original interpretations of the reference. The protagonist is still a placeholder. Dog, voice, NPC missions and backend remain incomplete. No paid APIs were used.
