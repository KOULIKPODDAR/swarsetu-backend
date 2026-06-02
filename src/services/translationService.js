const axios  = require('axios');
const logger = require('../config/logger');

// Language code mapping for LibreTranslate
const LANG_MAP = {
  'en': 'en', 'hi': 'hi', 'bn': 'bn', 'ta': 'ta',
  'te': 'te', 'mr': 'mr', 'es': 'es', 'fr': 'fr',
  'de': 'de', 'zh': 'zh', 'ar': 'ar', 'ru': 'ru',
  'ja': 'ja', 'ko': 'ko', 'pt': 'pt', 'it': 'it',
  'nl': 'nl', 'pl': 'pl', 'tr': 'tr', 'vi': 'vi'
};

// Multiple free LibreTranslate servers for fallback
const SERVERS = [
  'https://libretranslate.com',
  'https://translate.argosopentech.com',
  'https://libretranslate.de',
];

class TranslationService {
  constructor() {
    this.cache = new Map();
  }

  async translate({ text, from, to }) {
    if (!text?.trim()) return text;
    if (from === to)   return text;

    // Check cache first
    const cacheKey = `${from}:${to}:${text}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const sourceLang = LANG_MAP[from] || from;
    const targetLang = LANG_MAP[to]   || to;

    // Try each server in order
    for (const server of SERVERS) {
      try {
        const response = await axios.post(
          `${server}/translate`,
          {
            q:      text,
            source: sourceLang,
            target: targetLang,
            format: 'text'
          },
          {
            headers: { 'Content-Type': 'application/json' },
            timeout: 8000
          }
        );

        const translated = response.data?.translatedText?.trim();
        if (!translated) continue;

        // Cache it
        if (this.cache.size > 1000) {
          const firstKey = this.cache.keys().next().value;
          this.cache.delete(firstKey);
        }
        this.cache.set(cacheKey, translated);

        logger.info(`Translated [${from}→${to}]: "${text}" → "${translated}"`);
        return translated;

      } catch (err) {
        logger.warn(`LibreTranslate server ${server} failed: ${err.message}`);
        continue; // Try next server
      }
    }

    // All LibreTranslate servers failed — fallback to MyMemory
    logger.warn('All LibreTranslate servers failed, falling back to MyMemory');
    return this.myMemoryFallback(text, from, to);
  }

  async myMemoryFallback(text, from, to) {
    try {
      const response = await axios.get(
        'https://api.mymemory.translated.net/get',
        {
          params: { q: text, langpair: `${from}|${to}` },
          timeout: 5000
        }
      );
      return response.data?.responseData?.translatedText?.trim() || text;
    } catch {
      return text; // Return original if everything fails
    }
  }
}

module.exports = new TranslationService();