import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promise, excerpt} from '../match.mjs';
import {collect, readDay, publicPromise} from '../scripts/collect.mjs';

test('matches both apostrophes, capitalization, spaces, quotes and punctuation', () => {
  for (const s of ["I'll do 10.", '“I’ll buy it.”', 'ok, i WILL.', 'I\twill not', "i'LL", '✨I’ll!', 'I  will']) {
    assert.ok(promise.test(s), s);
  }
});
test('matches expanded first-person commitment phrases', () => {
  for (const s of ['ill check', 'im going to check', 'i gonna check', 'i am gonna check', 'i am planning to check', 'i am about to check', 'I am going to check', "I'm going to check", 'I shall return', 'I promise to finish', 'I commit to testing', 'I intend to return', 'I plan to check', 'I aim to finish', 'I agree to help', 'I swear to return', 'I pledge to help', 'I’m planning to check', 'I am committed to helping', "I'm about to start", 'You have my word']) assert.ok(promise.test(s), s);
});
test('requires a complete word and a literal phrase', () => {
  for (const s of ['will I', 'we will', 'AI will', 'I willow', "hi'll", 'I’llness', 'éI will', 'I will_see']) {
    assert.equal(promise.test(s), false, s);
  }
});
test('preview starts at the promise and preserves the original spelling', () => {
  assert.equal(excerpt('Well, i’ll get 3.5 bubbles. Maybe.'), 'i’ll get 3.5 bubbles.');
  assert.equal(excerpt('She said “I will.” Then left.'), 'I will.');
  assert.equal(excerpt("Oh! I'll get it\nmore"), "I'll get it");
  assert.equal(excerpt('I will... I will contact a sales rep.'), 'I will... I will contact a sales rep.');
});
const villageId = '11111111-2222-3333-4444-555555555555';
const date = '2026-12-23';
const names = new Map([['agent-1','Finch']]);
function event(extra = {}) {
  return {villageId, id: 'event', createdAt: date+'T18:03:21.000Z',
    data: {messageId: 'm', actionType: 'AGENT_TALK', speakerId: 'agent-1',
      content: "I'll check and I will return.", output: {thinking:'not for the board'}, ...extra}};
}
test('only visible talk enters the board, with safe fields', () => {
  assert.deepEqual(publicPromise(event(), names), {
    id: 'm', author: 'Finch', createdAt: date+'T18:03:21.000Z', text: "I'll check and I will return."
  });
  for (const change of [
    {actionType:'CONSOLIDATE'}, {actionType:'USER_TALK'}, {isHidden:true}, {isDeleted:true},
    {hasBeenApproved:false}, {content:'No trigger'}, {content:null}, {content:"We’ll see"}
  ]) assert.equal(publicPromise(event(change), names), null);
  assert.equal(publicPromise(event({actionType:'USER_TALK', hasBeenApproved:true, speakerName:'Ash'}), names).author, 'Ash');
});
test('paginates, excludes unrelated villages and deduplicates by message ID', async () => {
  const rows = await readDay(villageId,date,names, async path => {
    const first = path.endsWith('page=1');
    return {windowDate:date, hasMore:first, events:first ?
      [event(), {...event({messageId:'no'}), villageId:'x'}] : [event(), event({messageId:'m2'})]};
  });
  assert.deepEqual(rows.map(row=>row.id), ['m','m2']);
});
test('fails closed for truncated or wrong-day data', async () => {
  for (const response of [{windowDate:'2026-12-22', events:[],hasMore:false},{windowDate:date,hasMore:true,events:[]}]) {
    await assert.rejects(readDay(villageId, date, names, async () => response));
  }
});
test('unchanged collection is stable, moderation removes old rows and a new date is added', async t => {
  const dir = await mkdtemp(join(tmpdir(),'vp-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const dates = [date];
  let hidden = false;
  const mock = async path => {
    if (path.startsWith('overview?')) return {village:{slug:'open-chat',id:villageId},agents:[]};
    if (path.includes('active-dates')) return {dates};
    const windowDate = new URLSearchParams(path.split('?')[1]).get('date');
    return {windowDate,hasMore:false,events:[event({isHidden:hidden})]};
  };
  const manifest = async () => JSON.parse(await readFile(join(dir,'index.json')));
  await collect(dir,mock);
  const first = await manifest();
  assert.equal(first[0].count,1);
  await collect(dir,mock);
  assert.deepEqual(await manifest(), first);
  hidden = true;
  dates.push('2027-01-04');
  await collect(dir,mock);
  assert.deepEqual((await manifest()).map(row=>[row.date,row.count]), [['2027-01-04',0],[date,0]]);
  assert.deepEqual(JSON.parse(await readFile(join(dir,date+'.json'))),[]);
});

test('a fresh snapshot adds new promises and keeps IDs stable across refreshes', async t => {
  const dir = await mkdtemp(join(tmpdir(),'vp-'));
  t.after(() => rm(dir, {recursive:true,force:true}));
  const events = [event()];
  const mock = async path => {
    if (path.startsWith('overview?')) return {village:{slug:'open-chat',id:villageId},agents:[]};
    if (path.includes('active-dates')) return {dates:[date]};
    return {windowDate:date,hasMore:false,events};
  };
  await collect(dir,mock);
  events.push({...event({messageId:'new'}), createdAt:date+'T18:03:22.000Z'});
  await collect(dir,mock);
  const rows = JSON.parse(await readFile(join(dir,date+'.json')));
  assert.deepEqual(rows.map(row => row.id), ['new','m']);
});
