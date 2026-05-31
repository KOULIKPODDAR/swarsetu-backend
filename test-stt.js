require('dotenv').config();
const STTService = require('./src/services/sttService');
const fs         = require('fs');
const path       = require('path');

async function test() {
  console.log('Testing STT service...\n');

  const stt = new STTService({
    language:  'en',
    onPartial: (text) => console.log('Partial: ' + text),
    onFinal:   (text) => console.log('✅ Final: ' + text),
    onError:   (err)  => console.log('❌ Error: ' + err)
  });

  await stt.start();

  // Wait for connection to open
  await new Promise(r => setTimeout(r, 2000));

  console.log('STT is ready — sending test audio...\n');

  // Read the Hindi MP3 we generated earlier and send it
  // We will use the test-hindi.mp3 we already created
  const audioFile = path.join(__dirname, 'test-english.mp3');
  
  if (!fs.existsSync(audioFile)) {
    console.log('❌ test-english.mp3 not found');
    console.log('Please run node test-tts.js first');
    stt.stop();
    return;
  }

  const audioBuffer = fs.readFileSync(audioFile);
  const chunkSize   = 3200;  // 100ms chunks

  // Send audio in small chunks like real microphone would
  for (let i = 0; i < audioBuffer.length; i += chunkSize) {
    const chunk = audioBuffer.slice(i, i + chunkSize);
    stt.sendAudio(chunk);
    await new Promise(r => setTimeout(r, 100));
  }

  console.log('\nWaiting for final results...');
  await new Promise(r => setTimeout(r, 3000));

  stt.stop();
  console.log('\n✅ STT test done!');
  process.exit(0);
}

test();