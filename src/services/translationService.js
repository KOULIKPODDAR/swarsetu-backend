const axios  = require('axios');
const logger = require('../config/logger');

const LANGUAGES = {
  'en': 'English',
  'hi': 'Hindi',
  'bn': 'Bengali',
  'ta': 'Tamil',
  'te': 'Telugu',
  'mr': 'Marathi',
  'gu': 'Gujarati',
  'kn': 'Kannada',
  'ml': 'Malayalam',
  'pa': 'Punjabi',
  'es': 'Spanish',
  'fr': 'French',
  'de': 'German',
  'zh': 'Chinese',
  'ja': 'Japanese',
  'ar': 'Arabic',
  'pt': 'Portuguese',
  'ru': 'Russian',
  'ko': 'Korean',
  'tr': 'Turkish'
};

class TranslationService {
  constructor() {
    this.cache = new Map();
  }

  async translate({ text, from, to }) {
    // No translation needed if same language
    if (from === to) return text;
    if (!text?.trim()) return text;

    // Check cache first
    const cacheKey = `${from}:${to}:${text}`;
    if (this.cache.has(cacheKey)) {
      logger.debug('Translation cache hit');
      return this.cache.get(cacheKey);
    }

    try {
      // MyMemory free API — no key needed
      const url = `https://api.mymemory.translated.net/get`;
      
      const response = await axios.get(url, {
        params: {
          q:    text,
          langpair: `${from}|${to}`
        },
        timeout: 5000  // 5 second timeout
      });

      const translated = response.data
                          .responseData
                          .translatedText;

      if (!translated) return text;

      // Save to cache
      if (this.cache.size > 1000) {
        const firstKey = this.cache.keys().next().value;
        this.cache.delete(firstKey);
      }
      this.cache.set(cacheKey, translated);

      logger.info(
        `Translated [${from}→${to}]: "${text}" → "${translated}"`
      );
      
      return translated;

    } catch (err) {
      logger.error('Translation error: ' + err.message);
      return text;
    }
  }

  getSupportedLanguages() {
    return LANGUAGES;
  }
}

module.exports = new TranslationService();