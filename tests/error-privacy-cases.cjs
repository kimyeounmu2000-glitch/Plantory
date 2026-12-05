// Error-message privacy cases. The save-race runner owns the browser and collects console output.
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');

// Non-JSON text makes V8 echo the input start in SyntaxError messages.
const marker = 'ZQX-PRIVATE-한글🌱';
const oldStore = 'plantory_full_mvp_v2';
const settings = { hasOnboarded:true };

module.exports = async function checkErrorPrivacy({ evaluate, load, storeKey, consoleMessages }) {
  const reload = () => load('Page.reload', {});
  const get = key => evaluate(key => localStorage.getItem(key), key);
  const pageText = () => evaluate(() => document.body.innerText);
  async function settle() {
    // Console events are delivered asynchronously; a round trip flushes those already queued.
    await evaluate(() => new Promise(resolve => setTimeout(resolve, 50)));
  }
  function assertNoMarker(texts, label) {
    for (const text of texts) assert(!text.includes('ZQX'), label + ' exposed a synthetic marker: ' + text);
  }
  async function waitForStatus(expected) {
    const deadline = Date.now() + 3_000;
    while (Date.now() < deadline) {
      const text = await evaluate(() => document.querySelector('#migrationStatus').textContent);
      if (text.includes(expected)) return text;
      await delay(40);
    }
    throw Error('Expected migration status: ' + expected);
  }

  // 1. Corrupted current storage: diagnostics keep the error type but never the stored text.
  const corrupted = marker + ' memo';
  await evaluate((key, value) => localStorage.setItem(key, value), storeKey, corrupted);
  consoleMessages.length = 0;
  await reload();
  await settle();
  const readLogs = consoleMessages.filter(text => text.includes('저장소 읽기 실패'));
  assert.equal(readLogs.length, 1, 'Expected one storage read diagnostic');
  assert(readLogs[0].includes('SyntaxError'), 'Storage read diagnostic must keep the error type');
  assertNoMarker(consoleMessages, 'Storage read console');
  assertNoMarker([await pageText()], 'Storage read page');
  assert.equal(await get(storeKey), corrupted, 'Corrupted original must be preserved');
  console.log('PASS privacy: corrupted storage logs only the error type and preserves the original');

  // 2. Corrupted v2 original during migration: the user-facing message stays generic.
  const corruptedOld = marker + ' legacy';
  await evaluate((key, oldKey, value) => {
    localStorage.removeItem(key);
    localStorage.removeItem(key + '-migration-pending');
    localStorage.setItem(oldKey, value);
  }, storeKey, oldStore, corruptedOld);
  consoleMessages.length = 0;
  await reload();
  assert.equal(await evaluate(() => document.querySelector('#migrationNotice').hidden), false, 'Migration notice must open');
  await evaluate(() => document.querySelector('#migrationApply').click());
  const status = await waitForStatus('원본이 올바른 JSON 형식이 아니에요.');
  assert(status.includes('원본은 변경하지 않았어요.'));
  await settle();
  assertNoMarker([status, await pageText(), ...consoleMessages], 'Migration failure');
  assert.equal(await get(oldStore), corruptedOld, 'Migration source must be unchanged');
  assert.equal(await get(storeKey), null, 'Migration must not create a copy');
  assert.equal(await get(storeKey + '-migration-pending'), null, 'Migration must not leave a journal');
  console.log('PASS privacy: corrupted migration source shows a generic message and stays unchanged');

  // 3. Application-authored migration guidance remains visible.
  const current = JSON.stringify({ version:2, items:[], awards:{}, settings });
  await evaluate((key, value) => localStorage.setItem(key, value), storeKey, current);
  await reload();
  await evaluate(() => document.querySelector('#migrationApply').click());
  await waitForStatus('새 기록이 이미 있어 덮어쓰지 않았어요.');
  assert.equal(await get(storeKey), current);
  assert.equal(await get(oldStore), corruptedOld);
  await evaluate((oldKey) => localStorage.removeItem(oldKey), oldStore);
  await reload();
  console.log('PASS privacy: application-authored migration guidance is preserved');
};
