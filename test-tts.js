require('dotenv').config();
const ttsService = require('./src/services/ttsService');
const fs         = require('fs');

async function test() {
  console.log('Testing TTS service...\n');

  // Test 1: English
  console.log('Generating English audio...');
  const audio1 = await ttsService.synthesize({
    text:     'Hello, welcome to VaaniCall. This is a test.',
    language: 'en'
  });

  if (audio1) {
    fs.writeFileSync('test-english.mp3', audio1);
    console.log('✅ English audio saved to test-english.mp3');
  } else {
    console.log('❌ English audio failed');
  }

  // Test 2: Hindi
  console.log('\nGenerating Hindi audio...');
  const audio2 = await ttsService.synthesize({
    text:     'नमस्ते, वाणीकॉल में आपका स्वागत है।',
    language: 'hi'
  });

  if (audio2) {
    fs.writeFileSync('test-hindi.mp3', audio2);
    console.log('✅ Hindi audio saved to test-hindi.mp3');
  } else {
    console.log('❌ Hindi audio failed');
  }

  console.log('\n✅ TTS test done!');
  console.log('Open test-english.mp3 and test-hindi.mp3 to hear the results!');
}

test();