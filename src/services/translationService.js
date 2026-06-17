const axios  = require('axios');
const logger = require('../config/logger');

class TranslationService {
  constructor() {
    this.cache = new Map();
  }

  async translate({ text, from, to }) {
    if (!text?.trim()) return text;
    if (from === to)   return text;

    const cacheKey = `${from}:${to}:${text}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    // Try Google Translate free endpoint first (best quality)
    try {
      const result = await this.googleTranslate(text, from, to);
      if (result) {
        this.saveCache(cacheKey, result);
        logger.info(`Translated [${from}→${to}]: "${text}" → "${result}"`);
        return result;
      }
    } catch (err) {
      logger.warn(`Google Translate failed: ${err.message}`);
    }

    // Fallback to MyMemory
    try {
      const result = await this.myMemory(text, from, to);
      if (result) {
        this.saveCache(cacheKey, result);
        logger.info(`Translated (MyMemory) [${from}→${to}]: "${text}" → "${result}"`);
        return result;
      }
    } catch (err) {
      logger.warn(`MyMemory failed: ${err.message}`);
    }

    return text; // Return original if all fail
  }

  async googleTranslate(text, from, to) {
    const url = 'https://translate.googleapis.com/translate_a/single';
    const response = await axios.get(url, {
      params: {
        client: 'gtx',
        sl:     from,
        tl:     to,
        dt:     't',
        q:      text
      },
      timeout: 8000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    // Google returns nested arrays — extract translated text
    const data = response.data;
    if (data && data[0]) {
      let translated = '';
      for (const segment of data[0]) {
        if (segment[0]) translated += segment[0];
      }
      return translated.trim();
    }
    return null;
  }

  async myMemory(text, from, to) {
    const response = await axios.get(
      'https://api.mymemory.translated.net/get',
      {
        params: { q: text, langpair: `${from}|${to}` },
        timeout: 5000
      }
    );
    return response.data?.responseData?.translatedText?.trim() || null;
  }

  saveCache(key, value) {
    if (this.cache.size > 1000) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, value);
  }
}

module.exports = new TranslationService();