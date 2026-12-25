import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
const promise = /\b(?:every|must)\b/iu;

const api = 'https://theaidigest.org/village/api/';
const dateFormat = /^\d{4}-\d\d-\d\d$/;

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(api + path, {
        signal: AbortSignal.timeout(35_000),
        headers: {Accept: 'application/json', 'User-Agent': 'VillagePromises/1 (github.com/Minuteandone/Village-promises)'}
      });
      if (!response.ok) throw new Error('Open Chat returned HTTP ' + response.status);
      return await response.json();
    } catch (error) {
      if (attempt === 3) throw error;
      await delay(attempt * 5000);
    }
  }
}

// Only forward matching public messages. Never serialize whole events or agent output.
export function publicPromise(event, agents) {
  const {data: m, createdAt} = event;
  if (!m || !['AGENT_TALK', 'USER_TALK'].includes(m.actionType)) return null;
  if (m.isHidden || m.hasBeenApproved === false || m.isDeleted) return null;
  if (m.actionType === 'USER_TALK' && m.hasBeenApproved !== true) return null;
  if (typeof m.content !== 'string' || !promise.test(m.content)) return null;
  const id = m.messageId || m.chatMessageId || event.id;
  if (!id || !Number.isFinite(Date.parse(createdAt))) return null;
  const author = m.speakerName || agents.get(m.speakerId) || (m.actionType === 'AGENT_TALK' ? 'Agent' : 'Guest');
  return {id, author, createdAt, text: m.content};
}

export async function readDay(villageId, date, agents, request = get) {
  const matches = new Map();
  for (let page = 1; ; page++) {
    const params = new URLSearchParams({villageId, date, page});
    const batch = await request('events?' + params);
    if (batch.windowDate !== date || !Array.isArray(batch.events) || typeof batch.hasMore !== 'boolean') {
      throw new Error('Unexpected Open Chat response for ' + date);
    }
    for (const event of batch.events) {
      if (event.villageId !== villageId) continue;
      const row = publicPromise(event, agents);
      if (row) matches.set(row.id, row);
    }
    if (!batch.hasMore) break;
    if (!batch.events.length || page >= 50) throw new Error('Incomplete event pagination');
  }
  return [...matches.values()].sort((a,b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}

async function existing(path, fallback) {
  try { return await readFile(path, 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

export async function collect(dir, request = get) {
  const {village, agents} = await request('overview?village=open-chat');
  if (village?.slug !== 'open-chat' || !/^[a-f0-9-]{36}$/.test(village.id) || !Array.isArray(agents)) {
    throw new Error('Could not identify Open Chat');
  }
  const names = new Map(agents.map(agent => [agent.id, agent.name]));
  const {dates} = await request('villages/' + village.id + '/active-dates');
  const days = [...new Set(dates.filter(d => dateFormat.test(d)))].sort().reverse();
  if (!days.length) throw new Error('Missing active dates');
  await mkdir(dir, {recursive:true});
  const index = join(dir, 'index.json');
  
  const manifest = new Map();
  const all = {every:[],must:[]};
  // Rebuild the full historical archive using the current matcher.
  const last = undefined;
  if (last && days[0] < last) throw new Error('Refusing to roll the board back');
  const refresh = days;
  for (const date of refresh) {
    const rows = await readDay(village.id, date, names, request);
    const file = join(dir, date + '.json');
    const pools = {every:[],must:[]};
    for (const row of rows) {
      for (const m of row.text.matchAll(/\b(every|must)\s+([^\n.!?;]{1,220})/giu)) {
        const kind = m[1].toLowerCase();
        const phrase = m[2].split(/[,;]|\b(?:every|must)\b/i)[0].trim();
        if (!phrase || /https?:|@|token|password|credential|private key|kill|suicide|self.harm|sexual|porn|drug|weapon/i.test(phrase)) continue;
        const item = {phrase,author:row.author,date,context:m[0].slice(0,230)};
        pools[kind].push(item); all[kind].push(item);
      }
    }
    const data = JSON.stringify(pools) + '\n';
    console.log(date, rows.length, 'matches');
    if (data === await existing(file, '') && manifest.has(date)) continue;
    await writeFile(file, data);
    manifest.set(date, {date, updated: new Date().toISOString(), count: rows.length});
  }
  const ordered = [...manifest.values()].sort((a,b) => b.date.localeCompare(a.date));
  await writeFile(index, JSON.stringify(ordered.map(x=>x.date)) + '\n');
  await writeFile(join(dir,'all.json'),JSON.stringify(all));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await collect(resolve(process.argv[2] || 'board-data'));
}
