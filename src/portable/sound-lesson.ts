export type SoundWord = {
  word: string;
  es: string;
  mark?: string;
  ipa?: string;
  src: string;
  recorded: boolean;
};

export type SoundPhrase = {
  id: string;
  sound: string;
  text: string;
  es: string;
  src: string;
  recorded?: boolean;
  words: { text: string; start: number; end: number }[];
};

export type SoundCard = {
  id: string;
  ipa: string;
  example: string;
};

export type SoundLesson = SoundCard & {
  description: string;
  words: SoundWord[];
  phrases: SoundPhrase[];
  contrasts: SoundWord[][];
  siblings: SoundCard[];
  cue?: { en: string; es: string };
  practice?: string;
  source?: string;
  sourceLink?: string;
};


export const pronunciationIndex = '/celia-phonetics';
export const originalA = { cat: 'æ', car: 'ɑː', cup: 'ʌ' } as const;

export function soundLessonPath(id: string) {
  return pronunciationIndex + '/sounds/' + encodeURIComponent(id) + '/';
}
