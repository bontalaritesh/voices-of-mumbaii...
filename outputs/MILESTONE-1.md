# Milestone 1 report

## Implemented
A runnable Vite, TypeScript and Three.js street prototype with original procedural buildings, sidewalks, trees, warm lighting, a third-person camera, a placeholder avatar, collision boundaries and position reset.

## Files changed
- package.json, package-lock.json, .gitignore, README.md
- frontend/index.html, frontend/tsconfig.json
- frontend/src/main.ts, frontend/src/style.css, frontend/src/collision.ts
- tests/collision.test.mjs

## Run
From the project root, run `npm.cmd ci` then `npm.cmd run dev`. Open http://127.0.0.1:5173/. Move with WASD or arrow keys, drag to look and use Reset position.

## Verification
- Strict TypeScript check passed.
- Two collision unit tests passed.
- Production build passed.
- The initial scene rendered in Microsoft Edge. Extended interactive traversal and camera behavior were not exhaustively tested in the browser.

## Remaining
The avatar is a placeholder. The boy and dog, voice controls, NPCs, learning encounters, backend and progress storage remain for later milestones. The full game is incomplete.

## Decisions
The prototype uses procedural geometry and temporary keyboard controls to keep this milestone small and avoid external art dependencies. No paid APIs were used.
