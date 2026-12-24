'use strict';
// Golub: сервер своего мессенджера.
//   node server.js                            запустить
//   node server.js reset ЮЗЕРНЕЙМ ПАРОЛЬ     задать новый пароль (сервер перед этим остановить)

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || undefined;
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const DB_FILE = path.join(DATA, 'db.json');
const SUPABASE_URL = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const REMOTE_DB = !!(SUPABASE_URL && SUPABASE_SERVICE_KEY);
const UPLOADS = path.join(DATA, 'uploads');
const PUBLIC = path.join(__dirname, 'public');

const MAX_TEXT = 4000;
const KEEP_PER_CHAT = 5000;
const SEND_PER_CHAT = 400;
const MAX_FILE = 20 * 1024 * 1024;
const DAY_QUOTA = 300 * 1024 * 1024;
const REACTIONS = new Set(['👍', '❤️', '😂', '🔥', '😮', '😢', '👀', '🎉', '👎', '💯']);
const STICKERS = new Set(['hi', 'love', 'lol', 'sleep', 'cry', 'wow', 'party', 'mail']);
const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;
const USERNAME_HELP = 'Юзернейм: 3–20 символов, латиница, цифры и _, начинается с буквы';
const MEDIA = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', weba: 'audio/webm', oga: 'audio/ogg', m4a: 'audio/mp4' };
const STATIC = {
  '/style.css': 'text/css; charset=utf-8', '/app.js': 'text/javascript; charset=utf-8', '/screens.js': 'text/javascript; charset=utf-8',
  '/icon-192.png': 'image/png', '/icon-512.png': 'image/png', '/apple-touch-icon.png': 'image/png',
};
const MANIFEST = {
  name: 'Golub', short_name: 'Golub', start_url: '/', display: 'standalone',
  background_color: '#0b0b0c', theme_color: '#0b0b0c',
  icons: [192, 512].map(n => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
};

class Oops extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const own = (o, k) => (typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const id = (n = 8) => crypto.randomBytes(n).toString('hex');
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hashPass = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString('hex');
// убираем управляющие символы и переключатели направления текста (ими подделывают имена и ссылки)
const clean = (s, max) => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000B-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, '').trim().slice(0, max) : '');

/* ---------- данные ---------- */
fs.mkdirSync(UPLOADS, { recursive: true });

function load() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      console.error(`Не читается ${DB_FILE}: ${e.message}\nФайл не тронут. Восстановите его из копии и запустите снова.`);
      process.exit(1);
    }
  }
  const at = Date.now();
  const channel = (cid, name, about) => [cid, { id: cid, type: 'channel', name, about, at }];
  return {
    users: {}, sessions: {}, msgs: {}, reads: {}, files: {},
    chats: Object.fromEntries([
      channel('general', 'общий', 'Обо всём'),
      channel('memes', 'мемы', 'Только смешное'),
      channel('games', 'игры', 'Кто в катку вечером?'),
    ]),
  };
}
const db = load();
db.files = db.files || {};
delete db.code;

async function supabaseRequest(method, query, body) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/golub_state${query}`, {
    method,
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      ...(!SUPABASE_SERVICE_KEY.startsWith('sb_secret_') ? { Authorization: `Bearer ${SUPABASE_SERVICE_KEY}` } : {}),
      'Content-Type': 'application/json',
      ...(method === 'POST' ? { Prefer: 'resolution=merge-duplicates,return=minimal' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(`Supabase HTTP ${response.status}: ${(await response.text()).slice(0, 500)}`);
  return method === 'GET' ? response.json() : undefined;
}

async function initializeRemoteDb() {
  if (!REMOTE_DB) return;
  const rows = await supabaseRequest('GET', '?id=eq.main&select=data');
  if (rows.length && rows[0].data && typeof rows[0].data === 'object') {
    for (const key of Object.keys(db)) delete db[key];
    Object.assign(db, rows[0].data);
    db.files = db.files || {};
    delete db.code;
    console.log('Golub: данные загружены из Supabase.');
  } else {
    await supabaseRequest('POST', '?on_conflict=id', [{ id: 'main', data: db }]);
    console.log('Golub: создана первая запись в Supabase.');
  }
}

// Перенос аккаунтов из прошлой версии: им выдаётся юзернейм, войти можно и по старому имени.
const TR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
function freeUsername(from) {
  let base = [...from.toLowerCase()].map(c => TR[c] ?? c).join('').replace(/[^a-z0-9_]/g, '').replace(/^[^a-z]+/, '').slice(0, 16) || 'user';
  while (base.length < 3) base += '_';
  let name = base;
  for (let n = 2; Object.values(db.users).some(u => u.username === name); n++) name = base + n;
  return name;
}
for (const u of Object.values(db.users)) if (!u.username) { u.legacy = u.name; u.username = freeUsername(u.name); }
if (!Object.values(db.users).some(u => u.owner) && Object.values(db.users)[0]) Object.values(db.users)[0].owner = true;

let timer = null;
let remoteWrite = Promise.resolve();
function flush() {
  clearTimeout(timer);
  timer = null;
  if (REMOTE_DB) {
    const snapshot = JSON.parse(JSON.stringify(db));
    remoteWrite = remoteWrite.then(() => supabaseRequest('POST', '?on_conflict=id', [{ id: 'main', data: snapshot }]))
      .catch(error => console.error(`Не удалось сохранить данные в Supabase: ${error.message}`));
    return remoteWrite;
  }
  fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db), { mode: 0o600 });
  fs.renameSync(DB_FILE + '.tmp', DB_FILE);
}
function save() {
  if (!timer) timer = setTimeout(flush, 300);
}

const findUser = s => {
  const q = String(s || '').trim().replace(/^@/, '').toLowerCase();
  const all = Object.values(db.users);
  return all.find(u => u.username === q) || all.find(u => u.legacy && u.legacy.toLowerCase() === q);
};
function setPassword(u, pass) {
  u.salt = id(16);
  u.hash = hashPass(pass, u.salt);
}
function checkPassword(u, pass) {
  return typeof pass === 'string' && pass.length <= 100
    && crypto.timingSafeEqual(Buffer.from(hashPass(pass, u.salt), 'hex'), Buffer.from(u.hash, 'hex'));
}
function dropSessions(uid, keep) {
  for (const k in db.sessions) if (db.sessions[k].uid === uid && k !== keep) delete db.sessions[k];
}

if (process.argv[2] === 'reset') {
  const [name, pass] = process.argv.slice(3);
  const u = findUser(name);
  if (!u || !pass || pass.length < 6) {
    console.log('Так: node server.js reset ЮЗЕРНЕЙМ НОВЫЙ_ПАРОЛЬ (пароль от 6 символов)');
    process.exit(1);
  }
  setPassword(u, pass);
  dropSessions(u.id);
  flush();
  console.log(`Пароль для @${u.username} изменён.`);
  process.exit(0);
}

/* ---------- кто что видит и кому что слать ---------- */
const clients = new Set();
const isOnline = uid => [...clients].some(c => c.uid === uid);
const pub = u => ({
  id: u.id, username: u.username, name: u.name, bio: u.bio || '', status: u.status || '', avatar: u.avatar || '',
  banner: u.banner || '', bannerGradient: u.bannerGradient !== false,
  bannerAnimated: !!(u.premium && u.bannerAnimated), premium: !!u.premium,
  owner: !!u.owner, gone: !!u.gone, online: isOnline(u.id), lastSeen: u.lastSeen || 0,
});
const canSee = (uid, chat) => chat.type === 'channel' || chat.members.includes(uid);
const msgsOf = cid => own(db.msgs, cid) || (db.msgs[cid] = []);

function send(c, text) {
  c.send(text);
}
function emit(chat, event, except) {
  const text = JSON.stringify(event);
  for (const c of clients) if (c !== except && (!chat || canSee(c.uid, chat))) send(c, text);
}
function emitTo(uid, event) {
  for (const c of clients) if (c.uid === uid) send(c, JSON.stringify(event));
}
function snapshot(u) {
  const chats = Object.values(db.chats).filter(c => canSee(u.id, c));
  return {
    type: 'init', me: u.id, chats,
    users: Object.values(db.users).map(pub),
    msgs: Object.fromEntries(chats.map(c => [c.id, (own(db.msgs, c.id) || []).slice(-SEND_PER_CHAT)])),
    reads: Object.fromEntries(chats.map(c => [c.id, own(db.reads, c.id) || {}])),
  };
}

/* ---------- файлы ---------- */
const FILE_RE = /^\/files\/([a-f0-9]{32}\.[a-z0-9]{1,8})$/;
function fileMeta(url) {
  const m = FILE_RE.exec(typeof url === 'string' ? url : '');
  return m ? own(db.files, m[1]) : undefined;
}
// Файл удаляется вместе с последним местом, где он использовался.
function dropFile(url) {
  const m = FILE_RE.exec(url || '');
  if (!m) return;
  const used = Object.values(db.msgs).some(l => l.some(x => x.img === url || x.voice?.url === url || x.file?.url === url))
    || Object.values(db.users).some(u => u.avatar === url);
  if (used) return;
  delete db.files[m[1]];
  fs.rm(path.join(UPLOADS, m[1]), { force: true }, () => {});
}
const dropMessageFiles = m => [m.img, m.voice?.url, m.file?.url].forEach(u => u && dropFile(u));

/* ---------- действия ---------- */
function chatFor(u, cid) {
  const chat = own(db.chats, cid);
  if (!chat || !canSee(u.id, chat)) throw new Oops('Нет такого чата');
  return chat;
}
function messageIn(chat, mid) {
  const m = msgsOf(chat.id).find(x => x.id === mid);
  if (!m) throw new Oops('Этого сообщения уже нет');
  return m;
}
function manageable(u, cid) {
  const chat = chatFor(u, cid);
  if (chat.type !== 'channel' && chat.type !== 'group') throw new Oops('Этот чат нельзя изменить');
  if (chat.by !== u.id && !u.owner) throw new Oops('Это может только создатель чата');
  return chat;
}
function markRead(u, chat, ts) {
  const reads = own(db.reads, chat.id) || (db.reads[chat.id] = {});
  if (ts > (reads[u.id] || 0)) {
    reads[u.id] = ts;
    emit(chat, { type: 'read', chat: chat.id, uid: u.id, ts });
    save();
  }
}
function content(p) {
  const m = { text: clean(p.text, MAX_TEXT) };
  if (p.img) {
    if (fileMeta(p.img)?.kind !== 'image') throw new Oops('Фото не найдено');
    m.img = p.img;
  }
  if (p.voice) {
    if (fileMeta(p.voice.url)?.kind !== 'audio') throw new Oops('Запись не найдена');
    const peaks = Array.isArray(p.voice.peaks) ? p.voice.peaks.slice(0, 48) : [];
    m.voice = {
      url: p.voice.url, dur: Math.min(600, Math.max(1, Math.round(p.voice.dur) || 1)),
      peaks: peaks.map(n => Math.min(100, Math.max(0, n | 0))),
    };
  }
  if (p.file) {
    const meta = fileMeta(p.file);
    if (!meta) throw new Oops('Файл не найден');
    m.file = { url: p.file, name: meta.name, size: meta.size };
  }
  if (p.sticker) {
    if (!STICKERS.has(p.sticker)) throw new Oops('Такого стикера нет');
    m.sticker = p.sticker;
    m.text = '';
  }
  if (!m.text && !m.img && !m.voice && !m.file && !m.sticker) throw new Oops('Пустое сообщение');
  return m;
}
function post(u, chat, body, extra) {
  const msgs = msgsOf(chat.id);
  const m = { id: id(), chat: chat.id, uid: u.id, ts: Date.now(), ...body, ...extra };
  msgs.push(m);
  if (msgs.length > KEEP_PER_CHAT) msgs.splice(0, msgs.length - KEEP_PER_CHAT).forEach(dropMessageFiles);
  emit(chat, { type: 'msg', msg: m });
  markRead(u, chat, m.ts);
  save();
}
const members = list => (Array.isArray(list) ? list.slice(0, 200) : []).filter(x => own(db.users, x) && !db.users[x].gone);

const actions = {
  send(u, p) {
    const chat = chatFor(u, p.chat);
    const extra = {};
    if (msgsOf(chat.id).some(x => x.id === p.replyTo)) extra.replyTo = p.replyTo;
    if (typeof p.cid === 'string' && p.cid.length <= 40) extra.cid = p.cid;
    post(u, chat, content(p), extra);
  },
  forward(u, p) {
    const src = messageIn(chatFor(u, p.from), p.id);
    const chat = chatFor(u, p.chat);
    const body = {};
    for (const k of ['text', 'img', 'voice', 'file', 'sticker']) if (src[k] !== undefined) body[k] = src[k];
    post(u, chat, body, { fwd: src.fwd || src.uid });
  },
  edit(u, p) {
    const chat = chatFor(u, p.chat);
    const m = messageIn(chat, p.id);
    if (m.uid !== u.id) throw new Oops('Это не ваше сообщение');
    const text = clean(p.text, MAX_TEXT);
    if (m.sticker || m.voice) throw new Oops('Это сообщение нельзя изменить');
    if (!text && !m.img && !m.file) throw new Oops('Пустое сообщение');
    if (text === m.text) return;
    m.text = text;
    m.edited = true;
    emit(chat, { type: 'msg', msg: m });
    save();
  },
  delete(u, p) {
    const chat = chatFor(u, p.chat);
    const m = messageIn(chat, p.id);
    if (m.uid !== u.id && !(u.owner && (chat.type === 'channel' || chat.type === 'group'))) throw new Oops('Это не ваше сообщение');
    const msgs = msgsOf(chat.id);
    msgs.splice(msgs.indexOf(m), 1);
    dropMessageFiles(m);
    if (chat.pinned === m.id) {
      delete chat.pinned;
      emit(chat, { type: 'chat', chat });
    }
    emit(chat, { type: 'del', chat: chat.id, id: m.id });
    save();
  },
  react(u, p) {
    const chat = chatFor(u, p.chat);
    const m = messageIn(chat, p.id);
    if (!REACTIONS.has(p.emoji)) throw new Oops('Такой реакции нет');
    const all = m.reactions || (m.reactions = {});
    const who = all[p.emoji] || [];
    all[p.emoji] = who.includes(u.id) ? who.filter(x => x !== u.id) : [...who, u.id];
    if (!all[p.emoji].length) delete all[p.emoji];
    emit(chat, { type: 'msg', msg: m });
    save();
  },
  typing(u, p) {
    const chat = chatFor(u, p.chat);
    const text = JSON.stringify({ type: 'typing', chat: chat.id, uid: u.id });
    for (const c of clients) if (c.uid !== u.id && canSee(c.uid, chat)) send(c, text);
  },
  read(u, p) {
    markRead(u, chatFor(u, p.chat), Math.min(Number(p.ts) || 0, Date.now()));
  },
  pin(u, p) {
    const chat = chatFor(u, p.chat);
    if (p.id === null) delete chat.pinned;
    else chat.pinned = messageIn(chat, p.id).id;
    emit(chat, { type: 'chat', chat });
    save();
  },
  channel(u, p) {
    const name = clean(p.name, 60).toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 32);
    if (!name) throw new Oops('Назовите канал буквами или цифрами');
    const channels = Object.values(db.chats).filter(c => c.type === 'channel');
    if (channels.some(c => c.name === name)) throw new Oops('Такой канал уже есть');
    if (channels.length >= 100) throw new Oops('Каналов уже слишком много');
    const chat = { id: 'c' + id(), type: 'channel', name, about: clean(p.about, 80), by: u.id, at: Date.now() };
    db.chats[chat.id] = chat;
    emit(chat, { type: 'chat', chat });
    save();
    return { chat: chat.id };
  },
  group(u, p) {
    const name = clean(p.name, 40);
    if (!name) throw new Oops('Как назовём группу?');
    if (Object.values(db.chats).filter(c => c.type === 'group' && c.by === u.id).length >= 50) throw new Oops('Групп уже слишком много');
    const chat = { id: 'g' + id(), type: 'group', name, about: '', by: u.id, at: Date.now(), members: [...new Set([u.id, ...members(p.members)])] };
    db.chats[chat.id] = chat;
    emit(chat, { type: 'chat', chat });
    save();
    return { chat: chat.id };
  },
  addMembers(u, p) {
    const chat = chatFor(u, p.chat);
    if (chat.type !== 'group') throw new Oops('Это не группа');
    const fresh = members(p.members).filter(x => !chat.members.includes(x));
    chat.members.push(...fresh);
    emit(chat, { type: 'chat', chat });
    for (const uid of fresh) emitTo(uid, { type: 'chat', chat, msgs: msgsOf(chat.id).slice(-SEND_PER_CHAT) });
    save();
  },
  leave(u, p) {
    const chat = chatFor(u, p.chat);
    if (chat.type !== 'group') throw new Oops('Выйти можно только из группы');
    chat.members = chat.members.filter(x => x !== u.id);
    emitTo(u.id, { type: 'drop', chat: chat.id });
    if (chat.members.length) {
      if (chat.by === u.id) chat.by = chat.members[0];
      emit(chat, { type: 'chat', chat });
    } else removeChat(chat);
    save();
  },
  chatEdit(u, p) {
    const chat = manageable(u, p.chat);
    const name = chat.type === 'channel'
      ? clean(p.name, 60).toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 32)
      : clean(p.name, 40);
    if (!name) throw new Oops('Название не может быть пустым');
    if (chat.type === 'channel' && Object.values(db.chats).some(c => c !== chat && c.type === 'channel' && c.name === name)) throw new Oops('Такой канал уже есть');
    chat.name = name;
    chat.about = clean(p.about, 80);
    emit(chat, { type: 'chat', chat });
    save();
  },
  chatDelete(u, p) {
    const chat = manageable(u, p.chat);
    if (chat.id === 'general') throw new Oops('Общий канал удалить нельзя');
    emit(chat, { type: 'drop', chat: chat.id });
    removeChat(chat);
    save();
  },
  dm(u, p) {
    const other = own(db.users, p.uid);
    if (!other || other.id === u.id) throw new Oops('Нет такого человека');
    const cid = 'dm:' + [u.id, other.id].sort().join(':');
    let chat = own(db.chats, cid);
    if (!chat) {
      chat = db.chats[cid] = { id: cid, type: 'dm', members: [u.id, other.id], at: Date.now() };
      emit(chat, { type: 'chat', chat });
      save();
    }
    return { chat: cid };
  },
  profile(u, p) {
    const name = clean(p.name, 30);
    const username = clean(p.username, 21).replace(/^@/, '').toLowerCase();
    if (!name) throw new Oops('Имя не может быть пустым');
    if (username !== u.username) {
      if (!USERNAME_RE.test(username)) throw new Oops(USERNAME_HELP);
      if (findUser(username)) throw new Oops('Этот юзернейм уже занят');
    }
    const avatar = p.avatar === undefined ? u.avatar : p.avatar;
    if (avatar && fileMeta(avatar)?.kind !== 'image') throw new Oops('Фото не найдено');
    const banner = p.banner === undefined ? (u.banner || '') : p.banner;
    if (typeof banner !== 'string' || (banner && !/^#[0-9a-f]{6}$/i.test(banner))) throw new Oops('Выберите корректный цвет баннера');
    const bannerGradient = p.bannerGradient === undefined ? u.bannerGradient !== false : !!p.bannerGradient;
    const old = u.avatar;
    const bannerAnimated = !!(u.premium && p.bannerAnimated);
    Object.assign(u, { name, username, bio: clean(p.bio, 120), status: clean(p.status, 40), avatar: avatar || '', banner, bannerGradient, bannerAnimated });
    delete u.legacy;
    if (old && old !== u.avatar) dropFile(old);
    emit(null, { type: 'user', user: pub(u) });
    save();
  },
  premiumSet(u, p) {
    if (!u.owner) throw new Oops('Выдавать Golub Premium может только владелец');
    const target = own(db.users, p.uid);
    if (!target || target.gone) throw new Oops('Пользователь не найден');
    target.premium = p.enabled === true;
    if (!target.premium) target.bannerAnimated = false;
    emit(null, { type: 'user', user: pub(target) });
    save();
  },
  rtc(u, p) {
    const chat = chatFor(u, p.chat);
    if (chat.type !== 'dm' || !Array.isArray(chat.members)) throw new Oops('Звонки пока доступны в личных чатах');
    const target = own(db.users, p.to);
    if (!target || target.gone || target.id === u.id || !chat.members.includes(target.id)) throw new Oops('Собеседник не найден в этом чате');
    if (!p.signal || typeof p.signal.kind !== 'string' || JSON.stringify(p.signal).length > 24000) throw new Oops('Сигнал звонка повреждён');
    const recipients = [...clients].filter(client => client.uid === target.id);
    for (const client of recipients) client.send(JSON.stringify({type:'rtc', chat:p.chat, from:u.id, signal:p.signal}));
    return { delivered: recipients.length > 0 };
  },
  password(u, p, c) {
    if (!checkPassword(u, p.old)) throw new Oops('Старый пароль не подходит');
    if (typeof p.password !== 'string' || p.password.length < 6 || p.password.length > 100) throw new Oops('Новый пароль: от 6 символов');
    setPassword(u, p.password);
    dropSessions(u.id, c.session);
    for (const other of clients) if (other.uid === u.id && other.session !== c.session) other.close();
    save();
  },
  remove(u, p) {
    const other = own(db.users, p.uid);
    if (!u.owner || !other || other === u) throw new Oops('Это может только владелец');
    other.gone = true;
    dropSessions(other.id);
    for (const chat of Object.values(db.chats)) {
      if (chat.type === 'group' && chat.members.includes(other.id)) {
        chat.members = chat.members.filter(x => x !== other.id);
        emit(chat, { type: 'chat', chat });
      }
    }
    for (const c of clients) if (c.uid === other.id) c.close();
    emit(null, { type: 'user', user: pub(other) });
    save();
  },
};
function removeChat(chat) {
  const msgs = own(db.msgs, chat.id) || [];
  delete db.chats[chat.id];
  delete db.msgs[chat.id];
  delete db.reads[chat.id];
  msgs.forEach(dropMessageFiles);
}

/* ---------- защита от перебора и спама ---------- */
const buckets = new Map();
const tickets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b || now - b.from > windowMs) buckets.set(key, (b = { from: now, n: 0, windowMs }));
  return ++b.n > max;
}
setInterval(() => {
  for (const [k, b] of buckets) if (Date.now() - b.from > b.windowMs) buckets.delete(k);
  for (const [k, t] of tickets) if (t.until < Date.now()) tickets.delete(k);
}, 600000).unref();

// Адрес посетителя. За туннелем (CloudPub и т. п.) все приходят с 127.0.0.1, поэтому смотрим заголовок.
function ipOf(req) {
  const direct = req.socket.remoteAddress || '';
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return /^(::1|127\.|::ffff:127\.)/.test(direct) && forwarded ? forwarded : direct;
}

/* ---------- вход и регистрация ---------- */
function sessionKey(req) {
  const found = /(?:^|;\s*)golub=([a-f0-9]{64})/.exec(req.headers.cookie || '');
  return found ? sha(found[1]) : null;
}
function auth(req) {
  const session = own(db.sessions, sessionKey(req));
  const u = session ? own(db.users, session.uid) : undefined;
  return u && !u.gone ? u : undefined;
}
function cookie(req, value, maxAge) {
  const secure = String(req.headers['x-forwarded-proto']).startsWith('https') ? '; Secure' : '';
  return `golub=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}
function openSession(req, res, u) {
  const token = id(32);
  const mine = Object.entries(db.sessions).filter(([, s]) => s.uid === u.id).sort((a, b) => b[1].at - a[1].at);
  for (const [key] of mine.slice(9)) delete db.sessions[key];
  db.sessions[sha(token)] = { uid: u.id, at: Date.now() };
  save();
  res.setHeader('Set-Cookie', cookie(req, token, 31536000));
}
function register(req, res, p) {
  const username = clean(p.username, 21).replace(/^@/, '').toLowerCase();
  const name = clean(p.name, 30);
  if (!name) throw new Oops('Как вас зовут?');
  if (!USERNAME_RE.test(username)) throw new Oops(USERNAME_HELP);
  if (typeof p.password !== 'string' || p.password.length < 6 || p.password.length > 100) throw new Oops('Пароль: от 6 до 100 символов');
  if (findUser(username)) throw new Oops('Этот юзернейм уже занят', 409);
  if (Object.keys(db.users).length >= 500 || limited('register', 30, 3600000)) throw new Oops('Сейчас новые аккаунты не создаются', 429);
  const u = { id: 'u' + id(6), username, name, bio: '', status: '', avatar: '', lastSeen: Date.now() };
  if (!Object.keys(db.users).length) u.owner = true;
  setPassword(u, p.password);
  db.users[u.id] = u;
  const saved = 'saved:' + u.id;
  db.chats[saved] = { id: saved, type: 'saved', members: [u.id], at: Date.now() };
  emit(null, { type: 'user', user: pub(u) });
  openSession(req, res, u);
}
function login(req, res, p) {
  const who = clean(p.username, 40).toLowerCase();
  if (limited(`login:${ipOf(req)}:${who}`, 10, 300000) || limited(`login:${who}`, 50, 600000) || limited('login:all', 120, 60000)) {
    throw new Oops('Слишком много попыток. Подождите несколько минут.', 429);
  }
  const u = findUser(who);
  if (!u || u.gone || !checkPassword(u, p.password)) throw new Oops('Неверный юзернейм или пароль', 401);
  openSession(req, res, u);
}

/* ---------- HTTP ---------- */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
  + "font-src https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'";

function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(body));
}
function page(res) {
  const html = '<!doctype html>\n<html lang="ru"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content">'
    + '<meta name="theme-color" content="#0b0b0c"><title>Golub</title>'
    + '<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon-192.png">'
    + '<link rel="apple-touch-icon" href="/apple-touch-icon.png">'
    + '<link rel="stylesheet" href="/style.css">'
    + '</head><body>' + fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8') + '</body></html>';
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  });
  res.end(html);
}
function body(req, max) {
  return new Promise((resolve, reject) => {
    let chunks = [], size = 0;
    req.on('data', d => {
      size += d.length;
      if (chunks && size > max) { chunks = null; reject(new Oops('Слишком большой файл (до 20 МБ)', 413)); }
      if (chunks) chunks.push(d);
    });
    req.on('end', () => chunks && resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
// Только JSON: чужой сайт не сможет отправить такой запрос формой.
async function jsonBody(req) {
  if (!String(req.headers['content-type']).startsWith('application/json')) throw new Oops('Нужен JSON', 415);
  try {
    const value = JSON.parse(await body(req, 32 * 1024));
    if (value && typeof value === 'object') return value;
  } catch (e) {
    if (e instanceof Oops) throw e;
  }
  throw new Oops('Непонятный запрос');
}

function sniff(buf, type) {
  const at = (from, s) => buf.toString('latin1', from, from + s.length) === s;
  if (buf.length >= 12) {
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ['image', 'jpg'];
    if (at(0, '\x89PNG\r\n\x1a\n')) return ['image', 'png'];
    if (at(0, 'GIF8')) return ['image', 'gif'];
    if (at(0, 'RIFF') && at(8, 'WEBP')) return ['image', 'webp'];
    if (type.startsWith('audio/')) {
      if (at(0, '\x1a\x45\xdf\xa3')) return ['audio', 'weba'];
      if (at(0, 'OggS')) return ['audio', 'oga'];
      if (at(4, 'ftyp')) return ['audio', 'm4a'];
    }
  }
  return null;
}
async function upload(req, res, u, query) {
  const type = String(req.headers['content-type']);
  if (!/^(image|audio)\/|^application\/octet-stream/.test(type)) throw new Oops('Так файл не принимается', 415);
  if (limited(`upload:${u.id}`, 20, 60000)) throw new Oops('Слишком много файлов подряд', 429);
  const buf = await body(req, MAX_FILE);
  if (!buf.length) throw new Oops('Файл пустой');
  const day = Date.now() - 86400000;
  const today = Object.values(db.files).reduce((n, f) => n + (f.by === u.id && f.at > day ? f.size : 0), 0);
  if (today + buf.length > DAY_QUOTA) throw new Oops('На сегодня лимит загрузок исчерпан', 429);
  const original = clean(query.get('name'), 120).replace(/[\\/]/g, '_') || 'файл';
  const media = type.startsWith('application/') ? null : sniff(buf, type);
  if (type.startsWith('image/') && media?.[0] !== 'image') throw new Oops('Подходят только JPEG, PNG, GIF и WebP', 415);
  if (type.startsWith('audio/') && media?.[0] !== 'audio') throw new Oops('Этот формат записи не поддерживается', 415);
  const kind = media ? media[0] : 'file';
  const ext = media ? media[1] : 'bin';
  const file = `${id(16)}.${ext}`;
  await fs.promises.writeFile(path.join(UPLOADS, file), buf);
  db.files[file] = { by: u.id, name: original, size: buf.length, kind, at: Date.now() };
  save();
  reply(res, 200, { url: `/files/${file}`, name: original, size: buf.length });
}
async function serveFile(req, res, file) {
  const full = path.join(UPLOADS, file);
  const stat = await fs.promises.stat(full).catch(() => null);
  if (!stat) throw new Oops('Нет такого файла', 404);
  const ext = file.split('.')[1];
  const headers = {
    'Content-Type': MEDIA[ext] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': 'sandbox', 'Cache-Control': 'private, max-age=31536000, immutable', 'Accept-Ranges': 'bytes',
  };
  if (!MEDIA[ext]) headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(own(db.files, file)?.name || file).replace(/['()*]/g, escape)}`;
  // Части файла нужны для перемотки голосовых и чтобы они играли на iPhone.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  let start = 0, end = stat.size - 1, status = 200;
  if (range && (range[1] || range[2])) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
    else start = Math.max(0, stat.size - Number(range[2]));
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers['Content-Length'] = end - start + 1;
  res.writeHead(status, headers);
  fs.createReadStream(full, { start, end }).on('error', () => res.destroy()).pipe(res);
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://golub');
  const route = `${req.method} ${url.pathname}`;

  if (route === 'GET /') return page(res);
  if (route === 'GET /manifest.webmanifest') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8' });
    return res.end(JSON.stringify(MANIFEST));
  }
  if (req.method === 'GET' && own(STATIC, url.pathname)) {
    const cache = url.pathname.endsWith('.png') ? 'public, max-age=86400' : 'no-cache';
    res.writeHead(200, { 'Content-Type': STATIC[url.pathname], 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
    return res.end(fs.readFileSync(path.join(PUBLIC, url.pathname.slice(1))));
  }
  if (route === 'GET /api/me') {
    const u = auth(req);
    if (!u) return reply(res, 401, { error: 'Нужно войти' });
    // одноразовый пропуск для живого соединения: чужой сайт прочитать его не может
    const ticket = id(24);
    tickets.set(ticket, { uid: u.id, session: sessionKey(req), until: Date.now() + 60000 });
    return reply(res, 200, { ticket });
  }
  if (route === 'GET /api/poll') {
    const u = auth(req);
    if (!u) return reply(res, 401, { error: 'Нужно войти' });
    let c = polls.get(url.searchParams.get('conn'));
    if (!c || c.uid !== u.id) c = pollClient(u, sessionKey(req));
    c.flush();
    c.wait = res;
    c.since = c.seen = Date.now();
    res.on('close', () => { if (c.wait === res) { c.wait = null; c.seen = Date.now(); } });
    if (c.queue.length) c.flush();
    return;
  }
  if (route === 'POST /api/act') {
    const u = auth(req);
    const p = await jsonBody(req);
    if (!u) throw new Oops('Нужно войти', 401);
    const c = polls.get(p.conn);
    if (!c || c.uid !== u.id) throw new Oops('Соединение потеряно', 409);
    c.seen = Date.now();
    return reply(res, 200, perform(c, u, p));
  }
  if (route === 'GET /api/username') {
    if (limited(`username:${ipOf(req)}`, 60, 60000)) throw new Oops('Слишком много запросов. Подождите минуту.', 429);
    const name = String(url.searchParams.get('u') || '').toLowerCase();
    if (!USERNAME_RE.test(name)) return reply(res, 200, { free: false, why: USERNAME_HELP });
    return reply(res, 200, findUser(name) ? { free: false, why: 'Уже занят' } : { free: true });
  }
  if (route === 'POST /api/register') {
    register(req, res, await jsonBody(req));
    return reply(res, 200, { ok: true });
  }
  if (route === 'POST /api/login') {
    login(req, res, await jsonBody(req));
    return reply(res, 200, { ok: true });
  }
  if (route === 'POST /api/logout') {
    await jsonBody(req);
    const key = sessionKey(req);
    if (own(db.sessions, key)) {
      delete db.sessions[key];
      save();
      for (const c of clients) if (c.session === key) c.close();
    }
    res.setHeader('Set-Cookie', cookie(req, '', 0));
    return reply(res, 200, { ok: true });
  }

  const u = auth(req);
  if (route === 'POST /api/upload') {
    if (!u) throw new Oops('Нужно войти', 401);
    return upload(req, res, u, url.searchParams);
  }
  const file = req.method === 'GET' && FILE_RE.exec(url.pathname);
  if (file) {
    if (!u) throw new Oops('Нужно войти', 401);
    return serveFile(req, res, file[1]);
  }
  reply(res, 404, { error: 'Не найдено' });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(e => {
    if (!(e instanceof Oops)) console.error(e);
    if (!res.headersSent) reply(res, e.status || 500, { error: e instanceof Oops ? e.message : 'Что-то сломалось на сервере' });
    req.resume();
  });
});

/* ---------- WebSocket ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });

function attach(c, u) {
  const wasOnline = isOnline(u.id);
  c.uid = u.id;
  clients.add(c);
  if (!wasOnline) emit(null, { type: 'user', user: pub(u) }, c);
  send(c, JSON.stringify(snapshot(u)));
}
function detach(c) {
  if (!clients.delete(c) || isOnline(c.uid)) return;
  const u = own(db.users, c.uid);
  if (!u) return;
  u.lastSeen = Date.now();
  save();
  emit(null, { type: 'user', user: pub(u) });
}
function perform(c, u, p) {
  const action = own(actions, p.type);
  if (!action) return { ok: false, error: 'Неизвестное действие' };
  const quiet = p.type === 'typing' || p.type === 'read' || p.type === 'rtc';
  if (u.gone || limited(`${quiet ? 'quiet' : 'act'}:${u.id}`, quiet ? 150 : 30, 10000)) {
    return { ok: false, error: 'Слишком часто. Подождите пару секунд.' };
  }
  try {
    return { ok: true, ...action(u, p, c) };
  } catch (e) {
    if (!(e instanceof Oops)) console.error(e);
    return { ok: false, error: e instanceof Oops ? e.message : 'Что-то сломалось на сервере' };
  }
}

function connected(ws, u, session) {
  const c = {
    ws, session, alive: true,
    send: text => { if (ws.readyState === 1) ws.send(text); },
    close: () => ws.close(),
  };
  ws.on('pong', () => { c.alive = true; });
  ws.on('error', () => {});
  ws.on('message', data => {
    let p;
    try { p = JSON.parse(data); } catch { return; }
    if (p && typeof p === 'object') c.send(JSON.stringify({ type: 'reply', rid: p.rid, ...perform(c, u, p) }));
  });
  ws.on('close', () => detach(c));
  attach(c, u);
}

/* Запасной путь без WebSocket (длинные опросы): на случай, если туннель или прокси его не пропускает. */
const polls = new Map();
function pollClient(u, session) {
  const c = {
    conn: id(12), session, queue: [], wait: null, since: 0, seen: Date.now(),
    send(text) {
      c.queue.push(text);
      if (c.queue.length > 1000) return c.close();
      if (c.wait) setImmediate(c.flush);
    },
    flush() {
      const res = c.wait;
      if (!res) return;
      c.wait = null;
      c.seen = Date.now();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(`{"conn":"${c.conn}","events":[${c.queue.splice(0).join(',')}]}`);
    },
    close() {
      polls.delete(c.conn);
      c.flush();
      detach(c);
    },
  };
  polls.set(c.conn, c);
  attach(c, u);
  return c;
}
setInterval(() => {
  const now = Date.now();
  for (const c of polls.values()) {
    if (c.wait && now - c.since > 25000) c.flush();
    else if (!c.wait && now - c.seen > 40000) c.close();
  }
}, 5000).unref();

server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => {});
  const url = new URL(req.url, 'http://golub');
  const key = url.searchParams.get('t') || '';
  const ticket = tickets.get(key);
  tickets.delete(key);
  const u = ticket && own(db.users, ticket.uid);
  if (url.pathname !== '/ws' || !u || u.gone || ticket.until < Date.now() || !own(db.sessions, ticket.session)) {
    socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
    return;
  }
  wss.handleUpgrade(req, socket, head, ws => connected(ws, u, ticket.session));
});

setInterval(() => {
  for (const c of clients) {
    if (!c.ws) continue;
    if (!c.alive) { c.ws.terminate(); continue; }
    c.alive = false;
    c.ws.ping();
  }
}, 30000).unref();

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await flush(); process.exit(0); });

server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Порт ${PORT} занят: возможно, Golub уже запущен в другом окне.` : e);
  process.exit(1);
});
initializeRemoteDb().then(() => server.listen(PORT, HOST, () => {
  if (!REMOTE_DB) flush();
  console.log(`\n  Golub запущен.\n\n  На этом компьютере:   http://localhost:${PORT}`);
  for (const nets of Object.values(os.networkInterfaces())) {
    for (const n of nets || []) {
      if (n.family !== 'IPv4' || n.internal) continue;
      const label = n.address.startsWith('26.') ? 'Через Radmin VPN:    ' : 'В той же Wi-Fi:      ';
      console.log(`  ${label} http://${n.address}:${PORT}`);
    }
  }
  if (!Object.keys(db.users).length) console.log('  Кто зарегистрируется первым, тот станет владельцем.');
  console.log('\n  Это окно не закрывайте: пока оно открыто, Golub работает.\n');
})).catch(error => {
  console.error(`Golub не запустился: не удалось открыть базу Supabase. ${error.message}`);
  process.exit(1);
});
