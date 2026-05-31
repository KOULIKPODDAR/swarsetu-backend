const axios  = require('axios');
const logger = require('../config/logger');

// ElevenLabs voice IDs for different languages
const VOICE_MAP = {
  'en': 'pNInz6obpgDQGcFmaJgB',  // Adam - Multilingual
  'hi': 'pNInz6obpgDQGcFmaJgB',  // Adam - Hindi
  'bn': '21m00Tcm4TlvDq8ikWAM',  // Default for Bengali
  'ta': '21m00Tcm4TlvDq8ikWAM',  // Default for Tamil
  'te': '21m00Tcm4TlvDq8ikWAM',  // Default for Telugu
  'es': 'AZnzlk1XvdvUeBnXmlld',  // Domi - Spanish
  'fr': 'EXAVITQu4vr4xnSDxMaL',  // Bella - French
  'de': 'ErXwobaYiN019PkySvjV',  // Antoni - German
  'default': '21m00Tcm4TlvDq8ikWAM'
};

class TTSService {
  async synthesize({ text, language = 'en' }) {
    if (!text?.trim()) return null;

    const voiceId = VOICE_MAP[language] || VOICE_MAP['default'];
    const apiKey  = process.env.ELEVENLABS_API_KEY;
    logger.info('ElevenLabs key starts with: ' + (apiKey ? apiKey.substring(0, 8) : 'MISSING'));

    try {
      const response = await axios.post(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        {
          text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability:        0.5,
            similarity_boost: 0.75,
            speed:            1.0
          }
        },
        {
          headers: {
            'xi-api-key':   apiKey,
            'Content-Type': 'application/json',
            'Accept':       'audio/mpeg'
          },
          responseType: 'arraybuffer',
          timeout:      10000  // 10 seconds
        }
      );

      const audioBuffer = Buffer.from(response.data);
      logger.info(
        `TTS generated ${audioBuffer.length} bytes for "${text.substring(0, 30)}..."`
      );
      return audioBuffer;

    } catch (err) {
      logger.error('TTS error: ' + err.message);
      return null;
    }
  }
}

module.exports = new TTSService();