// Batch A browser cases. The save-race runner owns the browser, origin and queue observer.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');

const limit = 4 * 1024 * 1024;
const settings = { defaultTaskColor:'#359E64', defaultEventColor:'#C85E65', background:null, accent:null, hasOnboarded:true };
const past = '2020-01-02';
const row = { id:'fixture-record', type:'task', date:past, title:'합성 기록 🌱', time:'10:30', note:'한글 메모', done:false, color:null };
const state = (items = [row], changes = {}) => ({ version:2, items, awards:{}, settings, growth:{}, ...changes });

module.exports = async function checkDataIntegrity({
  evaluate, load, send, draft, submit, drain, editorState, confirm, profile, storeKey,
}) {
  async function seed(data) {
    await evaluate((key, input) => localStorage.setItem(key, JSON.stringify(input)), storeKey, data);
    await reload();
  }
  const reload = () => load('Page.reload', {});
  const raw = () => evaluate(key => localStorage.getItem(key), storeKey);
  const saved = async () => JSON.parse(await raw());
  const notice = () => evaluate(() => document.querySelector('#toast').textContent);
  async function expectNotice(text) {
    assert((await notice()).includes(text), 'Expected notice: ' + text);
  }
  async function importText(text, badUtf8 = false) {
    await evaluate((text, badUtf8) => {
      const bytes = new TextEncoder().encode(text);
      if (badUtf8) bytes[bytes.indexOf(88)] = 255; // ASCII X inside a JSON string.
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], 'synthetic.json', { type:'application/json' }));
      const input = document.querySelector('#importData');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change'));
    }, text, badUtf8);
    await drain();
  }

  await seed(state());
  const initial = await raw();
  for (const invalid of [['09:00'], 900, null, '24:00']) {
    await importText(JSON.stringify(state([{...row, time:invalid}])));
    await expectNotice('올바른 Plantory 백업 파일이 아니에요.');
    assert.equal(await raw(), initial);
  }
  await importText(JSON.stringify(state([{...row, title:'X synthetic'}])), true);
  await expectNotice('올바른 Plantory 백업 파일이 아니에요.');
  assert.equal(await raw(), initial);
  const times = ['00:00', '', undefined, '23:59'];
  await confirm(() => importText('\ufeff'+JSON.stringify(state(times.map((time,i)=>({...row,id:'time-'+i,time}))), null, 2)));
  assert.deepEqual((await saved()).items.map(item=>item.time), ['00:00','','','23:59']);
  console.log('PASS Batch A: invalid time types and UTF-8 rejected; valid times and legacy BOM restored');

  await evaluate((key, base) => {
    base.items = Array.from({length:14999}, (_,i)=>({...base.items[0],id:'capacity-'+i}));
    localStorage.setItem(key, JSON.stringify(base));
  }, storeKey, state());
  await reload();
  assert.equal(await evaluate(key=>JSON.parse(localStorage.getItem(key)).items.length,storeKey),14999);
  await draft('At the limit', '');
  await submit(1);
  await drain();
  const atLimit = await raw();
  assert.equal(JSON.parse(atLimit).items.length,15000);
  await draft('Above the limit', 'Keep the unsaved note');
  await submit(1);
  await drain();
  await expectNotice('최대 15000개');
  assert.equal(await raw(),atLimit);
  assert.deepEqual(await evaluate(()=>{
    const field=id=>document.getElementById(id);
    return [field('editorOverlay').hidden,field('itemTitle').value,field('itemNote').value];
  }),[false,'Above the limit','Keep the unsaved note']);
  await confirm(()=>evaluate(()=>document.querySelector('[data-close="editorOverlay"]').click()));
  await evaluate(()=>{
    document.querySelector('#homeTasks .edit-item').click();
    document.querySelector('#itemTitle').value='Edited at the limit';
  });
  await submit(1);
  await drain();
  const edited = (await saved()).items;
  assert.equal(edited.length,15000);
  assert.equal(edited.at(-1).title,'Edited at the limit');
  const existingId=JSON.parse(atLimit).items.at(-1).id;
  assert.equal(edited.at(-1).id,existingId);
  await evaluate(()=>document.querySelector('#homeTasks .edit-item').click());
  await confirm(()=>evaluate(()=>document.querySelector('#deleteItem').click()));
  const retained=await saved();
  assert.equal(retained.items.length,14999);
  assert(!retained.items.some(item=>item.id===existingId));
  console.log('PASS Batch A: 14999/15000/15001 add boundary, original bytes and draft, edit/delete at limit');

  const downloadPath=path.join(profile,'batch-a-downloads');
  await fs.mkdir(downloadPath);
  await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath});
  async function download(pattern) {
    await evaluate(()=>document.querySelector('#exportData').click());
    const deadline=Date.now()+8_000;
    while(Date.now()<deadline){
      const name=(await fs.readdir(downloadPath)).find(file=>pattern.test(file));
      if(name){
        const file=path.join(downloadPath,name);
        return {file, bytes:await fs.readFile(file)};
      }
      await delay(40);
    }
    throw Error('Expected browser download '+pattern+'; observed '+(await fs.readdir(downloadPath)).join(', ')+': '+await notice());
  }
  async function prepareSizedBackup(size, preservation) {
    await evaluate((key,data,target,preserve)=>{
      const asExport=data=>JSON.stringify({...data,exportedAt:'2000-01-01T00:00:00.000Z'});
      data.extra='';
      const preservationText=data=>'\n '+JSON.stringify(data)+'\n';
      const formatted=preserve?preservationText(data):asExport(data);
      data.extra='a'.repeat(target-new TextEncoder().encode(formatted).length);
      localStorage.setItem(key,preserve?preservationText(data):JSON.stringify(data));
    },storeKey,state(),size,preservation);
    await reload();
  }
  async function upload(file, allowed) {
    const {root}=await send('DOM.getDocument');
    const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'#importData'});
    const action=()=>send('DOM.setFileInputFiles',{nodeId,files:[file]});
    if(allowed)await confirm(action);
    else {await action();await drain();}
  }
  for(const size of [limit-1,limit]){
    await prepareSizedBackup(size,false);
    const {file,bytes}=await download(/^plantory-backup-.*\.json$/);
    assert.equal(bytes.length,size);
    assert.equal(JSON.parse(bytes).items[0].note,row.note);
    await seed(state([]));
    await upload(file,true);
    await expectNotice('백업에서 기록을 복원했어요');
    assert.equal(await evaluate(key=>JSON.parse(localStorage.getItem(key)).items[0].title,storeKey),row.title);
    await fs.unlink(file);
  }
  await prepareSizedBackup(limit,true);
  const rawAtLimit=await raw();
  const rawBackup=await download(/^plantory-backup-.*\.json$/);
  assert.deepEqual(rawBackup.bytes,Buffer.from(rawAtLimit));
  await seed(state([]));
  await upload(rawBackup.file,true);
  await expectNotice('백업에서 기록을 복원했어요');
  await fs.unlink(rawBackup.file);

  await prepareSizedBackup(limit+1,true);
  const digest = () => evaluate(async key=>{
    const bytes=new TextEncoder().encode(localStorage.getItem(key));
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return {size:bytes.length,hash:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')};
  },storeKey);
  const original=await digest();
  assert.equal(original.size,limit+1);
  const {file,bytes}=await download(/^plantory-preservation-only-utf-8-.*\.txt$/);
  await expectNotice('현재 버전에서 직접 복원할 수 없어요.');
  assert.equal(bytes.length,limit+1);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),original.hash);
  await upload(file,false);
  await expectNotice('백업 파일은 4MB 이하여야 해요.');
  assert.deepEqual(await digest(),original);
  await fs.unlink(file);
  // Verify every UTF-16 code unit when legacy storage contains a literal isolated surrogate.
  await evaluate(key=>{
    const raw=localStorage.getItem(key);
    localStorage.setItem(key,raw.replace('한글 메모','한글 메모\ud800'));
  },storeKey);
  await reload();
  const originalUnits=await raw();
  const utf16=await download(/^plantory-preservation-only-utf-16le-.*\.txt$/);
  assert.deepEqual(utf16.bytes,Buffer.concat([Buffer.from([255,254]),Buffer.from(originalUnits,'utf16le')]));
  await expectNotice('보존 전용 파일(utf-16le)');
  await fs.unlink(utf16.file);
  console.log('PASS Batch A: actual backup downloads at limit-1, limit and limit+1; exact UTF-8/UTF-16 preservation and import rejection');

  const damaged = '\ufeff{손상 원문 🌱\r\n\u0000';
  await evaluate((key,text)=>localStorage.setItem(key,text),storeKey,damaged);
  await reload();
  const recovery=await download(/^plantory-recovery-original-.*\.txt$/);
  assert.deepEqual(recovery.bytes,Buffer.from(damaged));
  assert.equal(await raw(),damaged);
  await fs.unlink(recovery.file);
  console.log('PASS Batch A: corruption recovery export preserves the exact original bytes');

  // Seed a previous reward and a completed task. Creating an event exercises reward creation plus setting changes.
  const today=await evaluate(()=>{
    const d=new Date();
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  });
  const starting=state([{...row,date:today,done:true}],{
    awards:{[past]:'daisy'},growth:{[past]:3},celebration:{remaining:[],last:3,days:{[past]:3}},
  });
  await seed(starting);
  async function eventDraft(title) {
    await draft(title,'retained details');
    await evaluate(()=>{
      document.querySelector('#typeEvent').click();
      const color=document.querySelector('#itemColor');
      color.value='#123456';
      color.dispatchEvent(new Event('input'));
      document.querySelector('#saveDefault').checked=true;
    });
  }
  const originalState=await raw();
  await eventDraft('Rollback draft');
  await evaluate(()=>{
    const original=crypto.getRandomValues;
    let calls=0;
    crypto.getRandomValues=function(buffer){
      if(++calls===2){delete crypto.getRandomValues;throw Error('synthetic pre-persist reward exception');}
      return original.call(this,buffer);
    };
  });
  await submit(1);
  await drain();
  await expectNotice('저장 작업을 완료하지 못했어요');
  assert.equal(await raw(),originalState);
  const draftState=await editorState();
  assert.equal(draftState.hidden,false);
  assert.equal(draftState.title,'Rollback draft');
  assert.equal(draftState.note,'retained details');
  await confirm(()=>evaluate(()=>document.querySelector('[data-close="editorOverlay"]').click()));
  await evaluate(()=>{
    const color=document.querySelector('#defaultTaskColor');
    color.value='#445566';
    color.dispatchEvent(new Event('input'));
  });
  await drain();
  const afterLaterSave=await saved();
  assert.deepEqual(afterLaterSave,{...starting,settings:{...settings,defaultTaskColor:'#445566'}});
  console.log('PASS Batch A: pre-persist exception rolls back tasks, settings, growth, awards and celebration; draft is retained');

  await eventDraft('Already saved draft');
  await evaluate(()=>{
    const list=document.querySelector('#homeTasks');
    list.replaceChildren=()=>{delete list.replaceChildren;throw Error('synthetic post-persist render exception');};
  });
  await submit(1);
  await drain();
  await expectNotice('기록은 저장했지만 화면을 갱신하지 못했어요.');
  const closed=await editorState();
  assert.equal(closed.hidden,true,'Committed editor must close after a render exception');
  assert.equal(closed.busy,null);
  const committed=await raw();
  const stored=JSON.parse(committed);
  const created=stored.items.filter(item=>item.title==='Already saved draft');
  assert.equal(created.length,1);
  assert.equal(created[0].type,'event');
  assert.equal(created[0].note,'retained details');
  assert.equal(stored.settings.defaultEventColor,'#123456');
  assert.equal(stored.growth[today],3);
  assert.equal(Object.keys(stored.awards).length,2);
  assert.equal(stored.awards[past],starting.awards[past]);
  assert(stored.awards[today]);
  assert(Number.isInteger(stored.celebration.days[today]));
  assert.equal(stored.celebration.days[past],3);
  await submit(1); // A stale submit from the just-committed editor cannot create another record.
  await drain();
  assert.equal(await raw(),committed);
  await reload();
  assert.equal(await raw(),committed);
  assert.equal(await evaluate(()=>document.querySelector('#plantStage').textContent),'오늘의 꽃 획득 완료');
  console.log('PASS Batch A: post-persist render failure preserves committed record and reward, warns and blocks a duplicate retry');
};

