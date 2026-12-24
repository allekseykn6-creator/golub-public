'use strict';
/* Golub: окна, профили, приглашения и экран входа. */

/* ---------- окна ---------- */
let closing = 0;
const still = els => els.forEach(el => el.getAnimations().forEach(a => a.cancel()));
function openSheet(nodes, at) {
  const overlay = $('#overlay'), sheet = $('#sheet'), menu = !!at && wide.matches, was = overlay.hidden;
  clearTimeout(closing);
  still([overlay, sheet]);
  overlay.classList.toggle('menu', menu);
  sheet.removeAttribute('style');
  sheet.replaceChildren(...[nodes].flat(Infinity).filter(Boolean));
  overlay.hidden = false;
  if (menu) {
    const x = Math.max(8, Math.min(at.x, innerWidth - sheet.offsetWidth - 8)), y = Math.max(8, Math.min(at.y, innerHeight - sheet.offsetHeight - 8));
    sheet.style.left = x + 'px'; sheet.style.top = y + 'px';
    sheet.style.transformOrigin = `${at.x - x}px ${at.y - y}px`;
    anim(sheet, [{opacity:0, transform:'scale(.6)'}, {opacity:1, transform:'none'}], 300, SPRING);
  } else {
    if (was) anim(overlay, [{opacity:0}, {opacity:1}], 240);
    anim(sheet, [{transform:wide.matches ? 'translateY(36px) scale(.92)' : 'translateY(100%)'}, {transform:'none'}], 420, wide.matches ? SPRING : OUT);
  }
  sheet.scrollTop = 0;
  sheet.focus({preventScroll:true});
}
function closeSheet() {
  const overlay = $('#overlay'), sheet = $('#sheet');
  if (overlay.hidden) return;
  const done = () => { overlay.hidden = true; sheet.replaceChildren(); still([overlay, sheet]); };
  if (calm.matches) return done();
  const out = overlay.classList.contains('menu') ? 'scale(.8)' : wide.matches ? 'translateY(24px) scale(.95)' : 'translateY(70%)';
  anim(overlay, [{opacity:1}, {opacity:0}], 190, 'ease-in', {fill:'forwards'});
  anim(sheet, [{transform:'none'}, {transform:out}], 190, 'ease-in', {fill:'forwards'});
  clearTimeout(closing);
  closing = setTimeout(done, 180);
}
const row = (icon, label, fn) => h('button', {type:'button', class:'row', on:{click:fn}}, ic(icon), label);
const action = (icon, label, fn) => row(icon, label, () => { closeSheet(); fn(); });
function danger(icon, label, sure, fn) {
  const text = h('span', null, label);
  const b = h('button', {type:'button', class:'row', on:{click:() => {
    if (!b.classList.contains('armed')) { b.classList.add('armed'); text.textContent = sure; return; }
    closeSheet(); fn();
  }}}, ic(icon), text);
  return b;
}
const field = (label, el) => h('label', {class:'field'}, label, el);
function toggle(icon, label, on, change) {
  const b = h('button', {type:'button', class:'row', 'aria-pressed':String(!!on), on:{click:async () => b.setAttribute('aria-pressed', String(await change(b.getAttribute('aria-pressed') !== 'true')))}}, ic(icon), label, h('i', {class:'switch'}));
  return b;
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    // по обычному http буфер обмена браузера недоступен, копируем по-старому
    const area = h('textarea', {value:text, style:'position:fixed;opacity:0'});
    document.body.append(area); area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}
const others = () => [...S.users.values()].filter(u => u.id !== S.me && !u.gone);
function userPicker(list, chosen) {
  return list.map(u => {
    const b = h('button', {type:'button', class:'row', 'aria-pressed':'false', on:{click:() => {
      if (!chosen.delete(u.id)) chosen.add(u.id);
      b.setAttribute('aria-pressed', String(chosen.has(u.id)));
    }}}, userAv(u, 36, true), h('span', null, u.name, h('small', null, '@' + u.username)), h('span', {class:'check'}, ic('check')));
    return b;
  });
}

/* ---------- меню сообщения и чата ---------- */
function messageMenu(id, at) {
  const c = S.chats.get(UI.chat), m = c && findMsg(c.id, id);
  if (!m || m.pending || m.failed) return;
  const mine = m.uid === S.me, many = c.type === 'channel' || c.type === 'group';
  const saved = [...S.chats.values()].find(x => x.type === 'saved');
  const readers = mine && many ? Object.entries(S.reads[c.id] || {}).filter(([u, t]) => u !== S.me && t >= m.ts).map(([u]) => user(u).name) : [];
  openSheet([
    h('div', {class:'react-row'}, REACTIONS.map(e => h('button', {type:'button', class:m.reactions?.[e]?.includes(S.me) ? 'on' : '', 'aria-label':'Реакция ' + e, on:{click:ev => { react(id, e, ev.currentTarget); closeSheet(); }}}, e))),
    action('reply', 'Ответить', () => startReply(id)),
    m.text ? action('copy', 'Копировать текст', () => copy(m.text).then(ok => toast(ok ? 'Скопировано' : 'Не получилось скопировать'))) : null,
    action('forward', 'Переслать', () => forwardSheet(c.id, id)),
    c.type !== 'saved' && saved ? action('bookmark', 'В Избранное', () => run('forward', {from:c.id, id, chat:saved.id}).then(r => r && toast('Сохранено в Избранное'))) : null,
    action('pin', c.pinned === id ? 'Открепить' : 'Закрепить', () => run('pin', {chat:c.id, id:c.pinned === id ? null : id})),
    mine && !m.sticker && !m.voice ? action('edit', 'Изменить', () => startEdit(id)) : null,
    mine || (many && user(S.me).owner) ? danger('trash', 'Удалить у всех', 'Нажмите ещё раз, чтобы удалить', () => run('delete', {chat:c.id, id})) : null,
    readers.length ? h('p', {class:'note'}, 'Прочитали: ' + readers.join(', ')) : null
  ], at);
  $('#sheet').querySelectorAll('.react-row button').forEach((b, i) => anim(b, [{transform:'scale(0)'}, {transform:'scale(1)'}], 360, SPRING, {delay:50 + i * 24, fill:'backwards'}));
}
function flip(list, id) {
  prefs[list] = prefs[list].includes(id) ? prefs[list].filter(x => x !== id) : [...prefs[list], id];
  savePrefs(); schedule();
}
function chatMenu(id, at) {
  if (!S.chats.has(id)) return;
  openSheet([
    action('pin', prefs.pinned.includes(id) ? 'Открепить чат' : 'Закрепить чат', () => flip('pinned', id)),
    action(isMuted(id) ? 'bell' : 'belloff', isMuted(id) ? 'Включить уведомления' : 'Без звука', () => flip('muted', id)),
    unread(id) ? action('checks', 'Отметить прочитанным', () => {
      const last = lastOf(id);
      (S.reads[id] || (S.reads[id] = {}))[S.me] = last.ts;
      run('read', {chat:id, ts:last.ts}); schedule();
    }) : null
  ], at);
}

/* ---------- профили и сведения о чате ---------- */
function profileBlock(u) {
  return h('div', {class:'card-block'},
    h('div', {class:'profile-banner' + (u.banner && u.bannerGradient !== false ? ' gradient' : ''), style:u.banner ? `--profile-banner:${u.banner}` : ''}),
    h('button', {type:'button', class:'avbtn', 'aria-label':'Фото профиля', on:{click:e => u.avatar && openPhoto(u.avatar, e.currentTarget)}}, userAv(u, 96, u.id !== S.me)),
    h('h2', null, u.name),
    u.username ? h('button', {type:'button', class:'handle', title:'Скопировать юзернейм', on:{click:() => copy('@' + u.username).then(ok => ok && toast('Юзернейм скопирован'))}}, '@' + u.username, ic('copy')) : null,
    u.status ? h('div', null, h('span', {class:'chip'}, u.status)) : null,
    u.bio ? h('p', {class:'about'}, u.bio) : null,
    h('p', null, seen(u) + (u.owner ? ' · владелец' : '')));
}
function profileSheet(uid) {
  const u = user(uid), me = uid === S.me;
  openSheet([
    profileBlock(u),
    me ? action('edit', 'Изменить профиль', settingsSheet) : null,
    !me && !u.gone ? h('button', {type:'button', class:'primary', on:{click:() => { closeSheet(); openDm(uid); }}}, ic('send'), 'Написать') : null,
    !me && user(S.me).owner && !u.gone ? danger('trash', 'Удалить из Golub', 'Удалить аккаунт? Нажмите ещё раз', () => run('remove', {uid})) : null
  ]);
}
function infoContent(c, who, photos) {
  const muted = isMuted(c.id), pinned = prefs.pinned.includes(c.id), many = c.type === 'channel' || c.type === 'group';
  const quick = (icon, label, fn) => h('button', {type:'button', on:{click:fn}}, ic(icon), label);
  const quicks = h('div', {class:'actions'},
    c.type !== 'saved' ? quick(muted ? 'belloff' : 'bell', muted ? 'Без звука' : 'Звук', () => flip('muted', c.id)) : null,
    quick('pin', pinned ? 'Открепить' : 'Закрепить', () => flip('pinned', c.id)),
    c.type === 'group' ? quick('userplus', 'Добавить', () => membersSheet(c)) : null,
    many && canManage(c) ? quick('edit', 'Изменить', () => chatForm(c.type === 'group' ? 'Изменить группу' : 'Изменить канал', c, 'Сохранить', v => net.act('chatEdit', {...v, chat:c.id}))) : null);
  const head = c.type === 'dm' ? profileBlock(peer(c))
    : h('div', {class:'card-block'}, chatAv(c, 96), h('h2', null, (c.type === 'channel' ? '#' : '') + title(c)),
      h('p', {class:'about'}, c.type === 'saved' ? 'Ваш личный склад: заметки, файлы, пересланное.' : c.about || ''));
  const sorted = many ? [...who].sort((a, b) => b.online - a.online || a.name.localeCompare(b.name, 'ru')) : [];
  return [head, quicks,
    photos.length ? h('h3', {class:'section'}, 'Фото') : null,
    photos.length ? h('div', {class:'media'}, photos.map(m => h('img', {src:previews.get(m.img) || m.img, alt:'Фото', on:{click:e => openPhoto(e.currentTarget.src, e.currentTarget)}}))) : null,
    many ? h('h3', {class:'section'}, `Участники: ${sorted.length}`) : null,
    ...sorted.map(u => personRow(u, () => profileSheet(u.id))),
    c.type === 'group' ? danger('exit', 'Выйти из группы', 'Нажмите ещё раз, чтобы выйти', () => { closeChat(); run('leave', {chat:c.id}); }) : null,
    many && canManage(c) && c.id !== 'general' ? danger('trash', c.type === 'group' ? 'Удалить группу' : 'Удалить канал', 'Вместе с перепиской? Нажмите ещё раз', () => { closeChat(); run('chatDelete', {chat:c.id}); }) : null];
}

/* ---------- создание, пересылка ---------- */
function createSheet() {
  openSheet([h('h2', null, 'Создать'),
    action('user', 'Написать человеку', newDmSheet),
    action('users', 'Новая группа', newGroupSheet),
    action('hash', 'Новый канал', () => chatForm('Новый канал', {}, 'Создать канал', v => net.act('channel', v))),
    S.invite ? action('userplus', 'Пригласить друга', inviteSheet) : null]);
}
function newDmSheet() {
  const find = h('input', {id:'dmFind', placeholder:'имя или @юзернейм', autocomplete:'off'}), found = h('div');
  const paint = () => {
    const q = find.value.trim().toLowerCase().replace(/^@/, '');
    const list = others().filter(u => u.name.toLowerCase().includes(q) || u.username.includes(q));
    found.replaceChildren(...(list.length ? list.map(u => personRow(u, () => { closeSheet(); openDm(u.id); }))
      : [h('p', {class:'note'}, others().length ? 'Никого не нашлось.' : 'Пока здесь только вы. Пригласите друга.')]));
  };
  find.addEventListener('input', paint); paint();
  openSheet([h('h2', null, 'Написать'), field('Кому', find), found]);
  if (finePointer.matches) find.focus();
}
function newGroupSheet() {
  const name = h('input', {id:'groupName', maxLength:40, placeholder:'например, Дача', autocomplete:'off', required:true});
  const chosen = new Set(), list = others();
  openSheet([h('h2', null, 'Новая группа'), h('form', {on:{submit:async e => {
    e.preventDefault();
    const r = await run('group', {name:name.value, members:[...chosen]});
    if (r) { closeSheet(); openWhenReady(r.chat); }
  }}}, field('Название', name), list.length ? h('div', {class:'label'}, 'Кого добавить') : null, userPicker(list, chosen), h('button', {type:'submit', class:'primary'}, 'Создать группу'))]);
  if (finePointer.matches) name.focus();
}
function chatForm(heading, c, button, save) {
  const name = h('input', {id:'chatName', value:c.name || '', maxLength:40, placeholder:'например, кино', autocomplete:'off', required:true});
  const about = h('input', {id:'chatAbout', value:c.about || '', maxLength:80, placeholder:'о чём тут говорят', autocomplete:'off'});
  openSheet([h('h2', null, heading), h('form', {on:{submit:async e => {
    e.preventDefault();
    try { const r = await save({name:name.value, about:about.value}); closeSheet(); if (r.chat) openWhenReady(r.chat); }
    catch (x) { toast(x.message); }
  }}}, field('Название', name), field('Описание', about), h('button', {type:'submit', class:'primary'}, button))]);
  if (finePointer.matches) name.focus();
}
function membersSheet(c) {
  const chosen = new Set(), list = others().filter(u => !c.members.includes(u.id));
  openSheet([h('h2', null, 'Добавить в группу'),
    list.length ? userPicker(list, chosen) : h('p', {class:'note'}, 'Все уже здесь.'),
    list.length ? h('button', {type:'button', class:'primary', on:{click:async () => {
      if (!chosen.size) return toast('Никого не выбрано');
      if (await run('addMembers', {chat:c.id, members:[...chosen]})) closeSheet();
    }}}, 'Добавить') : null]);
}
function forwardSheet(from, id) {
  const chats = [...S.chats.values()].filter(c => c.id !== from).sort((a, b) => (lastOf(b.id)?.ts || 0) - (lastOf(a.id)?.ts || 0));
  const have = new Set([...S.chats.values()].filter(c => c.type === 'dm').map(c => peer(c).id));
  const send = async chat => { closeSheet(); if (await run('forward', {from, id, chat})) { toast('Переслано'); openWhenReady(chat); } };
  const option = (av, label, fn) => h('button', {type:'button', class:'row', on:{click:fn}}, av, label);
  openSheet([h('h2', null, 'Переслать'),
    chats.map(c => option(chatAv(c, 36), title(c), () => send(c.id))),
    others().filter(u => !have.has(u.id)).map(u => option(userAv(u, 36), u.name, async () => { const r = await run('dm', {uid:u.id}); if (r) send(r.chat); }))]);
}

/* ---------- приглашение ---------- */
function inviteSheet() {
  if (!S.invite) return;
  const local = /^(localhost$|127\.|\[::1\])/.test(location.hostname);
  const lan = /^(192\.168\.|10\.|26\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
  const address = h('input', {id:'publicUrl', value:prefs.publicUrl || '', placeholder:'https://ваш-адрес.cloudpub.ru', autocomplete:'off', spellcheck:false, inputMode:'url'});
  const link = h('div', {class:'link'}), code = h('div', {class:'code'}), note = h('p', {class:'note'});
  const base = () => {
    const v = address.value.trim();
    try { return v ? new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v).origin : location.origin; }
    catch { return location.origin; }
  };
  const full = () => `${base()}/#join=${S.invite}`;
  const paint = () => {
    link.textContent = full(); code.textContent = S.invite;
    note.textContent = address.value.trim() ? 'Ссылка работает, пока на вашем компьютере запущены Golub и туннель.'
      : local ? 'Сейчас это localhost: такая ссылка открывается только на этом компьютере. Чтобы друг зашёл из другого места, запустите CloudPub (см. инструкцию) и вставьте выданный адрес в поле ниже.'
      : lan ? 'Эта ссылка работает только внутри вашей сети Wi-Fi или Radmin VPN.' : 'Отправьте ссылку другу: он откроет её и зарегистрируется.';
  };
  address.addEventListener('input', () => { prefs.publicUrl = address.value.trim(); savePrefs(); paint(); });
  paint();
  openSheet([h('h2', null, 'Пригласить друга'),
    h('div', {class:'label'}, 'Ссылка-приглашение'), link,
    h('button', {type:'button', class:'primary', on:{click:() => copy(full()).then(ok => toast(ok ? 'Ссылка скопирована' : 'Выделите ссылку и скопируйте вручную'))}}, ic('copy'), 'Скопировать ссылку'),
    navigator.share ? h('button', {type:'button', class:'secondary', on:{click:() => navigator.share({title:'Golub', text:'Заходи ко мне в Golub', url:full()}).catch(() => {})}}, ic('send'), 'Поделиться') : null,
    note,
    field('Адрес для друзей, если он другой', address),
    h('div', {class:'label'}, 'Код приглашения'), code,
    row('refresh', 'Сменить код (старые ссылки перестанут работать)', async () => {
      const r = await run('newCode');
      if (r) { S.invite = r.invite; paint(); toast('Код сменён'); }
    })]);
}

/* ---------- настройки ---------- */
const isDark = () => (root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')) === 'dark';
function setTheme(t) {
  prefs.theme = t; savePrefs();
  if (t === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
  $('#btnTheme').innerHTML = svg(isDark() ? 'sun' : 'moon');
}
// новая тема расходится кругом от нажатой кнопки
function switchTheme(t, e) {
  prefs.theme = t;
  if (!document.startViewTransition || calm.matches) return setTheme(t);
  const x = e?.clientX || innerWidth / 2, y = e?.clientY || innerHeight / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => setTheme(t)).ready.then(() => root.animate(
    {clipPath:[`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`]},
    {duration:540, easing:'ease-in-out', pseudoElement:'::view-transition-new(root)'})).catch(() => {});
}
function themeTabs() {
  const opts = [['auto', 'Авто'], ['light', 'Белая'], ['dark', 'Чёрная']];
  const seg = h('div', {class:'tabs', style:'--n:3'});
  const paint = () => {
    const cur = prefs.theme || 'auto';
    seg.style.setProperty('--i', opts.findIndex(o => o[0] === cur));
    [...seg.children].forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === cur)));
  };
  seg.append(...opts.map(([v, l]) => h('button', {type:'button', on:{click:e => { switchTheme(v, e); paint(); }}}, l)));
  paint();
  return seg;
}
async function askNotify(on) {
  if (on) {
    if (!window.Notification || !window.isSecureContext) { toast('Уведомления работают по https-ссылке или на этом компьютере через localhost'); return false; }
    if (await Notification.requestPermission() !== 'granted') { toast('Браузер запретил уведомления'); return false; }
  }
  prefs.notify = on; savePrefs();
  return on;
}
function settingsSheet() {
  const u = user(S.me);
  let avatar = u.avatar;
  let banner = u.banner || '';
  let bannerGradient = u.bannerGradient !== false;
  const name = h('input', {id:'profileName', value:u.name, maxLength:30, autocomplete:'off', required:true});
  const handle = h('input', {id:'profileUser', value:u.username, maxLength:20, autocomplete:'off', spellcheck:false, autocapitalize:'off', required:true});
  const status = h('input', {id:'profileStatus', value:u.status, maxLength:40, placeholder:'например, на связи вечером', autocomplete:'off'});
  const bio = h('textarea', {id:'profileBio', value:u.bio, maxLength:120, placeholder:'пара слов о себе'});
  const bannerColor = h('input', {type:'color', value:banner || '#6978f5', 'aria-label':'Цвет баннера'});
  const bannerPreview = h('div', {class:'profile-banner profile-banner-preview'});
  const bannerColors = ['#6978f5', '#e65f76', '#28a47a', '#e59a36', '#925ed6', '#1d99b2'];
  const bannerSwatches = [];
  const paintBanner = () => {
    bannerPreview.className = 'profile-banner profile-banner-preview' + (banner ? ' custom' : '') + (bannerGradient ? ' gradient' : '');
    bannerPreview.style.setProperty('--profile-banner', banner || '#6978f5');
    bannerSwatches.forEach(([button, color]) => button.setAttribute('aria-pressed', String(banner.toLowerCase() === color)));
  };
  const chooseBanner = color => { banner = color; bannerColor.value = color; paintBanner(); };
  bannerColor.addEventListener('input', () => { banner = bannerColor.value; paintBanner(); });
  const bannerPalette = h('div', {class:'banner-palette', 'aria-label':'Готовые цвета'}, bannerColors.map(color => {
    const button = h('button', {type:'button', class:'banner-swatch', style:`--swatch:${color}`, 'aria-label':'Цвет ' + color, 'aria-pressed':String(banner.toLowerCase() === color), on:{click:() => chooseBanner(color)}});
    bannerSwatches.push([button, color]);
    return button;
  }));
  paintBanner();
  const av = h('span', null, userAv(u, 96));
  const save = async () => {
    try { await net.act('profile', {name:name.value, username:handle.value, status:status.value, bio:bio.value, avatar, banner, bannerGradient}); return true; }
    catch (e) { toast(e.message); return false; }
  };
  const setAvatar = async url => {
    const old = avatar; avatar = url;
    if (await save()) av.replaceChildren(userAv({...u, avatar:url}, 96)); else avatar = old;
  };
  const pick = h('input', {type:'file', accept:'image/*', hidden:true, on:{change:async () => {
    if (!pick.files[0]) return;
    try {
      const a = await shrink(pick.files[0], 320, true);
      const r = await net.upload(a.blob, 'avatar.jpg', 'image/jpeg');
      previews.set(r.url, a.preview);
      await setAvatar(r.url);
    } catch (e) { toast(e.message); }
  }}});
  openSheet([h('h2', null, 'Профиль'),
    h('button', {type:'button', class:'avatar-edit', 'aria-label':'Сменить фото', on:{click:() => pick.click()}}, av, h('span', {class:'cam'}, ic('camera'))),
    pick,
    u.avatar ? row('trash', 'Убрать фото', e => { e.currentTarget.remove(); setAvatar(''); }) : null,
    h('form', {on:{submit:async e => { e.preventDefault(); if (await save()) { closeSheet(); toast('Профиль сохранён'); } }}},
      field('Имя', name), field('Юзернейм', h('span', {class:'at'}, handle)), field('Статус', status), field('О себе', bio),
      h('button', {type:'submit', class:'primary'}, 'Сохранить')),
    h('div', {class:'label'}, 'Баннер профиля'), bannerPreview,
    field('Цвет', bannerColor), bannerPalette,
    toggle('sparkles', 'Градиент', bannerGradient, on => { bannerGradient = on; paintBanner(); return bannerGradient; }),
    row('refresh', 'Сбросить баннер', () => { banner = ''; bannerColor.value = '#6978f5'; paintBanner(); }),
    h('div', {class:'label'}, 'Тема'), themeTabs(),
    toggle('volume', 'Курлыканье при новых сообщениях', prefs.sound !== false, on => { prefs.sound = on; savePrefs(); if (on) coo(); return on; }),
    toggle('bell', 'Уведомления', prefs.notify && window.Notification?.permission === 'granted', askNotify),
    action('key', 'Сменить пароль', passwordSheet),
    S.invite ? action('userplus', 'Пригласить друга', inviteSheet) : null,
    danger('exit', 'Выйти', 'Нажмите ещё раз, чтобы выйти', async () => { await net.post('/api/logout').catch(() => {}); location.reload(); })]);
}
function passwordSheet() {
  const old = h('input', {id:'oldPass', type:'password', autocomplete:'current-password', required:true});
  const next = h('input', {id:'newPass', type:'password', autocomplete:'new-password', minLength:6, maxLength:100, required:true});
  openSheet([h('h2', null, 'Новый пароль'), h('form', {on:{submit:async e => {
    e.preventDefault();
    if (await run('password', {old:old.value, password:next.value})) { closeSheet(); toast('Пароль изменён. На других устройствах нужно войти заново.'); }
  }}}, field('Старый пароль', old), field('Новый пароль, от 6 символов', next), h('button', {type:'submit', class:'primary'}, 'Сменить'))]);
}

/* ---------- вход и регистрация ---------- */
const TR = {а:'a', б:'b', в:'v', г:'g', д:'d', е:'e', ё:'e', ж:'zh', з:'z', и:'i', й:'y', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r', с:'s', т:'t', у:'u', ф:'f', х:'h', ц:'ts', ч:'ch', ш:'sh', щ:'sch', ъ:'', ы:'y', ь:'', э:'e', ю:'yu', я:'ya'};
const suggestName = s => [...s.trim().toLowerCase()].map(c => TR[c] ?? c).join('').replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '').replace(/^[^a-z]+/, '').slice(0, 20);
function flyer([top, w, o, t, d]) {
  const el = h('span', {class:'flyer', style:`top:${top}%;--w:${w}px;--o:${o};--t:${t}s;--d:-${d}s`});
  el.innerHTML = `<svg viewBox="0 0 64 48" width="${w}" fill="currentColor"><path class="wing w2" d="M30 26C30 12 22 6 12 4c4 8 6 16 12 23z"/><path d="M14 29c8-4 14-4 24-2l8-9c3-2 7-1 8 2l7 2-7 3c-1 5-6 10-14 10-8 1-16 0-22-2L4 37l2-6z"/><path class="wing" d="M24 26C26 10 38 2 52 3c-7 7-9 16-14 24z"/></svg>`;
  return el;
}
let newcomer = false;
function showAuth() {
  $('#splash').classList.add('gone');
  const el = $('#auth');
  let invite = ((/[#&]join=([A-Za-z0-9+/=]+)/.exec(location.hash) || [])[1] || '').toUpperCase();
  const err = h('p', {class:'err', role:'alert'}), holder = h('div');
  const tabs = h('div', {class:'tabs'}, ['Вход', 'Регистрация'].map((l, i) => h('button', {type:'button', on:{click:() => select(i)}}, l)));
  const card = h('div', {class:'card'},
    h('div', {class:'hero'}, bird(66)),
    h('h1', {class:'word', 'aria-label':'Golub'}, [...'Golub'].map((ch, i) => h('span', {style:`animation-delay:${.25 + i * .08}s`, 'aria-hidden':'true'}, ch))),
    h('p', null, 'Почтовый голубь для своих.'),
    tabs, holder);
  const sky = h('div', {class:'sky', 'aria-hidden':'true'}, [[10, 62, .55, 17, 2], [24, 36, .3, 23, 9], [70, 48, .4, 20, 14], [86, 28, .22, 27, 5], [5, 30, .25, 29, 21]].map(flyer));
  el.replaceChildren(sky, card);
  el.hidden = false;
  const fail = e => { err.textContent = e.message; anim(card, [0, -10, 9, -6, 4, 0].map(x => ({transform:`translateX(${x}px)`})), 440, 'ease-out'); };
  function select(i) {
    tabs.style.setProperty('--i', i);
    [...tabs.children].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    err.textContent = '';
    const form = i ? registerForm() : loginForm();
    form.style.setProperty('--from', i ? '36px' : '-36px');
    holder.replaceChildren(form);
  }
  function enter() {
    history.replaceState(null, '', location.pathname);
    const a = anim(el, [{opacity:1, transform:'none'}, {opacity:0, transform:'scale(1.12)'}], 460, 'ease-in', {fill:'forwards'});
    $('#splash').classList.remove('gone');
    setTimeout(() => { el.hidden = true; el.replaceChildren(); a?.cancel(); }, a ? 450 : 0);
    net.connect();
  }
  function loginForm() {
    const name = h('input', {id:'loginName', name:'username', autocomplete:'username', maxLength:40, required:true, spellcheck:false, autocapitalize:'off'});
    const pass = h('input', {id:'loginPass', name:'password', type:'password', autocomplete:'current-password', maxLength:100, required:true});
    const btn = h('button', {type:'submit', class:'primary'}, 'Войти');
    return h('form', {class:'form-in', on:{submit:async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try { await net.post('/api/login', {username:name.value.trim(), password:pass.value}); enter(); }
      catch (x) { fail(x); btn.disabled = false; }
    }}}, field('Юзернейм', h('span', {class:'at'}, name)), field('Пароль', pass), err, btn);
  }
  function registerForm() {
    const code = h('input', {id:'regCode', value:invite, maxLength:128, autocomplete:'off', spellcheck:false, autocapitalize:'characters', required:true, placeholder:'код из приглашения'});
    const codeBox = h('div', null, field('Приглашение', code));
    const name = h('input', {id:'regName', maxLength:30, autocomplete:'name', required:true, placeholder:'как вас зовут'});
    const uname = h('input', {id:'regUser', maxLength:20, autocomplete:'username', required:true, spellcheck:false, autocapitalize:'off', placeholder:'например, anna_k'});
    const about = 'Латиница, цифры и _. По юзернейму вас найдут друзья.';
    const hint = h('span', {class:'hint'}, about);
    const pass = h('input', {id:'regPass', type:'password', autocomplete:'new-password', minLength:6, maxLength:100, required:true});
    const meter = h('div', {class:'meter', 'aria-hidden':'true'}, h('i'), h('i'), h('i'), h('i'));
    const btn = h('button', {type:'submit', class:'primary'}, 'Создать аккаунт');
    let touched = false, timer;
    const say = (text, kind) => { hint.textContent = text; hint.className = 'hint' + (kind ? ' ' + kind : ''); };
    const check = () => {
      clearTimeout(timer);
      const v = uname.value;
      if (!v) return say(about);
      if (!/^[a-z][a-z0-9_]{2,19}$/.test(v)) return say('3–20 символов: латиница, цифры, _; начинается с буквы', 'bad');
      say('Проверяю…');
      timer = setTimeout(async () => {
        try {
          const r = await net.api(`/api/username?u=${v}&code=${encodeURIComponent(code.value.trim())}`);
          if (uname.value !== v) return;
          r.free ? say(`✓ @${v} свободен`, 'ok') : say(r.why, 'bad');
          anim(hint, [{transform:'scale(.92)'}, {transform:'none'}], 260, SPRING);
        } catch (x) { say(x.message, 'bad'); }
      }, 350);
    };
    const verify = async () => {
      const v = code.value.trim().toUpperCase();
      if (!v) return;
      try {
        if (!(await net.api('/api/invite?code=' + encodeURIComponent(v))).ok) return fail(new Error('Приглашение не подходит. Попросите новую ссылку.'));
        invite = v; code.value = v; err.textContent = '';
        codeBox.replaceChildren(h('div', {class:'invited'}, ic('check'), 'Приглашение принято'));
        check();
      } catch (x) { fail(x); }
    };
    code.addEventListener('change', verify);
    if (invite) verify();
    name.addEventListener('input', () => { if (!touched) { uname.value = suggestName(name.value); check(); } });
    uname.addEventListener('input', () => {
      touched = !!uname.value;
      const v = uname.value.toLowerCase().replace(/^@/, '').replace(/\s/g, '_');
      if (v !== uname.value) uname.value = v;
      check();
    });
    pass.addEventListener('input', () => {
      const v = pass.value;
      const score = [v.length >= 6, v.length >= 10, /\d/.test(v) && /\D/.test(v), /[^\p{L}\p{N}]/u.test(v)].filter(Boolean).length;
      [...meter.children].forEach((b, i) => b.classList.toggle('on', !!v && i < Math.max(1, score)));
    });
    return h('form', {class:'form-in', on:{submit:async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try {
        await net.post('/api/register', {code:code.value.trim(), name:name.value.trim(), username:uname.value.trim(), password:pass.value});
        newcomer = true; enter();
      } catch (x) { fail(x); btn.disabled = false; }
    }}}, codeBox, field('Имя', name), field('Юзернейм', h('span', {class:'at'}, uname)), hint, field('Пароль, от 6 символов', pass), meter, err, btn);
  }
  select(invite ? 1 : 0);
}

/* ---------- запуск ---------- */
function confetti() {
  if (calm.matches) return;
  for (let i = 0; i < 28; i++) {
    const p = h('span', {class:'particle'}, ['🕊️', '✨', '✉️', '🎉'][i % 4]);
    document.body.append(p);
    const x = Math.random() * innerWidth, dx = (Math.random() - .5) * 180;
    p.animate([{transform:`translate(${x}px,-40px) rotate(0deg)`, opacity:1}, {transform:`translate(${x + dx}px,${innerHeight * (.55 + Math.random() * .45)}px) rotate(${Math.random() * 500 - 250}deg)`, opacity:0}],
      {duration:1500 + Math.random() * 1200, delay:Math.random() * 450, easing:'ease-in', fill:'both'});
    setTimeout(() => p.remove(), 3300);
  }
}
function ready() {
  setTimeout(() => $('#splash').classList.add('gone'), 260);
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (wide.matches) openChat(S.chats.has(prefs.chat) ? prefs.chat : 'general');
  render();
  if (!newcomer) return;
  newcomer = false;
  toast(`Добро пожаловать, @${user(S.me).username}!`);
  confetti();
  if (S.invite) setTimeout(() => inviteSheet(), 1200);
}
$('#overlay').addEventListener('contextmenu', e => { if (e.target.id === 'overlay') { e.preventDefault(); closeSheet(); } });
setTheme(prefs.theme || 'auto');
net.start();
setInterval(() => { if (S.me) schedule(); }, 30000);
