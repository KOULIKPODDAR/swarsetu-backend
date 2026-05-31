require('dotenv').config();
const translationService = require('./src/services/translationService');

async function test() {
  console.log('Testing translation service...\n');

  // Test 1: English to Hindi
  const test1 = await translationService.translate({
    text: 'Hello, how are you doing today?',
    from: 'en',
    to:   'hi'
  });
  console.log('English → Hindi:');
  console.log('Input:  Hello, how are you doing today?');
  console.log('Output: ' + test1);
  console.log('');

  // Test 2: Hindi to English
  const test2 = await translationService.translate({
    text: 'नमस्ते, आप कैसे हैं?',
    from: 'hi',
    to:   'en'
  });
  console.log('Hindi → English:');
  console.log('Input:  नमस्ते, आप कैसे हैं?');
  console.log('Output: ' + test2);
  console.log('');

  // Test 3: English to Bengali
  const test3 = await translationService.translate({
    text: 'What time is the meeting tomorrow?',
    from: 'en',
    to:   'bn'
  });
  console.log('English → Bengali:');
  console.log('Input:  What time is the meeting tomorrow?');
  console.log('Output: ' + test3);
  console.log('');

  console.log('✅ All translation tests done!');
}

test();