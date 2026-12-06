// Error-message privacy cases. The save-race runner owns the browser and collects console output.
// Each case runs independently so a baseline run reports every exposure path, not only the first.
const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');

// Non-JSON text makes V8 echo the input start in SyntaxError messages: a short value is quoted
// whole, a long one is cut to its first ten characters ("ZQX-PRIVAT"...).
const marker = 'ZQX-PRIVATE-한글🌱';
const shortMarker = 'ZQX7';
const fragments = [marker, marker.slice(0, 10), shortMarker, 'ZQX', 'PRIVAT', '한글🌱'];
const oldStore = 'plantory_full_mvp_v2';
const settings = { hasOnboarded:true };
const readFallback = '예상하지 못한 오류로 중단했어요. 새로고침 후 다시 시도해 주세요.';
const backupFallback = '원문 백업을 만들지 못했어요. 저장소 원문은 그대로 유지됩니다.';

// Page-side factory for hostile thrown values. Installed before each document loads.
const errorFactory = `window.plantoryMakeError = (kind, label) => {
  const marker = ${JSON.stringify(marker)}, message = marker + ' ' + label;
  if (kind === 'TypeError') return new TypeError(message);
  // Allowed name on the first read, sensitive marker on every later read.
  if (kind === 'changingName') {
    window.plantoryNameReads = 0;
    return { message, get name() { return ++window.plantoryNameReads === 1 ? 'TypeError' : marker; } };
  }
  if (kind === 'throwingName') return { message, get name() { throw Error(marker + ' name getter'); } };
  if (kind === 'throwingPrototype') {
    return new Proxy({ message }, { getPrototypeOf() { throw Error(marker + ' prototype lookup'); } });
  }
  const error = Error(message);
  error.name = marker;
  return error;
};`;

module.exports = async function checkErrorPrivacy({ evaluate, load, send, draft, submit, drain, storeKey, consoleMessages, pageErrors }) {
  const pendingKey = storeKey + '-migration-pending';
  const reload = () => load('Page.reload', {});
  const get = key => evaluate(key => localStorage.getItem(key), key);
  const pageText = () => evaluate(() => document.body.innerText);
  const status = () => evaluate(() => document.querySelector('#migrationStatus').textContent);
  async function settle() {
    // Console events are delivered asynchronously; a round trip flushes those already queued.
    await evaluate(() => new Promise(resolve => setTimeout(resolve, 50)));
  }
  function assertClean(texts, label) {
    for (const text of texts) {
      for (const fragment of fragments) {
        assert(!text.includes(fragment), label + ' exposed synthetic fragment "' + fragment + '": ' + text);
      }
    }
  }
  async function prepare(entries) {
    await evaluate(entries => {
      localStorage.clear();
      for (const [key, value] of entries) localStorage.setItem(key, value);
    }, entries);
    consoleMessages.length = 0;
    await reload();
  }
  async function waitForStatus(expected) {
    const deadline = Date.now() + 3_000;
    while (Date.now() < deadline) {
      const text = await status();
      if (text.includes(expected)) return text;
      await delay(40);
    }
    throw Error('Expected migration status "' + expected + '", found "' + await status() + '"');
  }
  async function logsFor(prefix) {
    await settle();
    return consoleMessages.filter(text => text.includes(prefix));
  }
  // Installs a page-side fault that throws (or rejects with) a hostile value of the given kind.
  const fault = (target, method, kind) => evaluate((target, method, kind) => {
    const owner = target === 'storage' ? Storage.prototype : target === 'locks' ? navigator.locks : URL;
    window.plantoryTestFault = { owner, method, original: Object.getOwnPropertyDescriptor(owner, method) };
    owner[method] = function () {
      const error = window.plantoryMakeError(kind, method);
      if (target === 'locks') return Promise.reject(error);
      throw error;
    };
  }, target, method, kind);
  const clearFault = () => evaluate(() => {
    const { owner, method, original } = window.plantoryTestFault;
    if (original) Object.defineProperty(owner, method, original);
    else delete owner[method];
    delete window.plantoryTestFault;
  });

  const failures = [];
  async function check(label, body) {
    const before = pageErrors.length;
    try {
      await body();
      await settle();
      const added = pageErrors.slice(before).map(error => typeof error === 'string' ? error : JSON.stringify(error));
      assertClean(added, label + ' unhandled exception');
      assert.deepEqual(added, [], 'Unexpected unhandled exception');
      console.log('PASS privacy: ' + label);
    } catch (error) {
      failures.push(label + ': ' + error.message);
      console.log('FAIL privacy: ' + label + ' -- ' + error.message);
    }
  }

  const { identifier: factoryScript } = await send('Page.addScriptToEvaluateOnNewDocument', { source: errorFactory });

  // 1. Startup read of corrupted current storage: complete and truncated V8 excerpts.
  for (const [label, corrupted] of [['complete', shortMarker], ['truncated', marker + ' memo']]) {
    await check('corrupted storage read logs only the error type (' + label + ' marker)', async () => {
      await prepare([[storeKey, corrupted]]);
      const logs = await logsFor('저장소 읽기 실패');
      assertClean([...consoleMessages, await pageText()], 'Storage read');
      assert.equal(logs.length, 1, 'Expected one storage read diagnostic');
      assert.equal(logs[0], '저장소 읽기 실패: SyntaxError', 'Diagnostic must keep only the error type');
      assert.equal(await get(storeKey), corrupted, 'Corrupted original must be preserved');
    });
  }

  // 2. Startup read failing with an unexpected error whose name and message carry the marker.
  await check('unexpected storage read error hides an untrusted name and message', async () => {
    const value = JSON.stringify({ version:2, items:[], awards:{}, settings });
    const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `{
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (key !== ${JSON.stringify(storeKey)}) return read.call(this, key);
        const error = Error(${JSON.stringify(marker)} + ' getItem');
        error.name = ${JSON.stringify(marker)};
        throw error;
      };
    }` });
    try {
      await prepare([[storeKey, value]]);
      const logs = await logsFor('저장소 읽기 실패');
      assertClean([...consoleMessages, await pageText()], 'Unexpected storage read');
      assert.deepEqual(logs, ['저장소 읽기 실패: Error']);
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    }
    await reload();
    assert.equal(await get(storeKey), value, 'Stored value must be unchanged');
  });

  // 3. Save failures inside and around the storage lock keep the stored value unchanged.
  const emptyStore = JSON.stringify({ version:2, items:[], awards:{}, settings });
  async function seedTasks() {
    await prepare([[storeKey, emptyStore]]);
    for (const title of ['Synthetic privacy task 1', 'Synthetic privacy task 2']) {
      await draft(title, 'Synthetic privacy note');
      await submit(1);
      await drain();
    }
    await reload();
    return get(storeKey);
  }
  const toggleFirst = async () => {
    await evaluate(() => {
      const box = document.querySelector('input[type=checkbox][aria-label="Synthetic privacy task 1 완료 표시"]');
      if (!box) throw Error('Synthetic task checkbox not found');
      box.checked = true;
      box.dispatchEvent(new Event('change'));
    });
    await drain();
  };
  for (const [label, target, method, kind, prefix, expected] of [
    ['storage write failure', 'storage', 'setItem', 'Error', '저장 실패', 'Error'],
    ['storage write failure with a name that changes after the first read', 'storage', 'setItem', 'changingName', '저장 실패', 'TypeError'],
    ['storage write failure with a throwing name getter', 'storage', 'setItem', 'throwingName', '저장 실패', 'Error'],
    ['storage write failure with a throwing prototype lookup', 'storage', 'setItem', 'throwingPrototype', '저장 실패', 'Error'],
    ['storage lock failure', 'locks', 'request', 'TypeError', '저장 작업 실패', 'TypeError'],
  ]) {
    await check(label + ' logs a fixed diagnostic and keeps the stored value', async () => {
      const before = await seedTasks();
      consoleMessages.length = 0;
      await fault(target, method, kind);
      try {
        await toggleFirst();
      } finally {
        await clearFault();
      }
      const logs = await logsFor(prefix);
      assertClean([...consoleMessages, await pageText()], label);
      assert.deepEqual(logs, [prefix + ': ' + expected]);
      if (kind === 'changingName') assert.equal(await evaluate(() => window.plantoryNameReads), 1, 'The error name must be read once');
      assert.match(await pageText(), /저장하지 못했어요|저장 작업을 완료하지 못했어요/, 'Storage guidance must remain');
      assert.equal(await get(storeKey), before, 'Stored value must be unchanged');
      await reload();
      assert.equal(await get(storeKey), before, 'Stored value must survive reload');
    });
  }

  // 4. A committed save whose first render fails: one write, one close, a fixed notice and diagnostic.
  // Seeds an earned reward and growth for today first, so the save must leave them untouched.
  async function seedReward() {
    await prepare([[storeKey, emptyStore]]);
    await draft('Synthetic rewarded task', 'Synthetic reward note');
    await submit(1);
    await drain();
    await evaluate(() => {
      const box = document.querySelector('input[type=checkbox][aria-label="Synthetic rewarded task 완료 표시"]');
      if (!box) throw Error('Synthetic rewarded task checkbox not found');
      box.checked = true;
      box.dispatchEvent(new Event('change'));
    });
    await drain();
    await reload();
    const seeded = JSON.parse(await get(storeKey));
    assert.equal(Object.keys(seeded.awards).length, 1, 'Seed must earn one reward');
    assert(Object.values(seeded.growth ?? {}).some(stage => stage > 0), 'Seed must record growth');
    return seeded;
  }
  for (const [kind, expected] of [['Error', 'Error'], ['throwingName', 'Error'], ['changingName', 'TypeError']]) {
    await check('post-save render failure (' + kind + ') saves and closes once without exposing the marker', async () => {
      const seeded = await seedReward();
      const title = 'Synthetic render failure ' + kind;
      await draft(title, 'Synthetic render note');
      await evaluate((key, kind) => {
        const counts = window.plantoryCounts = { writes:0, closes:0 };
        const write = Storage.prototype.setItem;
        window.plantoryRestoreWrite = () => { Storage.prototype.setItem = write; };
        Storage.prototype.setItem = function (name, value) {
          const result = write.call(this, name, value);
          if (name === key) counts.writes++; // Counted only after the write succeeded.
          return result;
        };
        const overlay = document.getElementById('editorOverlay');
        let hidden = overlay.hidden;
        new MutationObserver(() => {
          if (overlay.hidden && !hidden) counts.closes++;
          hidden = overlay.hidden;
        }).observe(overlay, { attributes:true, attributeFilter:['hidden'] });
        const list = document.querySelector('#homeTasks');
        list.replaceChildren = () => { delete list.replaceChildren; throw window.plantoryMakeError(kind, 'render'); };
      }, storeKey, kind);
      consoleMessages.length = 0;
      try {
        await submit(1);
        await drain();
        assert.match(await evaluate(() => document.querySelector('#toast').textContent), /기록은 저장했지만 화면을 갱신하지 못했어요/);
        assert.deepEqual(await logsFor('화면 갱신 실패'), ['화면 갱신 실패: ' + expected]);
        if (kind === 'changingName') assert.equal(await evaluate(() => window.plantoryNameReads), 1, 'The error name must be read once');
        assertClean([...consoleMessages, await pageText()], 'Post-save render failure');
        assert.deepEqual(await evaluate(() => window.plantoryCounts), { writes:1, closes:1 });
        assert.equal(await evaluate(() => document.getElementById('editorOverlay').hidden), true, 'Editor must close');
        // A stale submit from the closed editor must not save, close again or change the committed bytes.
        const committed = await get(storeKey);
        await submit(1);
        await drain();
        assert.equal(await get(storeKey), committed, 'Stale resubmission changed the committed storage bytes');
        assert.deepEqual(await evaluate(() => window.plantoryCounts), { writes:1, closes:1 });
        assertClean([...consoleMessages, await pageText()], 'Stale resubmission');
      } finally {
        await evaluate(() => window.plantoryRestoreWrite());
      }
      const saved = await get(storeKey), result = JSON.parse(saved);
      assert.equal(result.items.filter(item => item.title === title).length, 1, 'Exactly one record must be saved');
      assert.deepEqual(result.awards, seeded.awards, 'Earned rewards must be preserved');
      for (const [date, stage] of Object.entries(seeded.growth)) {
        assert.equal(result.growth[date], stage, 'Achieved growth must be preserved for ' + date);
      }
      assert.deepEqual(result.celebration, seeded.celebration, 'Reward celebration state must be preserved');
      await reload();
      assert.equal(await get(storeKey), saved, 'Saved record must survive reload');
    });
  }

  // 5. Migration of a corrupted v2 original: complete and truncated V8 excerpts.
  for (const [label, corruptedOld] of [['complete', shortMarker], ['truncated', marker + ' legacy']]) {
    await check('corrupted migration source shows fixed guidance (' + label + ' marker)', async () => {
      await prepare([[oldStore, corruptedOld]]);
      assert.equal(await evaluate(() => document.querySelector('#migrationNotice').hidden), false, 'Migration notice must open');
      await evaluate(() => document.querySelector('#migrationApply').click());
      const text = await waitForStatus('원본이 올바른 JSON 형식이 아니에요.');
      assert(text.includes('원본은 변경하지 않았어요.'));
      await settle();
      assertClean([text, await pageText(), ...consoleMessages], 'Migration parse failure');
      assert.equal(await get(oldStore), corruptedOld, 'Migration source must be unchanged');
      assert.equal(await get(storeKey), null, 'Migration must not create a copy');
      assert.equal(await get(pendingKey), null, 'Migration must not leave a journal');
    });
  }

  // 6. Unexpected failures in both migration actions, including values that resist inspection.
  const legacy = JSON.stringify({ version:2, items:[], awards:{}, settings });
  for (const [label, button, target, method, kind, expected] of [
    ['migration apply', '#migrationApply', 'locks', 'request', 'TypeError', readFallback],
    ['migration apply with a throwing prototype lookup', '#migrationApply', 'locks', 'request', 'throwingPrototype', readFallback],
    ['migration apply with a throwing name getter', '#migrationApply', 'locks', 'request', 'throwingName', readFallback],
    ['migration original backup', '#migrationBackup', 'url', 'createObjectURL', 'TypeError', backupFallback],
    ['migration original backup with a throwing prototype lookup', '#migrationBackup', 'url', 'createObjectURL', 'throwingPrototype', backupFallback],
  ]) {
    await check(label + ' hides an unexpected error behind fixed guidance', async () => {
      await prepare([[oldStore, legacy]]);
      await fault(target, method, kind);
      try {
        await evaluate(selector => document.querySelector(selector).click(), button);
        const text = await waitForStatus(expected);
        await settle();
        assertClean([text, await pageText(), ...consoleMessages], label);
      } finally {
        await clearFault();
      }
      assert.equal(await get(oldStore), legacy, 'Migration source must be unchanged');
      assert.equal(await get(storeKey), null, 'Migration must not create a copy');
      assert.equal(await get(pendingKey), null, 'Migration must not leave a journal');
    });
  }

  // 7. Application-authored guidance stays visible in both migration actions.
  await check('application-authored migration guidance is preserved', async () => {
    const current = JSON.stringify({ version:2, items:[], awards:{}, settings });
    // A pending journal without any original opens the notice with nothing to back up or migrate.
    await prepare([[storeKey, current], [pendingKey, legacy]]);
    await evaluate(() => document.querySelector('#migrationBackup').click());
    await waitForStatus('기존 원본을 찾을 수 없어요.');
    await evaluate(() => document.querySelector('#migrationApply').click());
    await waitForStatus('이전 가능한 v2 기록이 없어요.');
    assert.equal(await get(storeKey), current);
    assert.equal(await get(pendingKey), legacy, 'Pending journal must be preserved');
  });

  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: factoryScript });
  await evaluate(() => localStorage.clear());
  await reload();
  assert.deepEqual(failures, [], 'Error privacy failures');
};
