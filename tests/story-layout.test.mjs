import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findPath } from '../frontend/src/game/navigation.ts';
import { isWalkable } from '../frontend/src/game/collision.ts';

const chapters=JSON.parse(readFileSync(new URL('../shared/story.json',import.meta.url),'utf8'));
test('eight ordered chapters contain valid playable objectives',()=>{
  assert.equal(chapters.length,8);
  const ids=new Set();
  for (const chapter of chapters) for (const step of chapter.steps) {
    assert.ok(!ids.has(step.id),step.id); ids.add(step.id);
    assert.ok(['home','town','school','cinematic','ship'].includes(step.scene));
    assert.ok(['interact','speak','ride','ride_arrival','dog','visit','cinematic','listen'].includes(step.kind));
    if (step.kind==='speak') assert.ok(step.terms.length>0);
  }
});
test('story objectives are reachable in their scene',()=>{
  const obstacles=[
    [-11.9,-5.4,6,2.1],[-.1,-5.35,4.8,2.1],[5.3,-5.25,3.2,2],
    [-13.4,-2.45,2.5,1.55],[-9.9,-2.45,2.7,1.55],[-6.6,-2.5,2.2,1.45],
    [-12.3,3.3,3,1.9],[-8.4,3.3,3.2,1.9],[-1,3.25,3.2,1.9],
    [3.1,3.3,3,1.9],[6.6,3.3,2.3,1.7]
  ].map(([x,z,w,d])=>({x,z,w,d}));
  const room=(x,z)=>x>=-7.5 && x<=7.5 && z>=-3.5 && z<=3.5;
  for (const chapter of chapters) for (const step of chapter.steps) {
    if (step.kind==='cinematic') continue;
    const town=step.scene==='town';
    assert.ok(findPath(town?[-4.1,-.4]:[0,2.5],step.at,town?obstacles:[],
      town?isWalkable:room).length,step.id);
  }
});
