'use strict';
/* Golub: состояние, связь и переписка. Окна, профили и вход лежат в screens.js. */

const $ = s => document.querySelector(s);
const root = document.documentElement;
const app = $('#app'), input = $('#input'), msgsBox = $('#msgs');
const wide = matchMedia('(min-width:760px)');
const finePointer = matchMedia('(pointer:fine)');
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const SPRING = 'cubic-bezier(.34,1.45,.5,1)', OUT = 'cubic-bezier(.22,1,.36,1)';
const anim = (el, frames, duration = 300, easing = OUT, more) => calm.matches || !el || !el.animate ? null : el.animate(frames, {duration, easing, ...more});
const sleep = ms => new Promise(r => setTimeout(r, ms));

const REACTIONS = ['👍','❤️','😂','🔥','😮','😢','👀','🎉','👎','💯'];
const EMOJI = '😀 😂 🤣 🙂 😉 😊 😍 😘 😎 🤓 🤔 🙄 😴 😭 😡 🥳 🙃 🤯 😱 🥺 😅 🤝 👍 👎 👌 ✌️ 🙏 👏 💪 👀 🔥 ✨ ⚡ ❤️ 💔 💯 🎉 🎂 🎁 ☕ 🍕 🍔 🍉 ⚽ 🎮 🎧 🚀 🕊️'.split(' ');
const BIG = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,3}$/u;
const HELP = 'Команды: /roll (число от 1 до 100), /coin (орёл или решка), /shrug. Оформление: **жирный**, _курсив_, ~~зачёркнутый~~, `код`, ||спойлер||';
const STICKERS = {hi:'Курлы!', love:'Люблю', lol:'Ахаха', sleep:'Сплю', cry:'Плачу', wow:'Ого!', party:'Праздник', mail:'Тебе письмо'};

const ICONS = {
  back:'<path d="M15 5l-7 7 7 7"/>',
  hash:'<path d="M5 9h15M4 15h15M10.5 4l-2 16M16 4l-2 16"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.3-4 4.2-5.8 7.5-5.8s6.2 1.8 7.5 5.8"/>',
  users:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.2 6.5-5.2s5.5 1.7 6.5 5.2M15.5 5.2a3.5 3.5 0 010 6.6M18 15c1.8.8 3 2.5 3.6 5"/>',
  userplus:'<circle cx="10" cy="8" r="4"/><path d="M3 20.5c1.2-4 3.8-5.8 7-5.8 2 0 3.700.7 5 2M19 10v6M16 13h6"/>',
  bookmark:'<path d="M6.500 4h11v16.500L12 16.500l-5.500 4z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.500V5M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300L7 7M17 17l1.700 1.700M5.300 18.700L7 17M17 7l1.700-1.700"/>',
  moon:'<path d="M19.500 14.500A8 8 0 019.500 4.500a8 8 0 1010 10z"/>',
  search:'<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  send:'<path d="M12 19V5.500M6 11l6-6 6 6"/>',
  clip:'<path d="M19.500 11.500L12 19a5 5 0 01-7-7l8-8a3.300 3.300 0 014.700 4.700l-8 8a1.700 1.700 0 01-2.400-2.400l7-7"/>',
  smile:'<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.500c2 2.500 5 2.500 7 0M9 9.500v.5M15 9.500v.5"/>',
  mic:'<rect x="9" y="3.500" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0013 0M12 18v3"/>',
  play:'<path fill="currentColor" d="M8.500 6v12l10-6z"/>',
  pause:'<path stroke-width="3.200" d="M9 6.500v11M15 6.500v11"/>',
  file:'<path d="M7 3.500h7l4 4V20.500H7zM14 3.500V8h4"/>',
  reply:'<path d="M10 6l-5.500 5.500L10 17M4.500 11.500H13c4 0 6.500 2.500 6.500 7"/>',
  forward:'<path d="M14 6l5.500 5.500L14 17M19.500 11.500H11c-4 0-6.500 2.500-6.500 7"/>',
  edit:'<path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/>',
  trash:'<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2.500"/><path d="M15 9V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7a2 2 0 002 2h3"/>',
  pin:'<path d="M9 4h6l-.700 6 3.200 3.500h-11L9.700 10zM12 13.500V21"/>',
  x:'<path d="M6 6l12 12M18 6L6 18"/>',
  check:'<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  checks:'<path d="M2.500 12.500L7 17l9.500-9.500M12 16l1 1 9-9.500"/>',
  clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',
  down:'<path d="M6 9.500l6 6 6-6"/>',
  info:'<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.2"/>',
  sliders:'<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>',
  exit:'<path d="M13 4H5v16h8M10 12h10M17 8.500l3.500 3.500-3.500 3.500"/>',
  bell:'<path d="M6 16.500v-6a6 6 0 0112 0v6l1.500 2h-15zM10 21h4"/>',
  belloff:'<path d="M8 6.500a6 6 0 0110 4v5M16 18.500H4.500l1.500-2v-6M10 21h4M4 4l16 16"/>',
  camera:'<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  phone:'<path d="M6.5 3.5h3l1.5 4-2 1.7a14 14 0 005.8 5.8l1.7-2 4 1.5v3a2 2 0 01-2.2 2A16.3 16.3 0 014.5 5.7a2 2 0 012-2.2z"/>',
  screen:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M10 9l2 2 3-3"/>',
  micOff:'<path d="M9 9v2.5a3 3 0 005.1 2.1M15 9V6a3 3 0 00-5.8-1M5.5 11.5a6.5 6.5 0 0011 4.6M12 18v3M8.5 21h7M3 3l18 18"/>',
  sparkles:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 14l1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14z"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>',
  volume:'<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4 4 0 010 6M18 6.500a7.500 7.500 0 010 11"/>',
  refresh:'<path d="M19 12a7 7 0 11-2.200-5.100M17 3.500v4h-4"/>'
};

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (v === undefined || v === null) continue;
    if (k === 'on') for (const e in v) el.addEventListener(e, v[e]);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.includes('-') || !(k in el)) el.setAttribute(k, v);
    else el[k] = v;
  }
  el.append(...kids.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
  return el;
}
const svg = name => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
function ic(name) { const s = h('span', {class:'ic'}); s.innerHTML = svg(name); return s; }
function bird(size) { const s = h('span', {class:'ic'}); s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><use href="#pigeon"/></svg>`; return s; }
const dots = () => h('span', {class:'dots'}, h('i'), h('i'), h('i'));

const prefs = (() => { try { return JSON.parse(localStorage.getItem('golub.prefs')) || {}; } catch { return {}; } })();
prefs.muted = prefs.muted || [];
prefs.pinned = prefs.pinned || [];
const savePrefs = () => { try { localStorage.setItem('golub.prefs', JSON.stringify(prefs)); } catch {} };
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);

/* ---------- состояние ---------- */
const S = {me:null, users:new Map(), chats:new Map(), msgs:new Map(), reads:{}, typing:new Map()};
const UI = {tab:'all', chat:null, query:'', reply:null, edit:null, tray:[], draftBefore:'', drafts:Object.create(null), info:false, unreadFrom:null, below:0, wanted:null, panel:null, opening:false};
let callState = {phase:'idle'};
let stick = true, raf = 0, lastTypingSent = 0, booted = false;
const cache = new Map(), listCache = new Map(), shown = new Set(), popped = new Set(), previews = new Map();

const user = id => S.users.get(id) || {id, name:'Кто-то', username:'', bio:'', status:'', avatar:''};
const msgsOf = id => S.msgs.get(id) || [];
const lastOf = id => { const l = msgsOf(id); return l[l.length - 1]; };
const findMsg = (chat, id) => msgsOf(chat).find(m => m.id === id);
const readTs = (chat, uid) => (S.reads[chat] && S.reads[chat][uid]) || 0;
const unread = id => { const t = readTs(id, S.me); return msgsOf(id).reduce((n, m) => n + (m.ts > t && m.uid !== S.me ? 1 : 0), 0); };
const peer = c => user(c.members.find(x => x !== S.me) || S.me);
const title = c => c.type === 'dm' ? peer(c).name : c.type === 'saved' ? 'Избранное' : c.name;
const people = c => c.type === 'group' || c.type === 'dm' ? c.members.map(user) : [...S.users.values()].filter(u => !u.gone);
const isMuted = id => prefs.muted.includes(id);
const mentionsMe = m => !!m.text && !!user(S.me).username && new RegExp(`@${user(S.me).username}(?![a-zA-Z0-9_])`, 'i').test(m.text);
const typers = id => [...(S.typing.get(id) || [])].filter(([u, until]) => until > Date.now() && u !== S.me).map(([u]) => user(u).name);
const canManage = c => (c.type === 'channel' || c.type === 'group') && (c.by === S.me || !!user(S.me).owner);

const hm = ts => new Date(ts).toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'});
const dayKey = ts => new Date(ts).toDateString();
function dayLabel(ts) {
  const d = new Date(ts), now = new Date(), y = new Date(); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Сегодня';
  if (d.toDateString() === y.toDateString()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', d.getFullYear() === now.getFullYear() ? {day:'numeric', month:'long'} : {day:'numeric', month:'long', year:'numeric'});
}
function shortTime(ts) {
  const d = new Date(ts);
  if (d.toDateString() === new Date().toDateString()) return hm(ts);
  if (Date.now() - ts < 6 * 864e5) return d.toLocaleDateString('ru-RU', {weekday:'short'});
  return d.toLocaleDateString('ru-RU', {day:'2-digit', month:'2-digit'});
}
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return `${n} ${a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many}`; };
function seen(u) {
  if (u.gone) return 'аккаунт удалён';
  if (u.online) return 'в сети';
  if (!u.lastSeen) return 'не в сети';
  const mins = Math.floor((Date.now() - u.lastSeen) / 60000);
  if (mins < 1) return 'был(а) только что';
  if (mins < 60) return `был(а) ${plural(mins, 'минуту', 'минуты', 'минут')} назад`;
  return dayKey(u.lastSeen) === dayKey(Date.now()) ? `был(а) в ${hm(u.lastSeen)}` : `был(а) ${new Date(u.lastSeen).toLocaleDateString('ru-RU', {day:'numeric', month:'long'})}`;
}
const hash = s => [...s].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);
const bytes = n => n < 1024 ? n + ' Б' : n < 1048576 ? Math.round(n / 1024) + ' КБ' : (n / 1048576).toFixed(1).replace('.', ',') + ' МБ';
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const plain = t => (t || '').replace(/\|\|[\s\S]+?\|\|/g, '▒▒▒').replace(/```|`|\*\*|~~/g, '');
const preview = m => m.sticker ? 'Стикер' : m.voice ? 'Голосовое сообщение' : m.text ? plain(m.text) : m.img ? 'Фото' : m.file ? m.file.name : '';

/* ---------- аватарки и стикеры ---------- */
const box = (size, cls, inner) => h('span', {class:'av ' + cls, style:`width:${size}px;height:${size}px;font-size:${Math.round(size * .4)}px`}, inner);
const letter = s => h('span', null, ([...(s || '?')][0] || '?').toUpperCase());
function userAv(u, size = 48, dot = false) {
  const inner = u.avatar ? h('img', {src:previews.get(u.avatar) || u.avatar, alt:''}) : letter(u.name);
  return h('span', {class:'avw'}, box(size, 'av' + hash(u.id) % 6, inner), dot && !u.gone ? h('i', {class:'dot' + (u.online ? ' on' : '')}) : null);
}
function chatAv(c, size = 48) {
  if (c.type === 'dm') return userAv(peer(c), size, true);
  if (c.type === 'group') return h('span', {class:'avw'}, box(size, 'av' + hash(c.id) % 6, letter(c.name)));
  return h('span', {class:'avw'}, box(size, c.type === 'saved' ? 'av0' : 'av-ch', ic(c.type === 'saved' ? 'bookmark' : 'hash')));
}

function stickerSvg(kind) {
  if (!STICKERS[kind]) return '';
  const K = '#0b0b0c';
  const arc = d => `<path fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" d="${d}"/>`;
  const happy = arc('M20 16q3.5-4.5 7 0'), closed = arc('M20 14q3.5 3 7 0');
  const eye = {
    love:'<path fill="#fff" d="M23.5 18.5c-6-3.6-5.4-8.5-2.4-8.5 1.5 0 2.2 1 2.4 2 .2-1 .9-2 2.4-2 3 0 3.6 4.9-2.4 8.5z"/>',
    lol:happy, party:happy, sleep:closed, cry:closed
  }[kind] || `<circle cx="23.5" cy="14.5" r="2.8" fill="#fff"/><circle cx="23" cy="14.5" r="1.3" fill="${K}"/>`;
  const text = (x, y, size, t, cls = '') => `<text class="${cls}" x="${x}" y="${y}" font-family="system-ui,sans-serif" font-weight="800" font-size="${size}" fill="${K}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke" text-anchor="middle">${t}</text>`;
  const heart = (x, y, cls) => `<g transform="translate(${x} ${y})"><path class="fx ${cls}" fill="${K}" d="M0 0c-7-4.5-6.5-11-2.5-11C-.8-11 0-9.8 0-8.8c.2-1 .8-2.2 2.5-2.2 4 0 4.5 6.5-2.5 11z"/></g>`;
  const tear = (x, cls) => `<path class="fx ${cls}" fill="${K}" d="M${x} 43q-6 8 0 10 6-2 0-10z"/>`;
  const extra = {
    hi:`<g class="prop">${text(77, 29, 15, 'курлы!')}</g>`,
    love:heart(92, 46, '') + heart(103, 70, 'd1') + heart(80, 28, 'd2'),
    lol:`<g class="prop">${text(82, 28, 15, 'ахах')}</g>`,
    sleep:text(84, 46, 13, 'z', 'fx') + text(95, 35, 16, 'z', 'fx d1') + text(91, 21, 19, 'Z', 'fx d2'),
    cry:tear(45, '') + tear(56, 'd1'),
    wow:text(91, 40, 34, '!', 'fx'),
    party:[[18,28,''],[30,14,'d1'],[82,16,'d2'],[100,36,'d1'],[94,18,''],[20,50,'d2']].map(([x, y, d]) => `<rect class="fx ${d}" x="${x}" y="${y}" width="5" height="9" rx="1.5" fill="${K}"/>`).join(''),
    mail:`<g class="prop"><rect x="8" y="44" width="31" height="21" rx="3" fill="#fff" stroke="${K}" stroke-width="3"/><path fill="none" stroke="${K}" stroke-width="3" d="M10 47l13.5 10L37 47"/></g>`
  }[kind];
  const hat = kind === 'party' ? `<path fill="${K}" d="M38 33L47 6 63 29z"/><path stroke="#fff" stroke-width="2.6" d="M42 23l16-2M45 14l8-1"/>` : '';
  return `<svg class="stk s-${kind}" viewBox="0 0 120 120" role="img" aria-label="${STICKERS[kind]}"><circle cx="60" cy="60" r="57" fill="#fff" stroke="${K}" stroke-width="3.5"/><g class="all"><g transform="translate(16 18) scale(1.4)">
<path fill="${K}" d="M40 38L62 47 57 56 36 49z"/><path fill="${K}" d="M17 26C11 40 21 52 34 52C45 52 53 45 51 37C48 29 38 28 32 22L31 14z"/>
<circle cx="24" cy="17" r="10" fill="${K}"/><path fill="${K}" d="M16 14L5 20 16 23z"/><ellipse cx="15.5" cy="15.5" rx="2.8" ry="1.8" fill="#fff" stroke="${K}"/>
<g class="eye">${eye}</g><path fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" d="M18 28C23 31 29 30 32.5 25M18 32.5C24 36 31 34.5 35.5 29"/>
<g class="wing"><path fill="#fff" stroke="${K}" stroke-width="1.2" d="M27 36C36 31 47 34 52 44C42 47.5 31 45 27 36z"/><path stroke="${K}" stroke-width="2.6" d="M37 34L33.5 43M43.5 35.5L40.5 45.5"/></g>
<path fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round" d="M28 52L27 59M36 52L37 59M23.5 59.5H30M34.5 59.5H41"/></g>${hat}</g>${extra}</svg>`;
}
function stickerEl(kind) { const s = h('span'); s.innerHTML = stickerSvg(kind); return s.firstElementChild || h('span', null, 'Стикер'); }

/* ---------- оформление текста ---------- */
const RICH = /```\n?([\s\S]+?)```|`([^`\n]+)`|\*\*(\S[\s\S]*?)\*\*|~~(\S[\s\S]*?)~~|\|\|([\s\S]+?)\|\||(^|[^\p{L}\p{N}_])_([^_\s][^_\n]*)_(?![\p{L}\p{N}_])|(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]'])|(^|[^\p{L}\p{N}_.\/])@([a-zA-Z0-9_]{3,20})/gu;
function rich(text, depth = 0) {
  const out = document.createDocumentFragment();
  if (depth > 3) { out.append(text); return out; }
  let i = 0;
  for (const m of text.matchAll(RICH)) {
    const [all, block, code, bold, strike, spoiler, pre1, italic, url, pre2, at] = m;
    out.append(text.slice(i, m.index));
    if (block !== undefined) out.append(h('pre', null, h('code', null, block.replace(/\n$/, ''))));
    else if (code !== undefined) out.append(h('code', null, code));
    else if (bold !== undefined) out.append(h('b', null, rich(bold, depth + 1)));
    else if (strike !== undefined) out.append(h('s', null, rich(strike, depth + 1)));
    else if (spoiler !== undefined) out.append(h('span', {class:'spoiler', title:'Спойлер', on:{click:e => { if (!e.currentTarget.classList.contains('open')) { e.stopPropagation(); e.currentTarget.classList.add('open'); } }}}, h('span', null, rich(spoiler, depth + 1))));
    else if (italic !== undefined) out.append(pre1, h('i', null, rich(italic, depth + 1)));
    else if (url !== undefined) out.append(h('a', {href:url, target:'_blank', rel:'noopener noreferrer'}, url));
    else {
      const u = [...S.users.values()].find(x => x.username === at.toLowerCase());
      out.append(pre2, u ? h('span', {class:'mention' + (u.id === S.me ? ' me' : ''), on:{click:e => { e.stopPropagation(); profileSheet(u.id); }}}, '@' + at) : '@' + at);
    }
    i = m.index + all.length;
  }
  out.append(text.slice(i));
  return out;
}

/* ---------- связь: WebSocket, а если его не пропускают, то длинные опросы ---------- */
const net = (() => {
  let ws = null, conn = null, polling = false, seq = 0, tries = 0, fails = 0;
  const waiting = new Map();
  const lost = () => new Error('Нет связи с сервером');
  async function api(url, opts) {
    const r = await fetch(url, opts).catch(() => { throw lost(); });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'Сервер не отвечает как надо'), {status:r.status});
    return j;
  }
  const post = (url, body) => api(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body || {})});
  const online = ok => { $('#banner').hidden = ok; };
  const retry = () => setTimeout(connect, Math.min(600 * 2 ** tries++, 8000));

  async function connect() {
    let me;
    try { me = await api('/api/me'); }
    catch (e) { if (e.status === 401) return location.reload(); online(false); return retry(); }
    if (polling) return poll();
    const sock = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?t=${me.ticket}`);
    let opened = false;
    const giveUp = setTimeout(() => { if (!opened) sock.close(); }, 6000);
    sock.onopen = () => { opened = true; clearTimeout(giveUp); tries = fails = 0; online(true); };
    sock.onmessage = e => {
      const ev = JSON.parse(e.data);
      if (ev.type !== 'reply') return apply(ev);
      const w = waiting.get(ev.rid); waiting.delete(ev.rid);
      if (w) ev.ok ? w.res(ev) : w.rej(new Error(ev.error));
    };
    sock.onclose = () => {
      clearTimeout(giveUp);
      if (ws !== sock) return;
      ws = null;
      for (const w of waiting.values()) w.rej(lost());
      waiting.clear();
      online(false);
      if (!opened && ++fails >= 2) polling = true;
      retry();
    };
  }
  async function poll() {
    for (;;) {
      try {
        const r = await api('/api/poll' + (conn ? '?conn=' + conn : ''));
        conn = r.conn; tries = 0; online(true);
        r.events.forEach(apply);
      } catch (e) {
        if (e.status === 401) return location.reload();
        conn = null; online(false);
        await sleep(Math.min(600 * 2 ** tries++, 8000));
      }
    }
  }
  return {
    api, post, connect,
    async start() {
      try { await api('/api/me'); }
      catch (e) { if (e.status === 401) return showAuth(); online(false); await sleep(1500); return this.start(); }
      connect();
    },
    act(type, data = {}) {
      if (polling) {
        if (!conn) return Promise.reject(lost());
        return post('/api/act', {...data, type, conn}).then(r => { if (!r.ok) throw new Error(r.error); return r; });
      }
      if (!ws || ws.readyState !== 1) return Promise.reject(lost());
      return new Promise((res, rej) => { const rid = ++seq; waiting.set(rid, {res, rej}); ws.send(JSON.stringify({...data, type, rid})); });
    },
    upload(blob, name, type, progress) {
      return new Promise((res, rej) => {
        const x = new XMLHttpRequest();
        x.open('POST', '/api/upload?name=' + encodeURIComponent(name || ''));
        x.setRequestHeader('Content-Type', type);
        if (progress) x.upload.onprogress = e => e.lengthComputable && progress(e.loaded / e.total);
        x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch {} x.status === 200 ? res(j) : rej(new Error(j.error || 'Файл не загрузился')); };
        x.onerror = () => rej(lost());
        x.send(blob);
      });
    }
  };
})();

/* ---------- события с сервера ---------- */
function upsert(m) {
  let list = S.msgs.get(m.chat);
  if (!list) S.msgs.set(m.chat, list = []);
  const i = list.findIndex(x => x.id === m.id || (m.cid && x.cid === m.cid && x.uid === m.uid));
  if (i >= 0) { list[i] = m; return false; }
  list.push(m);
  return true;
}
function apply(ev) {
  if (ev.type === 'init') {
    const unsent = [...S.msgs.values()].flat().filter(m => m.pending || m.failed);
    S.me = ev.me;
    S.users = new Map(ev.users.map(u => [u.id, u]));
    S.chats = new Map(ev.chats.map(c => [c.id, c]));
    S.msgs = new Map(Object.entries(ev.msgs));
    S.reads = ev.reads || {};
    S.typing = new Map();
    for (const m of unsent) if (S.chats.has(m.chat) && !msgsOf(m.chat).some(x => x.cid === m.cid)) upsert(m);
    if (UI.chat && !S.chats.has(UI.chat)) closeChat();
    if (!booted) { booted = true; ready(); }
    else if (UI.chat) markReadSoon();
  } else if (ev.type === 'msg') {
    const m = ev.msg;
    const old = msgsOf(m.chat).find(x => x.id === m.id);
    if (old) for (const [e, ids] of Object.entries(m.reactions || {})) if (ids.length > (old.reactions?.[e]?.length || 0)) popped.add(m.id + e);
    const fresh = upsert(m);
    S.typing.get(m.chat)?.delete(m.uid);
    if (fresh) {
      if (m.chat === UI.chat) { if (m.uid !== S.me && !stick) UI.below++; markReadSoon(); }
      if (m.uid !== S.me) notify(m);
    }
  } else if (ev.type === 'del') {
    const drop = () => { S.msgs.set(ev.chat, msgsOf(ev.chat).filter(m => m.id !== ev.id)); schedule(); };
    if (UI.reply === ev.id || UI.edit === ev.id) cancelCtx();
    const el = ev.chat === UI.chat && msgsBox.querySelector(`[data-id="${CSS.escape(ev.id)}"]`);
    const a = el && anim(el, [{opacity:1, transform:'none', height:el.offsetHeight + 'px'}, {opacity:0, transform:'scale(.5) rotate(-4deg)', height:'0px', marginTop:0}], 300, 'ease-in', {fill:'forwards'});
    return a ? void setTimeout(drop, 290) : drop();
  } else if (ev.type === 'chat') {
    S.chats.set(ev.chat.id, ev.chat);
    if (ev.msgs) S.msgs.set(ev.chat.id, ev.msgs);
    if (UI.wanted === ev.chat.id) { UI.wanted = null; openChat(ev.chat.id); }
  } else if (ev.type === 'drop') {
    S.chats.delete(ev.chat); S.msgs.delete(ev.chat);
    if (UI.chat === ev.chat) { UI.chat = null; UI.info = false; toast('Этот чат больше недоступен'); }
  } else if (ev.type === 'user') {
    const known = S.users.has(ev.user.id);
    S.users.set(ev.user.id, ev.user);
    if (!known && booted && ev.user.id !== S.me) { toast(`${ev.user.name} теперь в Golub`); coo(); }
  } else if (ev.type === 'rtc') {
    handleRtc(ev).catch(e => { toast(e.message || 'Ошибка звонка'); finishCall(false); });
  } else if (ev.type === 'read') (S.reads[ev.chat] || (S.reads[ev.chat] = {}))[ev.uid] = ev.ts;
  else if (ev.type === 'typing') {
    if (!S.typing.has(ev.chat)) S.typing.set(ev.chat, new Map());
    S.typing.get(ev.chat).set(ev.uid, Date.now() + 3500);
    setTimeout(schedule, 3600);
  }
  schedule();
}

/* ---------- отрисовка ---------- */
function schedule() { if (!raf) raf = document.hidden ? setTimeout(render, 60) : requestAnimationFrame(render); }
function render() {
  raf = 0;
  if (!S.me) return;
  renderRail(); renderList(); renderMeBar(); renderChat(); renderInfo();
}
// Переставляем только то, что изменилось: так анимации не проигрываются заново при каждом событии.
function patch(parent, nodes) {
  const keep = new Set(nodes);
  for (const child of [...parent.children]) if (!keep.has(child)) child.remove();
  nodes.forEach((n, i) => { if (parent.children[i] !== n) parent.insertBefore(n, parent.children[i] || null); });
}
function keyed(map, key, sig, make) {
  const hit = map.get(key);
  if (hit && hit.sig === sig) return hit.el;
  const el = make();
  if (!hit) { map.set(key, {sig, el}); return el; }
  hit.sig = sig;
  hit.el.className = el.className;
  for (const a of ['data-id', 'aria-current']) if (el.hasAttribute(a)) hit.el.setAttribute(a, el.getAttribute(a));
  hit.el.replaceChildren(...el.childNodes);
  return hit.el;
}

function setBadge(el, n) {
  let b = el.querySelector('.badge');
  if (!n) { b?.remove(); return; }
  const text = n > 99 ? '99+' : String(n);
  if (!b) el.append(b = h('span', {class:'badge'}));
  if (b.textContent !== text) { b.textContent = text; anim(b, [{transform:'scale(1.7)'}, {transform:'scale(1)'}], 420, SPRING); }
}
function renderRail() {
  const n = {all:0, channels:0, groups:0, dms:0};
  for (const c of S.chats.values()) {
    if (isMuted(c.id)) continue;
    const u = unread(c.id), tab = {channel:'channels', group:'groups', dm:'dms'}[c.type];
    n.all += u;
    if (tab) n[tab] += u;
  }
  let active = null;
  document.querySelectorAll('.rail [data-tab]').forEach(b => {
    const on = UI.tab === b.dataset.tab;
    if (on) active = b;
    b.setAttribute('aria-current', String(on));
    setBadge(b, n[b.dataset.tab]);
  });
  const mark = $('#railMark');
  if (active) { mark.style.opacity = 1; mark.style.transform = `translateY(${active.offsetTop + (active.offsetHeight - 22) / 2}px)`; }
  $('#btnSaved').setAttribute('aria-current', String(S.chats.get(UI.chat)?.type === 'saved'));
  $('#modeLine').textContent = `${[...S.users.values()].filter(u => u.online).length} в сети`;
  document.title = n.all ? `(${n.all}) Golub` : 'Golub';
}

const tickState = (c, m) => m.failed ? 'failed' : m.pending ? 'clock' : Object.entries(S.reads[c.id] || {}).some(([u, t]) => u !== S.me && t >= m.ts) ? 'checks' : 'check';
const ticks = (c, m) => m.failed ? h('b', {title:'Не отправлено'}, '!') : ic(tickState(c, m));

function chatItem(c) {
  const last = lastOf(c.id), n = unread(c.id), ty = typers(c.id), draft = c.id !== UI.chat && UI.drafts[c.id];
  const muted = isMuted(c.id), pinned = prefs.pinned.includes(c.id);
  const text = ty.length ? (c.type === 'dm' ? 'печатает…' : `${ty[0]} печатает…`)
    : draft ? draft
    : last ? (last.uid === S.me ? 'Вы: ' : c.type === 'channel' || c.type === 'group' ? user(last.uid).name + ': ' : '') + preview(last)
    : c.type === 'channel' ? c.about || 'Пока тихо' : c.type === 'group' ? 'Новая группа' : c.type === 'saved' ? 'Заметки для себя' : 'Напишите первым';
  const sig = JSON.stringify([title(c), text, !!draft, ty.length, n, muted, pinned, c.id === UI.chat, last && [shortTime(last.ts), last.uid === S.me ? tickState(c, last) : ''], c.type === 'dm' && [peer(c).avatar, peer(c).online]]);
  return keyed(listCache, 'c' + c.id, sig, () => h('button', {type:'button', class:'item', 'data-chat':c.id, 'aria-current':String(c.id === UI.chat), on:{click:() => openChat(c.id)}},
    chatAv(c),
    h('span', {class:'mid'},
      h('span', {class:'name'}, h('span', null, title(c)), muted ? ic('belloff') : null),
      h('span', {class:'prev' + (ty.length ? ' typing' : '')}, draft && !ty.length ? h('b', null, 'Черновик: ') : null, text)),
    h('span', {class:'side'}, h('time', null, last ? shortTime(last.ts) : ''),
      n ? h('span', {class:'count' + (muted ? ' quiet' : '')}, n > 99 ? '99+' : n)
        : pinned ? ic('pin') : last && last.uid === S.me && c.type !== 'saved' ? ticks(c, last) : null)));
}
function personRow(u, fn) {
  return h('button', {type:'button', class:'item', on:{click:fn}}, userAv(u, 44, true),
    h('span', {class:'mid'},
      h('span', {class:'name'}, h('span', null, u.name), u.owner ? h('em', {class:'tag'}, 'владелец') : null),
      h('span', {class:'prev'}, u.id === S.me ? 'это вы' : u.status || '@' + u.username)));
}
const section = (key, label) => keyed(listCache, key, label, () => h('h2', {class:'section'}, label));
function renderList() {
  const q = UI.query.trim().toLowerCase(), bare = q.replace(/^@/, '');
  const match = u => u.name.toLowerCase().includes(bare) || u.username.includes(bare);
  const order = {saved:0, dm:1, group:2, channel:3};
  const only = {channels:'channel', groups:'group', dms:'dm'}[UI.tab];
  let chats = [...S.chats.values()].filter(c => c.type !== 'dm' || lastOf(c.id) || c.id === UI.chat || prefs.pinned.includes(c.id));
  if (only) chats = chats.filter(c => c.type === only);
  if (q) chats = chats.filter(c => c.type === 'dm' ? match(peer(c)) : title(c).toLowerCase().includes(q));
  const at = c => lastOf(c.id)?.ts || c.at || 0, pin = c => prefs.pinned.includes(c.id) ? 1 : 0;
  chats.sort((a, b) => pin(b) - pin(a) || at(b) - at(a) || order[a.type] - order[b.type]);
  const nodes = chats.map(chatItem);
  if (UI.tab === 'all' || UI.tab === 'dms') {
    const have = new Set(chats.filter(c => c.type === 'dm').map(c => peer(c).id));
    const others = [...S.users.values()].filter(u => u.id !== S.me && !u.gone && !have.has(u.id) && (!q || match(u)));
    if (others.length) nodes.push(section('h-people', 'Люди'), ...others.map(u => keyed(listCache, 'p' + u.id, JSON.stringify([u.name, u.username, u.status, u.avatar, u.online]), () => personRow(u, () => openDm(u.id)))));
  }
  if (q.length > 1) {
    const hits = [];
    for (const c of S.chats.values()) for (const m of msgsOf(c.id)) if (m.text && m.text.toLowerCase().includes(q)) hits.push([c, m]);
    hits.sort((a, b) => b[1].ts - a[1].ts);
    if (hits.length) nodes.push(section('h-found', 'Сообщения'), ...hits.slice(0, 30).map(([c, m]) => keyed(listCache, 'f' + m.id, m.text + title(c), () =>
      h('button', {type:'button', class:'item', on:{click:() => { openChat(c.id); jumpTo(m.id); }}},
        chatAv(c, 40), h('span', {class:'mid'}, h('span', {class:'name'}, h('span', null, title(c))), h('span', {class:'prev'}, plain(m.text))), h('span', {class:'side'}, shortTime(m.ts))))));
  }
  if (!nodes.length) {
    const why = q ? 'Ничего не нашлось.' : UI.tab === 'groups' ? 'Групп пока нет. Создайте первую кнопкой «+».' : UI.tab === 'dms' ? 'Пока никого. Пригласите друга, и он появится здесь.' : 'Пока пусто.';
    nodes.push(keyed(listCache, 'nothing', why, () => h('p', {class:'nothing'}, why)));
  }
  const list = $('#chats'), top = list.scrollTop;
  const before = new Map([...list.children].map(n => [n, n.offsetTop]));
  patch(list, nodes);
  list.scrollTop = top;
  if (before.size) for (const n of nodes) {
    const was = before.get(n);
    if (was === undefined) anim(n, [{opacity:0, transform:'translateX(-28px)'}, {opacity:1, transform:'none'}], 360);
    else if (was !== n.offsetTop) anim(n, [{transform:`translateY(${was - n.offsetTop}px)`}, {transform:'none'}], 460);
  }
}
function renderMeBar() {
  const u = S.users.get(S.me); if (!u) return;
  patch($('#meBar'), [keyed(listCache, 'me', JSON.stringify([u.name, u.username, u.status, u.avatar]), () => h('button', {type:'button', class:'item', 'aria-label':'Профиль и настройки', on:{click:() => settingsSheet()}},
    userAv(u, 38, true), h('span', {class:'mid'}, h('span', {class:'name'}, h('span', null, u.name)), h('span', {class:'prev'}, u.status || '@' + u.username)), ic('sliders')))]);
}

let headSig = '', pinSig = '', ctxSig = '', infoSig = '';
function renderHead(c) {
  const ty = typers(c.id);
  let sub;
  if (ty.length) sub = c.type === 'dm' ? 'печатает' : `${ty.join(', ')} ${ty.length > 1 ? 'печатают' : 'печатает'}`;
  else if (c.type === 'saved') sub = 'видите только вы';
  else if (c.type === 'dm') sub = seen(peer(c));
  else { const all = people(c); sub = `${plural(all.length, 'участник', 'участника', 'участников')}, ${all.filter(u => u.online).length} в сети`; }
  const sig = JSON.stringify([c.id, title(c), sub, ty.length, c.type === 'dm' && [peer(c).avatar, peer(c).online]]);
  if (sig === headSig) return;
  headSig = sig;
  $('#chatHead').replaceChildren(
    h('button', {type:'button', class:'ib back', 'aria-label':'Назад', on:{click:goBack}}, ic('back')),
    h('button', {type:'button', class:'head-main', on:{click:toggleInfo}}, chatAv(c, 40),
      h('span', {class:'mid'}, h('span', {class:'name'}, h('span', null, title(c))), h('span', {class:'prev' + (ty.length ? ' typing' : '')}, sub, ty.length ? dots() : null))),
    c.type === 'dm' ? h('button', {type:'button', class:'ib call-start', 'aria-label':'Начать звонок', title:'Аудиозвонок', on:{click:() => startCall(c.id, false)}}, ic('phone')) : null,
    c.type === 'dm' ? h('button', {type:'button', class:'ib call-start', 'aria-label':'Видеозвонок', title:'Видеозвонок', on:{click:() => startCall(c.id, true)}}, ic('camera')) : null,
    h('button', {type:'button', class:'ib', 'aria-label':'О чате', title:'О чате', on:{click:toggleInfo}}, ic('info')));
}
function renderPin(c) {
  const m = c.pinned && findMsg(c.id, c.pinned), bar = $('#pinbar');
  bar.hidden = !m;
  const sig = m ? c.id + m.id + preview(m) : '';
  if (sig === pinSig) return;
  pinSig = sig;
  if (!m) return bar.replaceChildren();
  bar.replaceChildren(ic('pin'),
    h('button', {type:'button', class:'go', on:{click:() => jumpTo(m.id)}}, h('b', null, 'Закреплено'), h('span', null, preview(m))),
    h('button', {type:'button', class:'ib', 'aria-label':'Открепить', on:{click:() => run('pin', {chat:c.id, id:null})}}, ic('x')));
}

function photoEl(m) {
  const img = h('img', {class:'photo', src:previews.get(m.img) || m.img, alt:'Фото', on:{load:() => { if (stick) toBottom(); }, click:e => openPhoto(e.currentTarget.src, e.currentTarget)}});
  if (!m.pending) return img;
  return h('span', {class:'uploading'}, img, h('i', {class:'ring', style:`--p:${Math.max(8, Math.round((m.progress || 0) * 100))}`}));
}
function voiceEl(m) {
  const key = m.cid || m.id, peaks = m.voice.peaks?.length ? m.voice.peaks : Array(30).fill(30);
  return h('div', {class:'voice', 'data-voice':key, 'data-dur':m.voice.dur},
    h('button', {type:'button', class:'play', 'aria-label':'Слушать', on:{click:() => playVoice(key, m.voice.url)}}, ic('play')),
    h('div', {class:'wave', on:{click:e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); playVoice(key, m.voice.url, (e.clientX - r.left) / r.width); }}},
      peaks.map(p => h('i', {style:`height:${Math.max(12, p)}%`}))),
    h('time', null, mmss(m.voice.dur)));
}
function fileEl(m) {
  const inner = [h('span', {class:'box'}, ic(m.pending ? 'clock' : 'file')), h('span', null, h('b', null, m.file.name), h('small', null, m.pending ? `Загружается… ${Math.round((m.progress || 0) * 100)}%` : bytes(m.file.size)))];
  return m.pending || m.failed ? h('div', {class:'doc'}, inner) : h('a', {class:'doc', href:m.file.url, download:m.file.name}, inner);
}
function msgEl(c, m, replied, first, last) {
  const mine = m.uid === S.me, u = user(m.uid), many = c.type === 'channel' || c.type === 'group';
  const body = [];
  if (first && !mine && many && !m.sticker) body.push(h('button', {type:'button', class:'who', on:{click:() => profileSheet(u.id)}}, u.name));
  if (m.fwd) body.push(h('div', {class:'fwd'}, ic('forward'), 'Переслано от ' + user(m.fwd).name));
  if (m.replyTo) body.push(h('button', {type:'button', class:'quote', on:{click:() => jumpTo(m.replyTo)}},
    h('b', null, replied ? user(replied.uid).name : 'Сообщение'), h('span', null, replied ? preview(replied) : 'удалено')));
  const meta = h('span', {class:'meta'}, m.edited ? 'изм. ' : null, h('time', null, hm(m.ts)), mine && c.type !== 'saved' ? ticks(c, m) : null);
  if (m.sticker) body.push(stickerEl(m.sticker), h('span', {class:'sticker-meta'}, meta));
  else {
    if (m.img) body.push(photoEl(m));
    if (m.voice) body.push(voiceEl(m));
    if (m.file) body.push(fileEl(m));
    const big = !m.replyTo && !m.img && !m.file && !m.voice && !m.fwd && BIG.test(m.text || '');
    body.push(h('div', {class:'text' + (big ? ' big' : '')}, rich(m.text || ''), meta));
  }
  const reacts = Object.entries(m.reactions || {});
  if (reacts.length) body.push(h('div', {class:'reacts'}, reacts.map(([e, ids]) => {
    const chip = h('button', {type:'button', class:'react' + (ids.includes(S.me) ? ' on' : ''), title:ids.map(i => user(i).name).join(', '), 'aria-label':`${e}: ${ids.length}`, on:{click:ev => react(m.id, e, ev.currentTarget)}}, h('span', {class:'e'}, e), String(ids.length));
    if (popped.delete(m.id + e)) anim(chip, [{transform:'scale(.2)'}, {transform:'scale(1)'}], 460, SPRING);
    return chip;
  })));
  if (m.failed) body.push(h('button', {type:'button', class:'retry', on:{click:() => m.retry()}}, 'Не отправлено. Повторить'));
  return h('div', {class:`msg${mine ? ' mine' : ' theirs'}${first ? ' first' : ''}${last ? ' last' : ''}`, 'data-id':m.id},
    !mine && many ? (last ? h('button', {type:'button', class:'avbtn', 'aria-label':u.name, on:{click:() => profileSheet(u.id)}}, userAv(u, 32)) : h('span', {class:'gap'})) : null,
    h('div', {class:'bubble' + (m.sticker ? ' sticker' : ''), tabindex:'0'}, body));
}
const toBottom = () => { msgsBox.scrollTop = msgsBox.scrollHeight; };

function renderMessages(c) {
  const list = msgsOf(c.id), nodes = [], top = msgsBox.scrollTop, fresh = [];
  const day = (key, text) => keyed(cache, key, text, () => h('div', {class:'day'}, h('span', null, text)));
  list.forEach((m, i) => {
    const prev = list[i - 1], next = list[i + 1];
    if (!prev || dayKey(prev.ts) !== dayKey(m.ts)) nodes.push(day('day' + dayKey(m.ts), dayLabel(m.ts)));
    if (UI.unreadFrom === m.id) nodes.push(keyed(cache, 'unread', m.id, () => h('div', {class:'newline'}, 'Новые сообщения')));
    const joins = o => o && o.uid === m.uid && Math.abs(o.ts - m.ts) < 3e5 && dayKey(o.ts) === dayKey(m.ts);
    const first = !joins(prev), last = !joins(next), u = user(m.uid);
    const replied = m.replyTo && findMsg(c.id, m.replyTo);
    const sig = JSON.stringify([m.text, m.edited, m.reactions, m.img, m.voice, m.file, m.pending, m.failed, Math.round((m.progress || 0) * 20), first, last, m.uid === S.me ? tickState(c, m) : '', m.replyTo ? (replied ? [preview(replied), user(replied.uid).name] : 0) : '', u.name, u.avatar, m.fwd ? user(m.fwd).name : '']);
    const key = 'm' + (m.uid === S.me && m.cid ? m.cid : m.id);
    const el = keyed(cache, key, sig, () => msgEl(c, m, replied, first, last));
    if (!shown.has(key)) { shown.add(key); fresh.push(el); }
    nodes.push(el);
  });
  if (!list.length) {
    nodes.push(day('empty', c.type === 'saved' ? 'Сюда можно складывать заметки, файлы и ссылки.' : 'Пока тихо. Напишите первым, голубь отнесёт.'));
    if (c.type === 'dm') nodes.push(keyed(cache, 'wave', c.id, () => h('button', {type:'button', class:'day', 'aria-label':'Помахать', on:{click:() => sendSticker('hi')}}, stickerEl('hi'))));
  }
  let typing = null;
  if (typers(c.id).length) nodes.push(typing = keyed(cache, 'typing', c.id, () => h('div', {class:'msg theirs typing-row first last'}, h('div', {class:'bubble'}, dots()))));
  const newTyping = typing && !typing.isConnected;
  patch(msgsBox, nodes);
  if (stick) toBottom(); else msgsBox.scrollTop = top;
  const pop = [{opacity:0, transform:'translateY(24px) scale(.6)'}, {opacity:1, transform:'none'}];
  if (UI.opening) {
    UI.opening = false;
    nodes.slice(-14).forEach((n, i) => anim(n, [{opacity:0, transform:'translateY(20px)'}, {opacity:1, transform:'none'}], 380, OUT, {delay:i * 24, fill:'backwards'}));
  } else {
    fresh.slice(-6).forEach(el => anim(el, pop, 440, SPRING));
    if (newTyping) anim(typing, pop, 360, SPRING);
  }
  const jump = $('#jump');
  jump.hidden = stick;
  jump.querySelector('.count')?.remove();
  if (UI.below) jump.append(h('span', {class:'count'}, UI.below));
}
function renderChat() {
  const c = S.chats.get(UI.chat);
  app.classList.toggle('show-chat', !!c);
  // на телефоне переписка уезжает вбок вместе с содержимым, поэтому не стираем его сразу
  if (!c) { if (wide.matches) { $('#empty').hidden = false; $('#chatInner').hidden = true; } return; }
  $('#empty').hidden = true; $('#chatInner').hidden = false;
  renderHead(c); renderPin(c); renderMessages(c); renderCtx();
}
function renderCtx() {
  const target = (UI.edit || UI.reply) && findMsg(UI.chat, UI.edit || UI.reply);
  const sig = JSON.stringify([UI.edit, UI.reply, target && preview(target), UI.tray.map(a => a.id)]);
  if (sig === ctxSig) return;
  ctxSig = sig;
  const rows = [];
  if (target) rows.push(h('div', {class:'ctx'}, ic(UI.edit ? 'edit' : 'reply'),
    h('span', {class:'mid'}, h('b', null, UI.edit ? 'Редактирование' : `Ответ: ${user(target.uid).name}`), h('span', null, preview(target))),
    h('button', {type:'button', class:'ib', 'aria-label':'Отменить', on:{click:cancelCtx}}, ic('x'))));
  if (UI.tray.length) rows.push(h('div', {class:'tray'}, UI.tray.map(a => h('div', {class:'thumb'},
    a.kind === 'image' ? h('img', {src:a.preview, alt:a.name}) : h('span', null, a.name),
    h('button', {type:'button', 'aria-label':'Убрать', on:{click:() => { UI.tray = UI.tray.filter(x => x !== a); renderCtx(); updateSend(); }}}, ic('x'))))));
  $('#ctxbar').replaceChildren(...rows);
}
function renderInfo() {
  const el = $('#info'), c = S.chats.get(UI.chat), show = UI.info && !!c, was = el.hidden;
  el.hidden = !show;
  app.classList.toggle('with-info', show);
  if (!show) { infoSig = ''; return; }
  const photos = msgsOf(c.id).filter(m => m.img && !m.pending).slice(-12).reverse();
  const who = c.type === 'saved' ? [] : people(c);
  const sig = JSON.stringify([c, who.map(u => [u.id, u.name, u.username, u.status, u.bio, u.avatar, u.online]), photos.map(m => m.img), isMuted(c.id), prefs.pinned.includes(c.id)]);
  if (sig === infoSig) return;
  infoSig = sig;
  const top = el.scrollTop;
  el.replaceChildren(h('div', {class:'info-top'}, h('button', {type:'button', class:'ib', 'aria-label':'Закрыть', on:{click:toggleInfo}}, ic('x'))), ...infoContent(c, who, photos).filter(Boolean));
  el.scrollTop = top;
  if (was) anim(el, [{transform:'translateX(48px)', opacity:0}, {transform:'none', opacity:1}], 380);
}

/* ---------- действия ---------- */
function run(type, data) { return net.act(type, data).catch(e => { toast(e.message); }); }
function toast(text) {
  const list = $('#toasts'), t = h('div', {class:'toast'}, text);
  list.append(t);
  while (list.children.length > 3) list.firstChild.remove();
  anim(t, [{opacity:0, transform:'translateY(26px) scale(.8)'}, {opacity:1, transform:'none'}], 420, SPRING);
  setTimeout(() => { const a = anim(t, [{opacity:1, transform:'none'}, {opacity:0, transform:'translateY(12px)'}], 240, 'ease-in', {fill:'forwards'}); setTimeout(() => t.remove(), a ? 230 : 0); }, 3400);
}
function renderCallDock() {
  const dock = $('#callDock'), incoming = callState.phase === 'incoming', active = callState.phase !== 'idle';
  dock.hidden = !active;
  if (!active) return;
  const u = user(callState.peer);
  $('#callTitle').textContent = u.name || 'Звонок Golub';
  $('#callStatus').textContent = incoming ? `Входящий ${callState.video ? 'видеозвонок' : 'звонок'}`
    : callState.phase === 'calling' ? 'Звоним…' : callState.phase === 'connecting' ? 'Подключаем…' : 'На связи';
  $('#callAvatar').replaceChildren(userAv(u, 92));
  $('#callAvatar').hidden = !!callState.remoteVideo;
  $('#remoteVideo').hidden = !callState.remoteVideo;
  $('#localVideo').hidden = !callState.localStream || !(callState.video || callState.sharing);
  $('#callAccept').hidden = !incoming;
  $('#callDecline').hidden = !incoming;
  $('#callMute').hidden = incoming;
  $('#callScreen').hidden = incoming;
  $('#callEnd').hidden = incoming;
  $('#callMute').innerHTML = svg(callState.muted ? 'micOff' : 'mic');
  $('#callMute').setAttribute('aria-label', callState.muted ? 'Включить микрофон' : 'Выключить микрофон');
  $('#callScreen').innerHTML = svg(callState.sharing ? 'x' : 'screen');
  $('#callScreen').disabled = callState.phase !== 'active';
}
function createCallConnection(state) {
  const pc = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  state.videoSender = pc.addTransceiver('video', {direction:'sendrecv'}).sender;
  state.pc = pc;
  pc.ontrack = event => {
    state.remoteStream = event.streams[0] || new MediaStream([event.track]);
    const video = $('#remoteVideo'), audio = $('#remoteAudio');
    video.srcObject = state.remoteStream;
    audio.srcObject = state.remoteStream;
    state.remoteVideo = state.remoteStream.getVideoTracks().some(track => track.readyState === 'live');
    video.play().catch(() => {}); audio.play().catch(() => {}); renderCallDock();
  };
  pc.onconnectionstatechange = () => {
    if (callState !== state) return;
    if (pc.connectionState === 'connected') { state.phase = 'active'; clearTimeout(state.ringTimer); }
    else if (pc.connectionState === 'failed') { toast('Не удалось соединиться. Проверьте сеть и попробуйте ещё раз.'); finishCall(false); return; }
    renderCallDock();
  };
  return pc;
}
function gatherIce(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    const done = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', done); resolve(); } };
    const timer = setTimeout(() => { pc.removeEventListener('icegatheringstatechange', done); resolve(); }, 5000);
    pc.addEventListener('icegatheringstatechange', done);
  });
}
async function relayCall(state, signal) {
  const result = await net.act('rtc', {chat:state.chat, to:state.peer, signal:{...signal, callId:state.id}});
  if (!result.delivered) throw new Error('Собеседник сейчас не в сети');
}
async function startCall(chatId, video = false) {
  if (callState.phase !== 'idle') return toast('Сначала заверши текущий звонок');
  if (!isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return toast('Звонки доступны в современном браузере по HTTPS');
  const chat = S.chats.get(chatId);
  if (!chat || chat.type !== 'dm') return toast('Звонки пока доступны в личных чатах');
  const target = peer(chat);
  if (!target.online) return toast('Собеседник сейчас не в сети');
  try {
    const localStream = await navigator.mediaDevices.getUserMedia({audio:true, video});
    const state = {phase:'calling', chat:chatId, peer:target.id, id:crypto.randomUUID(), video, localStream, remoteVideo:false, candidates:[], muted:false, sharing:false};
    callState = state;
    $('#localVideo').srcObject = localStream;
    createCallConnection(state);
    localStream.getAudioTracks().forEach(track => state.pc.addTrack(track, localStream));
    const camera = localStream.getVideoTracks()[0];
    if (camera) await state.videoSender.replaceTrack(camera);
    renderCallDock();
    const offer = await state.pc.createOffer();
    await state.pc.setLocalDescription(offer);
    await gatherIce(state.pc);
    if (callState !== state) return;
    await relayCall(state, {kind:'offer', video, description:state.pc.localDescription});
    if (callState === state) state.ringTimer = setTimeout(() => { if (callState === state && state.phase === 'calling') { toast('Собеседник не ответил'); finishCall(true); } }, 35000);
  } catch (e) {
    if (callState.phase !== 'idle') finishCall(false);
    toast(e.name === 'NotAllowedError' ? 'Разреши доступ к микрофону и камере' : e.message || 'Не удалось начать звонок');
  }
}
async function acceptCall() {
  const state = callState;
  if (state.phase !== 'incoming') return;
  try {
    state.phase = 'connecting'; renderCallDock();
    state.localStream = await navigator.mediaDevices.getUserMedia({audio:true, video:state.video});
    if (callState !== state) { state.localStream.getTracks().forEach(track => track.stop()); return; }
    $('#localVideo').srcObject = state.localStream;
    createCallConnection(state);
    await state.pc.setRemoteDescription(state.offer);
    state.localStream.getAudioTracks().forEach(track => state.pc.addTrack(track, state.localStream));
    const camera = state.localStream.getVideoTracks()[0];
    if (camera) await state.videoSender.replaceTrack(camera);
    const answer = await state.pc.createAnswer();
    await state.pc.setLocalDescription(answer);
    await gatherIce(state.pc);
    if (callState !== state) return;
    await relayCall(state, {kind:'answer', description:state.pc.localDescription});
    renderCallDock();
  } catch (e) {
    await relayCall(state, {kind:'decline'}).catch(() => {});
    finishCall(false);
    toast(e.name === 'NotAllowedError' ? 'Разреши доступ к микрофону и камере' : e.message || 'Не удалось принять звонок');
  }
}
async function finishCall(notifyPeer = true, signalKind = 'hangup') {
  const state = callState;
  if (state.phase === 'idle') return;
  callState = {phase:'idle'};
  clearTimeout(state.ringTimer);
  if (notifyPeer && state.peer && state.id) await net.act('rtc', {chat:state.chat, to:state.peer, signal:{kind:signalKind, callId:state.id}}).catch(() => {});
  state.screenStream?.getTracks().forEach(track => track.stop());
  state.localStream?.getTracks().forEach(track => track.stop());
  state.pc?.close();
  $('#remoteVideo').srcObject = null; $('#localVideo').srcObject = null; $('#remoteAudio').srcObject = null;
  renderCallDock();
}
async function handleRtc(event) {
  const signal = event.signal || {};
  if (signal.kind === 'offer') {
    if (callState.phase !== 'idle') {
      await net.act('rtc', {chat:event.chat, to:event.from, signal:{kind:'busy', callId:signal.callId}}).catch(() => {});
      return;
    }
    callState = {phase:'incoming', chat:event.chat, peer:event.from, id:signal.callId, video:!!signal.video, offer:signal.description, remoteVideo:false, candidates:[], muted:false, sharing:false};
    renderCallDock();
    callState.ringTimer = setTimeout(() => { if (callState.phase === 'incoming') finishCall(true, 'decline'); }, 35000);
    return;
  }
  if (callState.phase === 'idle' || event.from !== callState.peer || signal.callId !== callState.id) return;
  if (signal.kind === 'answer' && callState.phase === 'calling') {
    await callState.pc.setRemoteDescription(signal.description);
    callState.phase = 'connecting'; renderCallDock();
  } else if (signal.kind === 'hangup' || signal.kind === 'decline' || signal.kind === 'busy') {
    const reason = signal.kind;
    await finishCall(false);
    if (reason === 'decline') toast('Собеседник отклонил звонок');
    if (reason === 'busy') toast('Собеседник занят');
  }
}
$('#callClose').addEventListener('click', () => finishCall(true));
$('#callEnd').addEventListener('click', () => finishCall(true));
$('#callDecline').addEventListener('click', () => finishCall(true, 'decline'));
$('#callAccept').addEventListener('click', acceptCall);
$('#callMute').addEventListener('click', () => {
  callState.muted = !callState.muted;
  callState.localStream?.getAudioTracks().forEach(track => { track.enabled = !callState.muted; });
  renderCallDock();
});
$('#callScreen').addEventListener('click', async () => {
  if (callState.phase !== 'active') return toast('Демонстрация экрана доступна во время звонка');
  if (callState.sharing) {
    const camera = callState.localStream?.getVideoTracks()[0] || null;
    if (callState.videoSender) await callState.videoSender.replaceTrack(camera);
    callState.screenStream?.getTracks().forEach(track => track.stop());
    callState.screenStream = null; callState.sharing = false; $('#localVideo').srcObject = callState.localStream; renderCallDock();
    return;
  }
  try {
    const screen = await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:15,max:30}}, audio:false});
    const track = screen.getVideoTracks()[0], sender = callState.videoSender;
    if (!track || !sender) { screen.getTracks().forEach(item => item.stop()); return toast('Не получилось поделиться экраном'); }
    await sender.replaceTrack(track);
    callState.screenStream = screen; callState.sharing = true; $('#localVideo').srcObject = screen; renderCallDock();
    track.onended = () => { if (callState.sharing) $('#callScreen').click(); };
  } catch (e) { if (e.name !== 'NotAllowedError') toast(e.message || 'Не получилось показать экран'); }
});
function updateSend() {
  const has = !!(input.value.trim() || UI.tray.length || UI.edit || rec);
  $('#composer').classList.toggle('has', has);
  $('#btnSend').setAttribute('aria-label', has ? 'Отправить' : 'Записать голосовое');
}
function autosize() { input.style.height = '42px'; input.style.height = Math.min(input.scrollHeight + 3, 140) + 'px'; }
function setInput(v) { input.value = v; autosize(); updateSend(); }

let readTimer;
function markReadSoon() {
  clearTimeout(readTimer);
  readTimer = setTimeout(() => {
    const c = UI.chat, last = c && lastOf(c);
    if (!last || document.hidden || last.pending || last.failed || last.ts <= readTs(c, S.me)) return;
    (S.reads[c] || (S.reads[c] = {}))[S.me] = last.ts;
    net.act('read', {chat:c, ts:last.ts}).catch(() => {});
    schedule();
  }, 150);
}
function openChat(id) {
  if ($('#notes').firstChild?.dataset.chat === id) $('#notes').replaceChildren();
  if (!S.chats.has(id)) return;
  if (UI.chat === id) { app.classList.add('show-chat'); return; }
  if (UI.chat && !UI.edit) UI.drafts[UI.chat] = input.value;
  if (!wide.matches && !UI.chat) history.pushState({golub:true}, '');
  stopRecording(false);
  UI.chat = id; UI.reply = UI.edit = null; UI.tray = []; UI.below = 0; lastTypingSent = 0;
  const t = readTs(id, S.me), firstNew = msgsOf(id).find(m => m.ts > t && m.uid !== S.me);
  UI.unreadFrom = firstNew ? firstNew.id : null;
  cache.clear(); shown.clear(); msgsBox.replaceChildren(); stick = true; UI.opening = true;
  closePanel(); $('#suggest').hidden = true;
  setInput(UI.drafts[id] || '');
  prefs.chat = id; savePrefs();
  render();
  autosize(); toBottom(); markReadSoon();
  if (finePointer.matches) input.focus({preventScroll:true});
}
function closeChat() {
  if (UI.chat && !UI.edit) UI.drafts[UI.chat] = input.value;
  stopRecording(false);
  UI.chat = null; UI.info = false;
  document.activeElement?.blur?.();
  render();
}
function goBack() { if (history.state?.golub) history.back(); else closeChat(); }
function openWhenReady(id) { if (S.chats.has(id)) openChat(id); else UI.wanted = id; }
async function openDm(uid) { const r = await run('dm', {uid}); if (r) { UI.info = false; openWhenReady(r.chat); } }
function toggleInfo() { UI.info = !UI.info; renderInfo(); }
function jumpTo(id) {
  const el = msgsBox.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!el) return toast('Этого сообщения уже нет');
  stick = false;
  el.getAnimations?.().forEach(a => a.finish());
  msgsBox.scrollTop += el.getBoundingClientRect().top - msgsBox.getBoundingClientRect().top - (msgsBox.clientHeight - el.offsetHeight) / 2;
  el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600);
}
function startReply(id) { if (UI.edit) cancelCtx(); UI.reply = id; renderCtx(); input.focus(); }
function startEdit(id) {
  const m = findMsg(UI.chat, id); if (!m || m.sticker || m.voice) return;
  if (!UI.edit) UI.draftBefore = input.value;
  UI.edit = id; UI.reply = null; UI.tray = [];
  setInput(m.text || ''); renderCtx(); input.focus();
}
function cancelCtx() {
  const was = UI.edit;
  UI.edit = UI.reply = null;
  if (was) setInput(UI.draftBefore);
  renderCtx(); updateSend();
}
function burst(emoji, from) {
  if (calm.matches || !from) return;
  const r = from.getBoundingClientRect(), x = r.left + r.width / 2 - 10, y = r.top + r.height / 2 - 14;
  for (let i = 0; i < 10; i++) {
    const p = h('span', {class:'particle'}, emoji), a = Math.PI * 2 * i / 10 + Math.random() * .5, d = 40 + Math.random() * 55;
    document.body.append(p);
    p.animate([{transform:`translate(${x}px,${y}px) scale(.3)`, opacity:1}, {transform:`translate(${x + Math.cos(a) * d}px,${y + Math.sin(a) * d - 30}px) scale(1.15) rotate(${Math.random() * 90 - 45}deg)`, opacity:0}], {duration:600 + Math.random() * 300, easing:'cubic-bezier(.2,.8,.4,1)', fill:'forwards'});
    setTimeout(() => p.remove(), 920);
  }
}
function react(id, emoji, from) {
  const m = findMsg(UI.chat, id); if (!m) return;
  if (!m.reactions?.[emoji]?.includes(S.me)) burst(emoji, from);
  run('react', {chat:UI.chat, id, emoji});
}

function command(text) {
  const [cmd, ...rest] = text.split(' ');
  if (cmd === '/roll') return `🎲 Выпало ${1 + Math.floor(Math.random() * 100)} из 100`;
  if (cmd === '/coin') return Math.random() < .5 ? '🪙 Орёл' : '🪙 Решка';
  if (cmd === '/shrug') return [rest.join(' '), '¯\\_(ツ)_/¯'].filter(Boolean).join(' ');
  return text;
}
// Сообщение появляется сразу, а файл догружается следом. Файлы уходят по очереди, чтобы не перепутался порядок.
let uploads = Promise.resolve();
function deliver(p, att) {
  const local = {id:p.cid, cid:p.cid, chat:p.chat, uid:S.me, ts:Date.now(), pending:true, text:p.text || '', replyTo:p.replyTo, sticker:p.sticker};
  if (att?.kind === 'image') local.img = att.preview;
  if (att?.kind === 'file') local.file = {url:'', name:att.name, size:att.blob.size};
  if (att?.kind === 'voice') local.voice = {url:att.preview, dur:att.dur, peaks:att.peaks};
  upsert(local); schedule();
  const fail = e => {
    const m = msgsOf(p.chat).find(x => x.cid === p.cid && x.pending);
    if (m) { m.pending = false; m.failed = true; m.retry = () => { S.msgs.set(p.chat, msgsOf(p.chat).filter(x => x !== m)); deliver(p, att); }; schedule(); }
    toast(e.message);
  };
  if (!att) return net.act('send', p).catch(fail);
  uploads = uploads.then(async () => {
    if (!att.url) att.url = (await net.upload(att.blob, att.name, att.type, x => { local.progress = x; schedule(); })).url;
    if (att.preview) previews.set(att.url, att.preview);
    const body = {...p};
    if (att.kind === 'image') body.img = att.url;
    if (att.kind === 'file') body.file = att.url;
    if (att.kind === 'voice') body.voice = {url:att.url, dur:att.dur, peaks:att.peaks};
    await net.act('send', body);
  }).catch(fail);
}
function sendSticker(kind) {
  if (!S.chats.has(UI.chat)) return;
  stick = true; UI.unreadFrom = null;
  deliver({chat:UI.chat, sticker:kind, replyTo:UI.reply || undefined, cid:nid()});
  if (UI.reply) cancelCtx();
}
function submit() {
  const c = S.chats.get(UI.chat); if (!c) return;
  if (rec) return stopRecording(true);
  let text = input.value.trim();
  if (UI.edit) {
    const id = UI.edit, m = findMsg(c.id, id);
    if (!text && !m?.img && !m?.file) return toast('Сообщение не может быть пустым');
    cancelCtx();
    if (m && text !== (m.text || '')) run('edit', {chat:c.id, id, text});
    return;
  }
  const tray = UI.tray, replyTo = UI.reply || undefined;
  if (!text && !tray.length) return startRecording();
  if (text === '/help') { setInput(''); return toast(HELP); }
  text = command(text);
  UI.tray = []; UI.reply = null; UI.unreadFrom = null; UI.drafts[c.id] = ''; lastTypingSent = 0; stick = true;
  setInput(''); renderCtx(); $('#suggest').hidden = true;
  if (!tray.length) deliver({chat:c.id, text, replyTo, cid:nid()});
  else tray.forEach((a, i) => deliver({chat:c.id, text:i ? '' : text, replyTo:i ? undefined : replyTo, cid:nid()}, a));
  anim($('#btnSend'), [{transform:'scale(.75) rotate(-12deg)'}, {transform:'none'}], 380, SPRING);
}

/* ---------- фото и файлы ---------- */
async function shrink(file, max, square) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height), sw = square ? side : bmp.width, sh = square ? side : bmp.height;
  const k = Math.min(1, max / Math.max(sw, sh));
  const cv = h('canvas', {width:Math.max(1, Math.round(sw * k)), height:Math.max(1, Math.round(sh * k))});
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  g.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
  const blob = await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('Не получилось открыть это фото')), 'image/jpeg', .86));
  return {id:nid(), kind:'image', blob, type:'image/jpeg', name:file.name, preview:URL.createObjectURL(blob)};
}
async function attach(files) {
  if (!UI.chat || UI.edit || !files.length) return;
  for (const f of files.slice(0, 10)) {
    if (f.size > 20 * 1024 * 1024) { toast(`«${f.name}» больше 20 МБ`); continue; }
    if (/^image\/(jpeg|png|webp)$/.test(f.type)) {
      try { UI.tray.push(await shrink(f, 1600)); continue; } catch {}
    }
    if (f.type === 'image/gif') UI.tray.push({id:nid(), kind:'image', blob:f, type:f.type, name:f.name, preview:URL.createObjectURL(f)});
    else UI.tray.push({id:nid(), kind:'file', blob:f, type:'application/octet-stream', name:f.name || 'файл'});
  }
  renderCtx(); updateSend(); input.focus({preventScroll:true});
}
function openPhoto(src, from) {
  const view = $('#lightbox'), img = view.querySelector('img');
  img.src = src; view.hidden = false;
  const a = from?.getBoundingClientRect();
  if (a) img.decode().then(() => {
    const b = img.getBoundingClientRect();
    if (b.width) anim(img, [{transform:`translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`}, {transform:'none'}], 420);
  }).catch(() => {});
}

/* ---------- голосовые ---------- */
let rec = null;
function showRecorder(on) {
  $('#recorder').hidden = !on;
  input.hidden = $('#btnAttach').hidden = $('#btnEmoji').hidden = on;
}
async function startRecording() {
  if (rec) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Голосовые работают по https-ссылке или на этом компьютере через localhost');
  const chat = UI.chat;
  rec = {starting:true};
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio:true}); }
  catch { rec = null; return toast('Нет доступа к микрофону'); }
  if (UI.chat !== chat) { stream.getTracks().forEach(t => t.stop()); rec = null; return; }
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t));
  const mr = new MediaRecorder(stream, type ? {mimeType:type} : undefined);
  const chunks = [], levels = [], from = Date.now();
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const an = ac.createAnalyser(); an.fftSize = 512; ac.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize);
  const time = h('span', {class:'rec-time'}, '0:00'), wave = h('div', {class:'rec-wave'});
  mr.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const tick = setInterval(() => {
    an.getByteTimeDomainData(buf);
    let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
    const level = Math.min(100, Math.round(peak * 1.7));
    levels.push(level);
    wave.append(h('i', {style:`height:${Math.max(12, level)}%`}));
    while (wave.children.length > 60) wave.firstChild.remove();
    const secs = Math.floor((Date.now() - from) / 1000);
    time.textContent = mmss(secs);
    if (secs >= 300) stopRecording(true);
  }, 90);
  rec = {mr, chunks, levels, from, chat, stream, ac, tick};
  $('#recorder').replaceChildren(h('button', {type:'button', class:'ib', 'aria-label':'Отменить запись', on:{click:() => stopRecording(false)}}, ic('trash')), h('i', {class:'rec-dot'}), time, wave);
  showRecorder(true);
  mr.start(250);
  updateSend();
}
function stopRecording(send) {
  if (!rec || rec.starting) return;
  const r = rec; rec = null;
  clearInterval(r.tick);
  r.mr.onstop = () => {
    r.stream.getTracks().forEach(t => t.stop());
    r.ac.close().catch(() => {});
    const blob = new Blob(r.chunks, {type:r.mr.mimeType || 'audio/webm'});
    if (!send || !blob.size || Date.now() - r.from < 700) return;
    const peaks = Array.from({length:36}, (_, i) => { const a = Math.floor(i * r.levels.length / 36), b = Math.max(a + 1, Math.floor((i + 1) * r.levels.length / 36)); return Math.max(0, ...r.levels.slice(a, b)); });
    stick = true;
    deliver({chat:r.chat, cid:nid(), replyTo:UI.reply || undefined}, {kind:'voice', blob, type:blob.type, name:'voice', preview:URL.createObjectURL(blob), dur:Math.max(1, Math.round((Date.now() - r.from) / 1000)), peaks});
    if (UI.reply) cancelCtx();
  };
  if (r.mr.state !== 'inactive') r.mr.stop();
  showRecorder(false); updateSend();
}
const player = new Audio();
let playing = null;
function playVoice(key, url, at) {
  if (playing !== key) { playing = key; player.src = previews.get(url) || url; }
  else if (at === undefined && !player.paused) return player.pause();
  player.play().then(() => {
    const el = document.querySelector(`[data-voice="${CSS.escape(key)}"]`);
    const dur = isFinite(player.duration) ? player.duration : Number(el?.dataset.dur) || 0;
    if (at !== undefined && dur) player.currentTime = at * dur;
  }).catch(() => toast('Не получилось воспроизвести'));
}
function paintVoice() {
  for (const el of document.querySelectorAll('[data-voice]')) {
    const on = el.dataset.voice === playing, going = on && !player.paused && !player.ended;
    const dur = on && isFinite(player.duration) ? player.duration : Number(el.dataset.dur);
    const p = on && !player.ended && dur ? player.currentTime / dur : 0;
    const bars = el.querySelectorAll('.wave i');
    bars.forEach((b, i) => b.classList.toggle('done', i / bars.length < p));
    el.querySelector('time').textContent = mmss(going ? player.currentTime : Number(el.dataset.dur));
    if (el.classList.contains('playing') !== going) { el.classList.toggle('playing', going); el.querySelector('.play').replaceChildren(ic(going ? 'pause' : 'play')); }
  }
}
['timeupdate', 'play', 'pause', 'ended'].forEach(e => player.addEventListener(e, paintVoice));

/* ---------- эмодзи, стикеры, упоминания ---------- */
function insert(text) { input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end'); autosize(); updateSend(); }
function closePanel() { UI.panel = null; $('#panel').hidden = true; }
function openPanel(tab) {
  const panel = $('#panel');
  if (!panel.firstChild) panel.append(h('div', {class:'tabs'}, [['emoji', 'Эмодзи'], ['stickers', 'Стикеры']].map(([v, l]) => h('button', {type:'button', on:{mousedown:e => e.preventDefault(), click:() => openPanel(v)}}, l))), h('div', {id:'panelBody'}));
  const tabs = panel.querySelector('.tabs'), i = tab === 'emoji' ? 0 : 1;
  tabs.style.setProperty('--i', i);
  [...tabs.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
  $('#panelBody').replaceChildren(tab === 'emoji'
    ? h('div', {class:'emoji'}, EMOJI.map(e => h('button', {type:'button', on:{mousedown:x => x.preventDefault(), click:() => insert(e)}}, e)))
    : h('div', {class:'stickers'}, Object.entries(STICKERS).map(([k, l]) => h('button', {type:'button', title:l, 'aria-label':l, on:{mousedown:x => x.preventDefault(), click:() => sendSticker(k)}}, stickerEl(k)))));
  UI.panel = tab; prefs.panel = tab; savePrefs();
  panel.hidden = false;
  if (stick) toBottom();
}
let suggestList = [], suggestAt = 0;
function suggest() {
  const c = S.chats.get(UI.chat), m = /(?:^|\s)@([a-zA-Z0-9_]*)$/.exec(input.value.slice(0, input.selectionStart));
  const q = m ? m[1].toLowerCase() : '';
  suggestList = m && c && c.type !== 'saved' ? people(c).filter(u => u.id !== S.me && !u.gone && (u.username.startsWith(q) || u.name.toLowerCase().startsWith(q))).slice(0, 6) : [];
  suggestAt = 0;
  paintSuggest();
}
function paintSuggest() {
  const el = $('#suggest');
  el.hidden = !suggestList.length;
  el.replaceChildren(...suggestList.map((u, i) => h('button', {type:'button', class:'row' + (i === suggestAt ? ' on' : ''), on:{mousedown:e => e.preventDefault(), click:() => complete(u)}},
    userAv(u, 30), h('span', null, u.name, h('small', null, '@' + u.username)))));
}
function complete(u) {
  const end = input.selectionStart;
  input.setRangeText('@' + u.username + ' ', input.value.lastIndexOf('@', end - 1), end, 'end');
  $('#suggest').hidden = true; autosize(); updateSend(); input.focus();
}

/* ---------- звук и уведомления ---------- */
let audio = null;
function coo() {
  if (prefs.sound === false) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    const t = audio.currentTime;
    for (const [from, len, hz] of [[0, .15, 540], [.18, .32, 480]]) {
      const o = audio.createOscillator(), g = audio.createGain(), lfo = audio.createOscillator(), depth = audio.createGain();
      o.frequency.setValueAtTime(hz, t + from); o.frequency.exponentialRampToValueAtTime(hz * .8, t + from + len);
      lfo.frequency.value = 24; depth.gain.value = 26; lfo.connect(depth).connect(o.frequency);
      g.gain.setValueAtTime(.001, t + from); g.gain.exponentialRampToValueAtTime(.11, t + from + .035); g.gain.exponentialRampToValueAtTime(.001, t + from + len);
      o.connect(g).connect(audio.destination);
      o.start(t + from); lfo.start(t + from); o.stop(t + from + len); lfo.stop(t + from + len);
    }
  } catch {}
}
function banner(c, u, head, text) {
  const el = h('button', {type:'button', class:'item', 'data-chat':c.id, on:{click:() => { el.remove(); openChat(c.id); }}}, userAv(u, 40),
    h('span', {class:'mid'}, h('span', {class:'name'}, h('span', null, head)), h('span', {class:'prev'}, text)));
  $('#notes').replaceChildren(el);
  anim(el, [{transform:'translateY(-140%)', opacity:0}, {transform:'none', opacity:1}], 500, SPRING);
  setTimeout(() => { const a = anim(el, [{opacity:1, transform:'none'}, {opacity:0, transform:'translateY(-50%)'}], 260, 'ease-in', {fill:'forwards'}); setTimeout(() => el.remove(), a ? 250 : 0); }, 3800);
}
function notify(m) {
  const c = S.chats.get(m.chat);
  if (!c || (isMuted(c.id) && !mentionsMe(m))) return;
  if (!document.hidden && m.chat === UI.chat) return;
  const direct = c.type === 'dm' || c.type === 'group' || mentionsMe(m);
  if (!direct) return;
  coo();
  const u = user(m.uid), head = c.type === 'dm' ? u.name : `${u.name} · ${title(c)}`;
  if (!document.hidden) banner(c, u, head, preview(m));
  else if (prefs.notify && window.Notification?.permission === 'granted') {
    try { const n = new Notification(head, {body:preview(m), icon:'/icon-192.png', tag:c.id}); n.onclick = () => { window.focus(); openChat(c.id); n.close(); }; } catch {}
  }
}

/* ---------- кнопки, клавиши, жесты ---------- */
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = svg(el.dataset.icon); });
document.querySelectorAll('.rail [data-tab]').forEach(b => b.addEventListener('click', () => { UI.tab = b.dataset.tab; if (!wide.matches && UI.chat) goBack(); schedule(); }));
$('#btnSaved').addEventListener('click', () => { const c = [...S.chats.values()].find(x => x.type === 'saved'); if (c) openChat(c.id); });
$('#btnNew').addEventListener('click', () => { if (S.me) createSheet(); });
$('#btnTheme').addEventListener('click', e => switchTheme(isDark() ? 'light' : 'dark', e));
$('#search').addEventListener('input', e => { UI.query = e.target.value; if (S.me) renderList(); });
$('#composer').addEventListener('submit', e => { e.preventDefault(); submit(); });
$('#btnSend').addEventListener('mousedown', e => e.preventDefault());
input.addEventListener('input', () => {
  autosize(); updateSend(); suggest();
  if (input.value && !UI.edit && UI.chat && Date.now() - lastTypingSent > 2000) { lastTypingSent = Date.now(); net.act('typing', {chat:UI.chat}).catch(() => {}); }
});
input.addEventListener('keydown', e => {
  if (!$('#suggest').hidden) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); suggestAt = (suggestAt + (e.key === 'ArrowDown' ? 1 : -1) + suggestList.length) % suggestList.length; return paintSuggest(); }
    if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return complete(suggestList[suggestAt]); }
    if (e.key === 'Escape') { e.stopPropagation(); $('#suggest').hidden = true; return; }
  }
  if (e.key === 'Enter' && !e.shiftKey && finePointer.matches && !e.isComposing) { e.preventDefault(); if (input.value.trim() || UI.tray.length || UI.edit) submit(); }
  else if (e.key === 'Escape') cancelCtx();
  else if (e.key === 'ArrowUp' && !input.value) {
    const own = [...msgsOf(UI.chat)].reverse().find(m => m.uid === S.me && !m.pending && !m.failed && !m.sticker && !m.voice);
    if (own) { e.preventDefault(); startEdit(own.id); }
  }
});
input.addEventListener('paste', e => { const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); attach(files); } });
$('#btnAttach').addEventListener('click', () => $('#file').click());
$('#file').addEventListener('change', e => { attach([...e.target.files]); e.target.value = ''; });
$('#btnEmoji').addEventListener('mousedown', e => e.preventDefault());
$('#btnEmoji').addEventListener('click', () => UI.panel ? closePanel() : openPanel(prefs.panel || 'emoji'));

msgsBox.addEventListener('scroll', () => {
  const near = msgsBox.scrollHeight - msgsBox.scrollTop - msgsBox.clientHeight < 80;
  if (near !== stick) { stick = near; if (near) UI.below = 0; schedule(); }
}, {passive:true});
new ResizeObserver(() => { if (stick) toBottom(); }).observe(msgsBox);
$('#jump').addEventListener('click', () => { stick = true; UI.below = 0; toBottom(); schedule(); });

let swipe = null, swiped = 0;
const bubbleId = e => { const b = e.target.closest('.bubble'); return b ? b.parentElement.dataset.id : null; };
msgsBox.addEventListener('click', e => {
  const id = bubbleId(e);
  if (!id || Date.now() - swiped < 400 || e.target.closest('a,button,img,.wave') || String(getSelection())) return;
  messageMenu(id, finePointer.matches ? {x:e.clientX, y:e.clientY} : null);
});
msgsBox.addEventListener('contextmenu', e => {
  const id = bubbleId(e);
  if (id && finePointer.matches && !e.target.closest('a')) { e.preventDefault(); messageMenu(id, {x:e.clientX, y:e.clientY}); }
});
msgsBox.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('bubble')) { e.preventDefault(); messageMenu(e.target.parentElement.dataset.id); } });
msgsBox.addEventListener('touchstart', e => {
  const el = e.target.closest('.msg[data-id]');
  swipe = el ? {el, x:e.touches[0].clientX, y:e.touches[0].clientY, dx:0, on:false} : null;
}, {passive:true});
msgsBox.addEventListener('touchmove', e => {
  if (!swipe) return;
  const dx = e.touches[0].clientX - swipe.x, dy = e.touches[0].clientY - swipe.y;
  if (!swipe.on) {
    if (Math.abs(dy) > 10) { swipe = null; return; }
    if (dx > -14) return;
    swipe.on = true; swipe.el.classList.add('swiping');
    swipe.hint = h('span', {class:'swipe-hint'}, ic('reply')); swipe.el.append(swipe.hint);
  }
  swipe.dx = Math.max(-70, Math.min(0, dx));
  swipe.el.style.transform = `translateX(${swipe.dx}px)`;
  swipe.hint.style.transform = `scale(${Math.min(1, -swipe.dx / 48)})`;
}, {passive:true});
const endSwipe = () => {
  if (swipe?.on) {
    swipe.el.classList.remove('swiping'); swipe.el.style.transform = ''; swipe.hint.remove(); swiped = Date.now();
    const m = findMsg(UI.chat, swipe.el.dataset.id);
    if (swipe.dx < -46 && m && !m.pending && !m.failed) startReply(m.id);
  }
  swipe = null;
};
msgsBox.addEventListener('touchend', endSwipe);
msgsBox.addEventListener('touchcancel', endSwipe);
$('#chats').addEventListener('contextmenu', e => {
  const item = e.target.closest('[data-chat]');
  if (item) { e.preventDefault(); chatMenu(item.dataset.chat, {x:e.clientX, y:e.clientY}); }
});

let dragDepth = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
$('#chatPane').addEventListener('dragenter', e => { if (UI.chat && hasFiles(e)) { dragDepth++; $('#drop').hidden = false; } });
$('#chatPane').addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; $('#drop').hidden = true; } });
window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener('drop', e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); dragDepth = 0; $('#drop').hidden = true;
  if (e.target.closest?.('#chatPane')) attach([...e.dataTransfer.files]);
});

$('#overlay').addEventListener('click', e => { if (e.target.id === 'overlay') closeSheet(); });
$('#lightbox').addEventListener('click', () => { $('#lightbox').hidden = true; });
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' && S.me) { e.preventDefault(); if (!wide.matches && UI.chat) goBack(); $('#search').focus(); return; }
  if (e.key !== 'Escape') return;
  if (!$('#lightbox').hidden) $('#lightbox').hidden = true;
  else if (!$('#overlay').hidden) closeSheet();
  else if (UI.panel) closePanel();
  else if (UI.info) toggleInfo();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { markReadSoon(); raf = 0; schedule(); } });
window.addEventListener('popstate', () => { if (UI.chat && !wide.matches) closeChat(); });
wide.addEventListener('change', () => schedule());
