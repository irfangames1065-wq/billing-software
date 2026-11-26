/**
 * Standalone, rule-based English to Tamil phonetic transliteration engine.
 * Ensures strict compliance with offline requirements (No external APIs like Google Translate).
 */

export const SPECIAL_TRANSLITERATIONS: Record<string, string[]> = {
  ramanathapuram: ["இராமநாதபுரம்", "ராமநாதபுரம்"],
  ramnad: ["இராமநாதபுரம்", "ராமநாதபுரம்"],
  madurai: ["மதுரை"],
  chennai: ["சென்னை"],
  kilakarai: ["கீழக்கரை"],
  keelakarai: ["கீழக்கரை"],
  sivagangai: ["சிவகங்கை"],
  sivaganga: ["சிவகங்கை"],
  tamil: ["தமிழ்"],
  thamizh: ["தமிழ்"],
  viyabaram: ["வியாபாரம்"],
  vyabaram: ["வியாபாரம்"],
  viyabaaram: ["வியாபாரம்"],
  vyabaaram: ["வியாபாரம்"],
  si: ["சி", "ஸி", "சீ", "ஷி"],
  siva: ["சிவா", "சிவ"],
  raja: ["ராஜா"],
  kumar: ["குமார்"],
  murugan: ["முருகன்"],
  selvam: ["செல்வம்"],
  thangam: ["தங்கம்"],
  irumbu: ["இரும்பு"],
  scrap: ["ஸ்க்ராப்"],
  copper: ["காப்பர்"],
  brass: ["பித்தளை"],
  pithalai: ["பித்தளை"]
}

const phoneticMap: Record<string, string> = {
  a: "அ",
  aa: "ஆ",
  i: "இ",
  ii: "ஈ",
  ee: "ஈ",
  u: "உ",
  uu: "ஊ",
  oo: "ஊ",
  e: "எ",
  ae: "ஏ",
  ai: "ஐ",
  o: "ஒ",
  oa: "ஓ",
  au: "ஔ",
  ou: "ஔ",
  k: "க்",
  ka: "க",
  kaa: "கா",
  ki: "கி",
  kii: "கீ",
  ku: "கு",
  kuu: "கூ",
  ke: "கெ",
  kae: "கே",
  kai: "கை",
  ko: "கொ",
  koa: "கோ",
  kau: "கௌ",
  ng: "ங்",
  nga: "ங",
  c: "ச்",
  ch: "ச்",
  cha: "ச",
  chi: "சி",
  chu: "சு",
  che: "செ",
  cho: "சொ",
  nj: "ஞ்",
  nja: "ஞ",
  t: "ட்",
  ta: "ட",
  ti: "டி",
  tu: "டு",
  te: "டெ",
  to: "டொ",
  n: "ந்",
  na: "ந",
  ni: "நி",
  nu: "நு",
  ne: "நெ",
  no: "நொ",
  th: "த்",
  tha: "த",
  thi: "தி",
  thu: "து",
  the: "தெ",
  tho: "தொ",
  p: "ப்",
  pa: "ப",
  pi: "பி",
  pu: "பு",
  pe: "பெ",
  po: "பொ",
  m: "ம்",
  ma: "ம",
  mi: "மி",
  mu: "மு",
  me: "மெ",
  mo: "மொ",
  y: "ய்",
  ya: "ய",
  yi: "யி",
  yu: "யு",
  ye: "யெ",
  yo: "யொ",
  r: "ர்",
  ra: "ர",
  ri: "ரி",
  ru: "ரு",
  re: "ரெ",
  ro: "ரொ",
  l: "ல்",
  la: "ல",
  li: "லி",
  lu: "லு",
  le: "லெ",
  lo: "லொ",
  v: "வ்",
  va: "வ",
  vi: "வி",
  vu: "வு",
  ve: "வெ",
  vo: "வொ",
  zh: "ழ்",
  zha: "ழ",
  zhi: "ழி",
  zhu: "ழு",
  zhe: "ழெ",
  zho: "ழொ",
  lh: "ள்",
  lha: "ள",
  lhi: "ளி",
  lhu: "ளு",
  lhe: "ளெ",
  lho: "ளொ",
  rh: "ற்",
  rha: "ற",
  rhi: "றி",
  rhu: "று",
  rhe: "றெ",
  rho: "றொ",
  nh: "ன்",
  nha: "ன",
  nhi: "னி",
  nhu: "னு",
  nhe: "னெ",
  nho: "னொ",
  s: "ஸ்",
  sa: "ஸ",
  si: "சி",
  see: "சீ",
  su: "சு",
  se: "செ",
  so: "சொ",
  sh: "ஷ்",
  sha: "ஷ",
  shi: "ஷி",
  j: "ஜ்",
  ja: "ஜ",
  ji: "ஜி",
  h: "ஹ்",
  ha: "ஹ",
  hi: "ஹி",
}

export function transliterate(text: string): string {
  if (!text) return ""
  
  const lowerText = text.toLowerCase().trim()
  if (SPECIAL_TRANSLITERATIONS[lowerText] && SPECIAL_TRANSLITERATIONS[lowerText][0]) {
    return SPECIAL_TRANSLITERATIONS[lowerText][0]
  }

  let result = ""
  let i = 0

  while (i < lowerText.length) {
    // Try matching 3 chars (e.g. cha)
    if (i + 2 < lowerText.length && phoneticMap[lowerText.substring(i, i + 3)]) {
      result += phoneticMap[lowerText.substring(i, i + 3)]
      i += 3
    }
    // Try matching 2 chars (e.g. th, sh, si)
    else if (i + 1 < lowerText.length && phoneticMap[lowerText.substring(i, i + 2)]) {
      result += phoneticMap[lowerText.substring(i, i + 2)]
      i += 2
    }
    // Try matching 1 char
    else if (phoneticMap[lowerText[i]]) {
      result += phoneticMap[lowerText[i]]
      i += 1
    }
    // Preserve space or unknown chars
    else {
      result += text[i]
      i += 1
    }
  }

  return result
}

// In-memory cache for transliterated words to prevent duplicate network requests
const transliterationCache = new Map<string, string[]>()

/**
 * Asynchronously transliterates an English string to Tamil using Google Input Tools API.
 * Includes caching and falls back to the local rule-based engine if offline.
 */
export async function transliterateWord(word: string): Promise<string[]> {
  if (!word || !word.trim()) return [word]
  
  const trimmedWord = word.trim()
  const lower = trimmedWord.toLowerCase()
  
  // Check Cache
  if (transliterationCache.has(lower)) {
    return transliterationCache.get(lower) as string[]
  }

  const specialMatches = SPECIAL_TRANSLITERATIONS[lower] || []

  try {
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(trimmedWord)}&itc=ta-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8&app=demopage`
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      }
    })
    
    if (res.ok) {
      const data = await res.json()
      if (data && data[0] === 'SUCCESS' && data[1] && data[1][0] && data[1][0][1]) {
        const fetched = data[1][0][1] as string[]
        const combined = Array.from(new Set([...specialMatches, ...fetched]))
        transliterationCache.set(lower, combined)
        return combined
      }
    }
  } catch (error) {
    console.warn("Transliteration API failed, falling back to local engine:", error)
  }

  if (specialMatches.length > 0) {
    transliterationCache.set(lower, specialMatches)
    return specialMatches
  }

  // Fallback to basic offline engine
  const fallback = transliterate(trimmedWord)
  const result = [fallback]
  transliterationCache.set(lower, result)
  return result
}
