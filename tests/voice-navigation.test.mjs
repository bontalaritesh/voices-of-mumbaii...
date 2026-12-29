import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath, clearSegment } from '../frontend/src/game/navigation.ts';
import { landmarks, roadStops } from '../frontend/src/game/landmarks.ts';
import { VoiceSession } from '../frontend/src/voice/session.ts';

test('voice session follows speech phases and can be interrupted', () => {
  const session=new VoiceSession();
  assert.equal(session.transition('RESPONDING'),false);
  for (const phase of ['LISTENING','TRANSCRIBING','UNDERSTANDING','RESPONDING','SPEAKING','IDLE'])
    assert.equal(session.transition(phase),true,phase);
  assert.equal(session.transition('LISTENING'),true);
  assert.equal(session.transition('IDLE'),true);
});

test('navigation routes around buildings without crossing them', () => {
  const obstacles=[{x:0,z:0,w:2,d:2}];
  const start=[-3,0], end=[3,0];
  assert.equal(clearSegment(start,end,obstacles),false);
  const path=findPath(start,end,obstacles);
  assert.ok(path.length>1);
  let previous=start;
  for (const point of path) {
    assert.equal(clearSegment(previous,point,obstacles),true);
    previous=point;
  }
  assert.deepEqual(previous,end);
  assert.deepEqual(findPath(start,[0,0],obstacles),[]);
});

test('landmarks and auto stops are reachable around town buildings', () => {
  const obstacles=[
    [-11.9,-5.4,6,2.1],[-.1,-5.35,4.8,2.1],[5.3,-5.25,3.2,2],
    [-13.4,-2.45,2.5,1.55],[-9.9,-2.45,2.7,1.55],[-6.6,-2.5,2.2,1.45],
    [-12.3,3.3,3,1.9],[-8.4,3.3,3.2,1.9],[-1,3.25,3.2,1.9],
    [3.1,3.3,3,1.9],[6.6,3.3,2.3,1.7]
  ].map(([x,z,w,d])=>({x,z,w,d}));
  for (const [name,point] of Object.entries({...landmarks,...roadStops}))
    assert.ok(findPath([-4.1,-.4],point,obstacles).length,name);
});
