import './helpers.mjs';
import { test } from 'node:test';
import assert from 'node:assert';
import { computeExposure, isHQCause, CAUSE_CODES, parseContact } from '../src/campaign.js';
import { daysBetween } from '../src/store.js';

test('экспозиция: подтверждённая точка = 0', () => {
  const c = { deadline: '2026-12-01', upliftLow: 100, upliftHigh: 200 };
  assert.deepEqual(computeExposure(c, { status: 'verified' }), { days: 0, low: 0, high: 0 });
});
test('экспозиция: дни просрочки × эффект, диапазон от–до', () => {
  const c = { deadline: '2026-12-01', upliftLow: 100, upliftHigh: 200 };
  assert.deepEqual(computeExposure(c, { status: 'assigned' }, new Date('2026-12-04T12:00:00Z')), { days: 3, low: 300, high: 600 });
});
test('экспозиция: без просрочки отрицательных дней нет', () => {
  const c = { deadline: '2026-12-10', upliftLow: 100, upliftHigh: 200 };
  assert.deepEqual(computeExposure(c, { status: 'assigned' }, new Date('2026-12-04T12:00:00Z')), { days: 0, low: 0, high: 0 });
});
test('причины: маршрутизация ЦО vs точка', () => {
  assert.equal(isHQCause('pos_not_updated'), true);
  assert.equal(isHQCause('no_materials'), true);
  assert.equal(isHQCause('store_overload'), false);
  assert.equal(isHQCause('unknown_code'), false);
});
test('every cause and UI string exists in every language', async () => {
  const { DICT, LANGS } = await import('../src/i18n.js');
  const { UI } = await import('../static/strings.js');
  assert.deepEqual(Object.keys(UI).sort(), [...LANGS].sort());
  for (const lang of LANGS) {
    for (const code of Object.keys(CAUSE_CODES)) assert.ok(DICT[lang][`cause_${code}`], `${lang} ${code}`);
    assert.deepEqual(Object.keys(DICT[lang]).sort(), Object.keys(DICT.en).sort(), `${lang} dictionary`);
    assert.deepEqual(Object.keys(UI[lang]).sort(), Object.keys(UI.en).sort(), `${lang} UI strings`);
    // {slots} must survive translation, or the greeting shows raw braces.
    for (const [key, text] of Object.entries(UI.en)) {
      assert.deepEqual(UI[lang][key].match(/\{\w+\}/g), text.match(/\{\w+\}/g), `${lang} ${key} slots`);
    }
  }
  const fs = await import('node:fs');
  const source = ['ui.js', 'panel.js', 'wave.js', 'app/index.html', 'panel/index.html']
    .filter((f) => fs.existsSync(new URL(`../static/${f}`, import.meta.url)))
    .map((f) => fs.readFileSync(new URL(`../static/${f}`, import.meta.url), 'utf8')).join('\n');
  for (const [, key] of source.matchAll(/(?:data-i="|u\(')(u_[a-z_]+)/g)) assert.ok(UI.en[key], `missing string ${key}`);
});
test('daysBetween: граничные случаи', () => {
  assert.equal(daysBetween('2026-12-01T00:00:00Z', new Date('2026-12-02T00:00:00Z')), 1);
  assert.equal(daysBetween('2026-12-02T00:00:00Z', new Date('2026-12-01T00:00:00Z')), 0);
});

test('isValidImage: принимает JPEG и PNG, отклоняет прочее', async () => {
  const { isValidImage } = await import('../src/validate.js');
  assert.equal(isValidImage(Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 1, 2])), true);  // JPEG
  assert.equal(isValidImage(Buffer.from([0x89, 0x50, 0x4E, 0x47, 1, 2])), true);  // PNG
  assert.equal(isValidImage(Buffer.from([0x3C, 0x68, 0x74, 0x6D])), false);       // "<htm"
  assert.equal(isValidImage(Buffer.from([0x4D, 0x5A])), false);                   // MZ exe
  assert.equal(isValidImage(Buffer.from([])), false);
});

test('importLocationsFlow: коллизии имён и повторный импорт', async () => {
  const { importLocationsFlow } = await import('../src/campaign.js');
  const r1 = await importLocationsFlow('Тестовая Точка А;Алматы;m1');
  assert.equal(r1.created, 1);
  const r2 = await importLocationsFlow('Тестовая Точка А;Алматы;m1'); // повтор — пропуск
  assert.equal(r2.created, 0);
  assert.equal(r2.skipped, 1);
  // одноимённая, но ДРУГАЯ точка (другой регион/контакт не отличает её по имени — имитируем новой строкой после удаления ключа)
  // здесь: имя то же → считается той же точкой; проверяем суффикс через ручную подмену
  const { set } = await import('../src/store.js');
  await set('location:loc_тестовая_точка_а', { id: 'loc_тестовая_точка_а', name: 'Другое Имя', region: '', contact: '' });
  const r3 = await importLocationsFlow('Тестовая Точка А;Астана;m2');
  assert.equal(r3.created, 1);
  assert.notEqual(r3.items[0].id, 'loc_тестовая_точка_а'); // получила уникальный суффикс
});

test('seedDemoFlow: кампания, статусы, группировка сбоев ЦО, открытый ре-аудит', async () => {
  const { seedDemoFlow } = await import('../src/demo.js');
  const { get } = await import('../src/store.js');
  const r = await seedDemoFlow('WF');
  assert.ok(r.campaignId);
  const cid = r.campaignId;

  // группированная задача ЦО — ОДНА на причину, а не три
  assert.ok(await get(`hqtask:${cid}:pos_not_updated`));
  assert.ok(await get(`hqtask:${cid}:no_materials`));
  assert.equal(await get(`hqtask:${cid}:store_overload`), null); // причина точки — без HQ-задачи

  // открытый ре-аудит существует
  const locIds = await get(`assign:byCampaign:${cid}`);
  let openRa = 0, raFailed = 0, submitted = 0, rejected = 0;
  for (const locId of locIds) {
    const a = await get(`assign:${cid}:${locId}`);
    if (await get(`reauditOpen:assign:${cid}:${locId}`)) openRa++;
    if (a.status === 'reaudit_failed') raFailed++;
    if (a.status === 'submitted') submitted++;
    if (a.status === 'rejected') rejected++;
  }
  assert.equal(openRa, 1);
  assert.equal(raFailed, 1);
  assert.equal(submitted, 5);
  assert.equal(rejected, 1);
});
test('phone form speaks Spanish and links to the other two languages', async () => {
  const { renderProofPage } = await import('../src/proofPage.js');
  const html = renderProofPage({ lang: 'es', token: 'abc', campaign: { name: 'X', deadline: '2026-12-20', requirements: [{ label: 'A' }] }, location: { name: 'Gran Vía 12' } });
  assert.match(html, /<html lang="es">/);
  assert.match(html, /Enviar prueba/);
  assert.match(html, /lang=en">EN</);
  assert.match(html, /lang=ru">RU</);
  assert.doesNotMatch(html, /lang=es">ES</);
});
test('a contact gives a phone, an email, or both; junk gives nothing', () => {
  assert.deepEqual(parseContact('+1 (202) 555-0101'), { phone: '12025550101', email: '' });
  assert.deepEqual(parseContact('store12@example.com'), { phone: '', email: 'store12@example.com' });
  assert.deepEqual(parseContact('+7 701 000 00 03, abay@example.com'), { phone: '77010000003', email: 'abay@example.com' });
  assert.deepEqual(parseContact('call Anna'), { phone: '', email: '' });
  assert.deepEqual(parseContact('12345'), { phone: '', email: '' });
  assert.deepEqual(parseContact(''), { phone: '', email: '' });
});
test('K2-1, K2-2: phone form fields have names for screen readers and the photo button shows focus', async () => {
  const { renderProofPage } = await import('../src/proofPage.js');
  const html = renderProofPage({ lang: 'en', token: 'abc', campaign: { name: 'X', deadline: '2026-12-20', requirements: [{ label: 'A' }] }, location: { name: 'L' } });
  assert.match(html, /<select name="cause" aria-label="[^"]+"/);
  assert.match(html, /<textarea name="comment" aria-label="[^"]+"/);
  assert.match(html, /\.shoot:focus-within\s*\{[^}]*outline/);
});
test('K2-4: no WhatsApp button when the location has no phone', async () => {
  const { renderContactPage } = await import('../src/contactPage.js');
  assert.doesNotMatch(renderContactPage({ location: 'L', email: 'a@example.com', message: 'hi' }), /wa\.me/);
  assert.match(renderContactPage({ location: 'L', phone: '12025550101', message: 'hi' }), /wa\.me\/12025550101/);
});
test('UX: location-facing pages use drawn icons, not emoji', async () => {
  const { renderContactPage } = await import('../src/contactPage.js');
  const { renderProofPage } = await import('../src/proofPage.js');
  const pages = [
    renderContactPage({ location: 'L', phone: '12025550101', email: 'a@example.com', message: 'hi' }),
    renderContactPage({ location: 'L', message: 'hi' }),
    renderProofPage({ lang: 'en', token: 'abc', campaign: { name: 'X', deadline: '2026-12-20', requirements: [{ label: 'A' }] }, location: { name: 'L' } }),
  ];
  for (const html of pages) {
    assert.doesNotMatch(html.slice(0, html.indexOf('<script>') < 0 ? undefined : html.indexOf('<script>')), /\p{Extended_Pictographic}/u);
    assert.match(html, /<svg[^>]*aria-hidden="true"/);
  }
});
test('UX: the due date on the phone form is written the local way', async () => {
  const { renderProofPage } = await import('../src/proofPage.js');
  const page = (lang) => renderProofPage({ lang, token: 'abc', campaign: { name: 'X', deadline: '2026-12-20', requirements: [] }, location: { name: 'L' } });
  assert.match(page('en'), /December 20, 2026/);
  assert.match(page('ru'), /20 декабря 2026/);
  assert.match(page('es'), /20 de diciembre de 2026/);
  assert.match(renderProofPage({ lang: 'en', token: 'abc', campaign: { name: 'X', deadline: 'soon', requirements: [] }, location: { name: 'L' } }), /soon/);
});
test('MCP: only the two read tools are open to other AI clients, never the write action', async () => {
  const { readFileSync } = await import('node:fs');
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const block = manifest.match(/^  rovo:mcp:\n([\s\S]*?)(?=^  \S)/m);
  assert.ok(block, 'manifest has a rovo:mcp module');
  const name = block[1].match(/name:\s*(.+)/)[1].trim();
  assert.ok(name.length <= 30, 'MCP name is at most 30 characters');
  const tools = [...block[1].matchAll(/^\s+-\s+(wf-[\w-]+)\s*$/gm)].map((m) => m[1]);
  assert.deepEqual(tools.sort(), ['wf-campaign-detail', 'wf-list-campaigns']);
  assert.ok(!block[1].includes('wf-post-status'), 'the write action stays agent-only, behind confirmation');
});
