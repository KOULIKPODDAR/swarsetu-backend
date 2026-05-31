const axios  = require('axios');
const fs     = require('fs');
const path   = require('path');
const os     = require('os');
const logger = require('../config/logger');

class STTService {
  constructor({ language, onPartial, onFinal, onError }) {
    this.language  = language === 'auto' ? null : language;
    this.onPartial = onPartial || (() => {});
    this.onFinal   = onFinal   || (() => {});
    this.onError   = onError   || (() => {});
    this.chunks    = [];
    this.ready     = false;
    this.timer     = null;
    this.sessionId = Date.now();
  }

  async start() {
    this.ready  = true;
    this.chunks = [];
    logger.info('✅ STT Service ready (Deepgram HTTP mode)');
  }

  sendAudio(buffer) {
    if (!this.ready) return;
    this.chunks.push(buffer);

    // Transcribe after 2s of silence
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this._transcribe();
    }, 2000);
  }

  async _transcribe() {
    if (this.chunks.length === 0) return;

    const audioBuffer = Buffer.concat(this.chunks);
    this.chunks = [];

    if (audioBuffer.length < 2000) return;

    logger.info(`Transcribing ${audioBuffer.length} bytes...`);

    try {
      const response = await axios.post(
        'https://api.deepgram.com/v1/listen?model=nova-2&language=' +
        (this.language || 'en') +
        '&smart_format=true&punctuate=true',
        audioBuffer,
        {
          headers: {
            'Authorization': `Token ${process.env.DEEPGRAM_API_KEY}`,
            'Content-Type':  'audio/webm'
          },
          timeout: 30000
        }
      );

      const text = response.data
                           ?.results
                           ?.channels?.[0]
                           ?.alternatives?.[0]
                           ?.transcript
                           ?.trim();

      if (text) {
        logger.info('STT Final: ' + text);
        this.onFinal(text);
      }

    } catch (err) {
      logger.error('STT error: ' + err.message);
      this.onError(err);
    }
  }

  stop() {
    this.ready = false;
    if (this.timer) clearTimeout(this.timer);
    this.chunks = [];
  }
}

module.exports = STTService;