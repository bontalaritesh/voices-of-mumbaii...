export type VoiceState = 'IDLE'|'LISTENING'|'TRANSCRIBING'|'UNDERSTANDING'|'RESPONDING'|'SPEAKING';

const transitions: Record<VoiceState, readonly VoiceState[]> = {
  IDLE:['LISTENING','UNDERSTANDING','TRANSCRIBING','SPEAKING'],
  LISTENING:['TRANSCRIBING','IDLE'],
  TRANSCRIBING:['UNDERSTANDING','IDLE'],
  UNDERSTANDING:['RESPONDING','IDLE'],
  RESPONDING:['SPEAKING','IDLE'],
  SPEAKING:['IDLE']
};

export class VoiceSession {
  state: VoiceState='IDLE';
  transition(next: VoiceState): boolean {
    if (next===this.state) return true;
    if (!transitions[this.state].includes(next)) return false;
    this.state=next;
    return true;
  }
}
