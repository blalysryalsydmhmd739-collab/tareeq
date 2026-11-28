const NEIGHBORHOOD_TASHKEEL_MAP: Array<[RegExp, string]> = [
  [/سموحة/g, 'سَمُوحَة'],
  [/الشاطبي/g, 'الشَّاطْبِي'],
  [/سيدي جابر/g, 'سِيدِي جَابِر'],
  [/جليم/g, 'جِلِيم'],
  [/لوران/g, 'لُورَان'],
  [/محرم بك/g, 'مُحَرَّم بَك'],
  [/ستانلي/g, 'إسْتَانْلِي'],
  [/ميامي/g, 'مَيَامِي'],
  [/المنتزه/g, 'المُنْتَزَه'],
  [/الزمالك/g, 'الزَّمَالِك'],
  [/المعادي/g, 'المَعَادِي'],
];

/**
 * Normalizes Arabic text for Web Speech API TTS:
 * - Expands distance/size abbreviations (م، كم، سم) into full spoken words.
 * - Applies targeted Tashkeel for Egyptian neighborhoods & landmarks.
 * - Adds brief pauses around Latin/English brand names.
 */
export function normalizeArabicForSpeech(text: string): string {
  let result = text;

  // Expand abbreviations into full spoken words
  result = result.replace(/(\d+(?:\.\d+)?)\s*كم(?=\s|[.,،؛:!?]|$)/g, '$1 كيلومتر');
  result = result.replace(/(\d+(?:\.\d+)?)\s*سم(?=\s|[.,،؛:!?]|$)/g, '$1 سنتيمتر');
  result = result.replace(/(\d+(?:\.\d+)?)\s*م(?=\s|[.,،؛:!?]|$)/g, '$1 متر');

  // Apply targeted Tashkeel for common neighborhoods/landmarks
  for (const [pattern, vocalized] of NEIGHBORHOOD_TASHKEEL_MAP) {
    result = result.replace(pattern, vocalized);
  }

  // Add brief natural pauses around Latin/English brand names
  result = result.replace(/\s*([A-Za-z][A-Za-z0-9&'’.-]*(?:\s+[A-Za-z0-9&'’.-]+)*)\s*/g, '، $1، ');
  result = result.replace(/^،\s*/, '').replace(/،\s*$/, '');
  result = result.replace(/،\s*،+/g, '،').replace(/\s{2,}/g, ' ').trim();

  return result;
}
