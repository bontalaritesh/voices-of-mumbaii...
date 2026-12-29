export type Language = 'hi-IN' | 'ta-IN' | 'en-IN' | 'mr-IN';
export type VoiceAction = 'reply' | 'clarify' | 'stop' | 'move' | 'go_to' | 'directions' | 'dog_follow' | 'dog_wait' | 'dog_find' | 'talk' | 'identify' | 'help' | 'follow_road' | 'ride' | 'exit_vehicle' | 'complete';
export interface Dialogue {
  dialogue: string;
  action: VoiceAction;
  target: string | null;
  story_flags: string[];
  source: 'local' | 'sarvam' | 'mock';
  learning?: { understood:string; natural:string; explanation_ta:string } | null;
}
export interface VoiceGame {
  nearestLandmark(): string;
  context(): { character_id: 'tea_vendor' | 'station_guide'; scene_id: 'coastal_market' | 'station' };
  applyVoiceAction(action: VoiceAction, target?: string | null, language?: Language): string | void;
}
