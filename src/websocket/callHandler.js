const STTService         = require('../services/sttService');
const translationService = require('../services/translationService');
const ttsService         = require('../services/ttsService');
const logger             = require('../config/logger');

class CallHandler {
  constructor(ws, roomManager) {
    this.ws          = ws;
    this.roomManager = roomManager;
    this.callId      = null;
    this.language    = 'en';
    this.stt         = null;
    this.muted       = false;
  }

  // ── Initialize ────────────────────────────────────────
  init() {
    this.ws.on('message', async (data) => {
      try {
        const msg = JSON.parse(data);
        await this.handleMessage(msg);
      } catch (e) {
        logger.error('Message error: ' + e.message);
      }
    });

    this.ws.on('close', () => this.cleanup());
    this.ws.on('error', (err) => {
      logger.error('WS error: ' + err.message);
    });
  }

  // ── Message Router ────────────────────────────────────
  async handleMessage(msg) {
    switch (msg.type) {
      case 'join_call':
        await this.joinCall(msg.payload);
        break;
      case 'audio_chunk':
        await this.handleAudio(msg.payload);
        break;
      case 'transcript_text':
        await this.handleTranscriptText(msg.payload);
        break;
      case 'leave_call':
        await this.cleanup();
        break;
      case 'mute':
        this.muted = msg.payload.muted;
        break;
      default:
        logger.warn('Unknown message type: ' + msg.type);
    }
  }

  // ── Join Call ─────────────────────────────────────────
  async joinCall({ callId, language }) {
    this.callId   = callId;
    this.language = language || 'en';

    // Join room
    const room = this.roomManager.joinRoom(callId, {
      userId:   this.ws.userId,
      userName: this.ws.userName,
      ws:       this.ws,
      language: this.language
    });

    if (!room) {
      this.send('error', { message: 'Call is full' });
      return;
    }

    // Start STT
    this.stt = new STTService({
      language:  this.language,
      onPartial: (text) => {
        // Send live subtitle to everyone
        this.sendToRoom('transcript', {
          text,
          speakerId: this.ws.userId,
          isFinal:   false
        });
      },
      onFinal: async (text) => {
        // Send final transcript
        this.sendToRoom('transcript', {
          text,
          speakerId: this.ws.userId,
          isFinal:   true
        });

        // Run translation pipeline
        await this.translateAndSend(text);
      }
    });

    await this.stt.start();

    // Confirm join
    this.send('call_joined', {
      callId,
      participants: room.participants.map(p => ({
        userId:   p.userId,
        userName: p.userName,
        language: p.language
      }))
    });

    // Notify others
    this.sendToOthers('participant_joined', {
      userId:   this.ws.userId,
      userName: this.ws.userName,
      language: this.language
    });

    logger.info(`${this.ws.userName} joined call ${callId}`);
  }

  // ── Handle Audio Chunk ────────────────────────────────
  async handleAudio({ data }) {
    if (this.muted || !this.stt) return;
    const buffer = Buffer.from(data, 'base64');
    logger.info(`Audio chunk received: ${buffer.length} bytes`);
    this.stt.sendAudio(buffer);
  }
  // ── Handle text transcript from Web Speech API ────────
  async handleTranscriptText({ text, language }) {
    if (!text?.trim()) return;

    logger.info(`Transcript received: "${text}" [${language}]`);

    // Update language if changed
    this.language = language || this.language;

    // Send transcript to everyone in room
    this.sendToRoom('transcript', {
      text,
      speakerId: this.ws.userId,
      isFinal:   true
    });

    // Trigger translation pipeline
    await this.translateAndSend(text);
  }
  // ── Translate and Send to Other User ─────────────────
  async translateAndSend(text) {
    const others = this.roomManager
                       .getOtherParticipants(
                         this.callId, 
                         this.ws.userId
                       );

    if (others.length === 0) return;

    for (const other of others) {
      try {
        // Step 1 — Translate text
        const translated = await translationService.translate({
          text,
          from: this.language,
          to:   other.language
        });

        logger.info(
          `[${this.language}→${other.language}] ` +
          `"${text}" → "${translated}"`
        );

        // Step 2 — Send translated subtitle
        this.sendToWs(other.ws, 'translated_text', {
          text:         translated,
          fromLanguage: this.language,
          toLanguage:   other.language,
          speakerId:    this.ws.userId
        });

        // Step 3 — Convert to speech
        const audioBuffer = await ttsService.synthesize({
          text:     translated,
          language: other.language
        });

        if (!audioBuffer) return;

        // Step 4 — Send audio in chunks
        const CHUNK_SIZE = 16384;  // 16KB per chunk
        for (let i = 0; i < audioBuffer.length; i += CHUNK_SIZE) {
          const chunk  = audioBuffer.slice(i, i + CHUNK_SIZE);
          const isLast = (i + CHUNK_SIZE) >= audioBuffer.length;

          this.sendToWs(other.ws, 'audio_chunk', {
            data:   chunk.toString('base64'),
            isLast: isLast
          });
        }

      } catch (err) {
        logger.error('Pipeline error: ' + err.message);
      }
    }
  }

  // ── Helpers ───────────────────────────────────────────
  send(type, payload) {
    if (this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({ type, payload }));
    }
  }

  sendToWs(ws, type, payload) {
    if (ws?.readyState === 1) {
      ws.send(JSON.stringify({ type, payload }));
    }
  }

  sendToOthers(type, payload) {
    const others = this.roomManager
                       .getOtherParticipants(
                         this.callId,
                         this.ws.userId
                       );
    others.forEach(p => this.sendToWs(p.ws, type, payload));
  }

  sendToRoom(type, payload) {
    this.send(type, payload);
    this.sendToOthers(type, payload);
  }

  // ── Cleanup ───────────────────────────────────────────
  async cleanup() {
    if (this.stt) {
      this.stt.stop();
      this.stt = null;
    }
    if (this.callId) {
      this.roomManager.leaveRoom(this.callId, this.ws.userId);
      this.sendToOthers('participant_left', {
        userId: this.ws.userId
      });
      this.callId = null;
    }
  }
}

module.exports = CallHandler;