// Native Web Locks + installed Chromium via CDP. Pending deletion is out of scope.
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

const storeKey = 'plantory_full_mvp_v3';
const lockName = storeKey + '-write';
const htmlPath = process.env.PLANTORY_TEST_HTML ||
  path.join(__dirname, '../app/Plantory_3D_Integrated_original_models.html');
const chromePath = process.env.PLANTORY_CHROME ||
  'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function main() {
  if (typeof globalThis.WebSocket !== 'function') {
    throw new Error('Sprint 4 save-race checks require a Node.js runtime with global WebSocket support (found ' + process.version + ').');
  }
  const mode = process.argv[2] || 'both';
  assert(['A', 'B', 'both', 'integrity', 'all'].includes(mode), 'Expected scenario A, B, both, integrity, or all');
  const source = fs.readFileSync(htmlPath, 'utf8');
  const queueDeclaration = 'let storageQueue=Promise.resolve();';
  assert.equal(source.split(queueDeclaration).length, 2, 'Expected one storage queue declaration');
  // Observe the app's complete promise chain, including saves not yet queued at Web Locks.
  const html = source.replace(queueDeclaration, queueDeclaration +
    'Object.defineProperty(window,"plantoryTestSaveQueue",{value:()=>storageQueue});');
  const signal = AbortSignal.timeout(54_000);
  const hardStop = setTimeout(() => {
    console.error('Save race test exceeded its 60-second deadline');
    process.exit(1);
  }, 60_000);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'plantory-save-races-'));
  const server = http.createServer((request, response) => {
    if (request.url !== '/') {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
  });
  let browser, socket, browserExit;
  const outstanding = new Map();
  const pageErrors = [];
  const consoleMessages = [];
  let sequence = 0;
  const abort = () => {
    for (const { reject } of outstanding.values()) reject(signal.reason);
    outstanding.clear();
  };
  signal.addEventListener('abort', abort, { once: true });

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening', { signal });
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    browser = spawn(chromePath, [
      '--headless=new', '--no-first-run', '--no-default-browser-check',
      '--disable-background-networking', '--remote-debugging-port=0',
      '--user-data-dir=' + profile, 'about:blank',
    ], { stdio: 'ignore', windowsHide: true });
    let launchError;
    browser.once('error', error => { launchError = error; });
    browserExit = new Promise(resolve => browser.once('close', resolve));

    // Chromium signals readiness by writing its assigned debugging port.
    const portFile = path.join(profile, 'DevToolsActivePort');
    while (!fs.existsSync(portFile)) {
      if (launchError) throw launchError;
      assert.equal(browser.exitCode, null, 'Installed Chromium exited before CDP became ready');
      await delay(40, undefined, { signal });
    }
    const port = fs.readFileSync(portFile, 'utf8').split(/\r?\n/)[0];
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list', { signal })).json();
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await once(socket, 'open', { signal });
    let loaded;
    let acceptCancel = false;
    function send(method, params = {}) {
      signal.throwIfAborted();
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        outstanding.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    }
    socket.addEventListener('close', () => {
      for (const { reject } of outstanding.values()) reject(Error('CDP connection closed'));
      outstanding.clear();
    });
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const command = outstanding.get(message.id);
        outstanding.delete(message.id);
        if (message.error) command?.reject(Error(message.error.message));
        else command?.resolve(message.result);
      } else if (message.method === 'Page.loadEventFired') {
        loaded?.();
      } else if (message.method === 'Runtime.exceptionThrown') {
        pageErrors.push(message.params.exceptionDetails);
      } else if (message.method === 'Runtime.consoleAPICalled') {
        consoleMessages.push(message.params.args
          .map(arg => [arg.value, arg.description, arg.preview?.description].filter(Boolean).join(' '))
          .join(' '));
      } else if (message.method === 'Page.javascriptDialogOpening') {
        const { type, message: text } = message.params;
        const accept = acceptCancel && type === 'confirm';
        acceptCancel = false;
        if (!accept) pageErrors.push('Unexpected browser dialog: ' + text);
        send('Page.handleJavaScriptDialog', { accept }).catch(error => pageErrors.push(error.message));
      }
    });

    async function load(method, params) {
      const event = new Promise(resolve => { loaded = resolve; });
      let onAbort;
      const deadline = new Promise((_, reject) => {
        onAbort = () => reject(signal.reason);
      });
      signal.addEventListener('abort', onAbort, { once: true });
      try {
        const [result] = await Promise.race([Promise.all([send(method, params), event]), deadline]);
        assert.equal(result.errorText, undefined, 'Navigation failed');
      } finally {
        signal.removeEventListener('abort', onAbort);
        loaded = undefined;
      }
    }
    async function evaluate(fn, ...args) {
      const expression = '(' + fn.toString() + ')(...' + JSON.stringify(args) + ')';
      const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      assert(!result.exceptionDetails,
        result.exceptionDetails?.exception?.description || result.exceptionDetails?.text);
      return result.result.value;
    }
    const records = () => evaluate(key => JSON.parse(localStorage.getItem(key)).items, storeKey);
    async function reset() {
      await evaluate(key => {
        localStorage.setItem(key, JSON.stringify({
          version: 2, items: [], awards: {}, settings: { hasOnboarded: true },
        }));
      }, storeKey);
      await load('Page.reload', {});
      assert.deepEqual(await records(), []);
    }
    async function draft(title, note) {
      return evaluate((title, note) => {
        document.querySelector('#fab').click();
        const field = id => document.getElementById(id);
        if (field('editorOverlay').hidden) throw Error('Editor did not open');
        field('itemTitle').value = title;
        field('itemNote').value = note;
        field('itemNote').focus();
        return {
          title, note, date: field('itemDate').value, time: field('itemTime').value,
          type: 'task', color: field('itemColor').value.toUpperCase(), done: false,
        };
      }, title, note);
    }
    const submit = count => evaluate(count => {
      const form = document.querySelector('#editorForm');
      for (let index = 0; index < count; index++) form.requestSubmit();
    }, count);
    const drain = () => evaluate(async () => { await window.plantoryTestSaveQueue(); });
    const hold = () => evaluate(name => new Promise(resolve => {
      window.testLockDone = navigator.locks.request(name, () => new Promise(release => {
        window.releaseTestLock = release;
        resolve();
      }));
    }), lockName);
    const pending = () => evaluate(async name => (await navigator.locks.query()).pending
      .some(request => request.name === name), lockName);
    const release = () => evaluate(async () => {
      window.releaseTestLock();
      await window.testLockDone;
      delete window.releaseTestLock;
      delete window.testLockDone;
    });
    const editorState = () => evaluate(() => {
      const field = id => document.getElementById(id);
      return {
        hidden: field('editorOverlay').hidden,
        title: field('itemTitle').value, note: field('itemNote').value,
        date: field('itemDate').value, time: field('itemTime').value,
        color: field('itemColor').value, focus: document.activeElement.id,
        disabled: field('submitItem').disabled, busy: field('editorForm').getAttribute('aria-busy'),
      };
    });
    async function cancel() {
      acceptCancel = true;
      await evaluate(() => document.querySelector('[data-close="editorOverlay"]').click());
      assert.equal(acceptCancel, false, 'Expected the dirty-draft confirmation');
      assert.equal((await editorState()).hidden, true, 'Cancel must close the editor');
    }
    function authorizedRecord(items, payload, label) {
      assert.equal(items.length, 1, label + ' expected one record; observed titles: ' +
        JSON.stringify(items.map(item => item.title)));
      const [{ id, ...actual }] = items;
      assert.match(id, /^[a-f0-9-]{36}$/i, label + ' expected a generated record ID');
      assert.deepEqual(actual, payload, label + ' authorized record payload changed');
      return items[0];
    }
    async function reloadAndCompare(expected, label) {
      await load('Page.reload', {});
      assert.deepEqual(await records(), [expected], label + ' record ID or payload changed after reload');
    }

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await load('Page.navigate', { url });
    assert(await evaluate(() => isSecureContext && !!navigator.locks), 'Native Web Locks are required');

    if (mode !== 'B' && mode !== 'integrity') {
      await reset();
      const payload = await draft('Synthetic A authorized', 'Synthetic A payload');
      await hold();
      try {
        await submit(3);
        assert(await pending(), 'A submit must be queued behind the native lock');
        assert.deepEqual(await records(), [], 'A write committed before lock release');
      } finally {
        await release();
      }
      await drain();
      const saved = authorizedRecord(await records(), payload, 'A duplicate submissions');
      assert.equal((await editorState()).hidden, true, 'A successful save must close the editor');
      await reloadAndCompare(saved, 'A');
      console.log('PASS A: one authorized record after three submit attempts and reload');
    }

    if (mode !== 'A' && mode !== 'integrity') {
      await reset();
      const payload = await draft('Synthetic B authorized record', 'Synthetic B authorized payload');
      await submit(1);
      await drain();
      const saved = authorizedRecord(await records(), payload, 'B setup');
      await draft('Synthetic B canceled operation', 'Synthetic B canceled payload');
      const newerTitle = 'Synthetic B newer unsaved draft';
      const newerNote = 'Synthetic B newer unsaved payload';
      await hold();
      let before;
      try {
        await submit(1);
        assert(await pending(), 'B canceled submit must be queued behind the native lock');
        await cancel();
        await draft(newerTitle, newerNote);
        before = await editorState();
        assert.equal(before.focus, 'itemNote');
        assert.equal(before.disabled, false);
        assert.equal(before.busy, null);
        assert.deepEqual(await records(), [saved], 'B changed records before lock release');
      } finally {
        await release();
      }
      await drain();
      const remaining = await records();
      authorizedRecord(remaining, payload, 'B canceled submission wrote an unauthorized record');
      assert.deepEqual(remaining, [saved], 'B authorized record ID or contents changed');
      assert(!remaining.some(item => item.title === newerTitle || item.note === newerNote),
        'B newer draft was persisted');
      assert.deepEqual(await editorState(), before, 'B newer editor fields, focus, or state changed');
      await cancel();
      await reloadAndCompare(saved, 'B');
      console.log('PASS B: canceled submit left the newer draft and authorized record intact after reload');
    }
    if (mode === 'integrity' || mode === 'all') {
      const confirm = async action => {
        acceptCancel = true;
        try {
          await action();
          await drain();
          assert.equal(acceptCancel, false, 'Expected the browser confirmation');
        } finally {
          acceptCancel = false;
        }
      };
      await require('./data-integrity-cases.cjs')({
        evaluate, load, send, draft, submit, drain, editorState, confirm, profile, storeKey,
      });
      await require('./error-privacy-cases.cjs')({
        evaluate, load, send, draft, submit, drain, storeKey, consoleMessages, pageErrors,
      });
    }
    assert.deepEqual(pageErrors, [], 'Unexpected browser errors');
  } finally {
    signal.removeEventListener('abort', abort);
    try {
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ id: ++sequence, method: 'Browser.close' }));
        socket.close();
      }
      if (browser?.pid) {
        await Promise.race([browserExit, delay(700)]);
        if (browser.exitCode === null && browser.signalCode === null) {
          if (process.platform === 'win32') {
            spawnSync('taskkill.exe', ['/PID', String(browser.pid), '/T', '/F'],
              { stdio: 'ignore', windowsHide: true, timeout: 1500 });
          }
          browser.kill('SIGKILL');
          await Promise.race([browserExit, delay(500)]);
        }
      }
    } finally {
      try {
        server.close();
        server.closeAllConnections();
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
      } finally {
        clearTimeout(hardStop);
      }
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
