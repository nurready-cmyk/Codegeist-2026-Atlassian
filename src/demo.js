import { get, set, pushIndex, logEvent, assignKey, todayKey } from './store.js';
import { createCampaignRecord, addLocationsBatch, routeCause, revokeToken, BATCH_SIZE } from './campaign.js';
import { createIssue, linkIssues, attachPhoto } from './jira.js';
import { pickLang, t } from './i18n.js';
import { DEMO_PHOTO_BASE64 } from './demoPhoto.js';

/**
 * Demo data creates real Jira work (epic, tasks, HQ blockers, one open re-audit, sample photos).
 * Split into start → add batches → finish so that no single call runs long.
 * Mix: 2 verified, 1 silent, 1 re-audit passed, 1 failed, 1 open, 2 submitted with the same HQ cause,
 * 1 submitted as done with a reused photo, 1 missing materials, 1 location-side cause, 1 rejected.
 */
const TEXT = {
  en: {
    release: 'DEMO: Release - register update with winter menu prices',
    name: 'DEMO: New winter menu', currency: 'USD', low: 15, high: 30,
    reqs: ['New menu is displayed at the counter', 'Prices are updated in the register', 'Baristas are trained on the new drinks'],
    cities: ['Almaty', 'Astana', 'Shymkent', 'Karaganda', 'Aktobe'],
    streets: ['Abay 12', 'Dostyk 5', 'Seifullin 34', 'Tole Bi 89', 'Zhibek Zholy 51', 'Rozybakiev 103', 'Mangilik El 20', 'Kabanbay 17', 'Turan 8', 'Pushkin 9', 'Gagarin 26', 'Nazarbayev 3'],
    pos: 'The register update never arrived', materials: 'No syrups or cups', overload: 'Not enough people on shift', blurry: 'The photo is unreadable, please send again',
  },
  ru: {
    release: 'ДЕМО: Релиз — обновление кассы с ценами зимнего меню',
    name: 'ДЕМО: Новое зимнее меню', currency: 'KZT', low: 3000, high: 6000,
    reqs: ['Новое меню вывешено на витрине', 'Цены в кассе обновлены', 'Бариста обучены новым напиткам'],
    cities: ['Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе'],
    streets: ['Абай 12', 'Достык 5', 'Сейфуллина 34', 'Толе би 89', 'Жибек Жолы 51', 'Розыбакиева 103', 'Мангилик Ел 20', 'Кабанбай 17', 'Туран 8', 'Пушкина 9', 'Гагарина 26', 'Назарбаева 3'],
    pos: 'Обновление кассы так и не пришло', materials: 'Нет сиропов и стаканов', overload: 'Не хватает людей в смене', blurry: 'Фото нечитаемое — отправьте повторно',
  },
  es: {
    release: 'DEMO: Lanzamiento - actualización de caja con precios del menú de invierno',
    name: 'DEMO: Nuevo menú de invierno', currency: 'EUR', low: 15, high: 30,
    reqs: ['El nuevo menú está expuesto en el mostrador', 'Los precios están actualizados en la caja', 'Los baristas conocen las nuevas bebidas'],
    cities: ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Bilbao'],
    streets: ['Gran Vía 12', 'Alcalá 5', 'Serrano 34', 'Princesa 89', 'Atocha 51', 'Fuencarral 103', 'Diagonal 20', 'Aribau 17', 'Colón 8', 'Sierpes 9', 'Ercilla 26', 'Mayor 3'],
    pos: 'La actualización de la caja nunca llegó', materials: 'No hay siropes ni vasos', overload: 'Falta personal en el turno', blurry: 'La foto no se ve bien, envíela de nuevo',
  },
};
const CITY_OF = [0, 0, 0, 0, 0, 0, 1, 1, 1, 2, 3, 4];

export async function startDemo(projectKey, lang) {
  if (!projectKey) throw new Error('Enter the Jira project key, for example WF.');
  const L = pickLang(lang);
  const x = TEXT[L];
  const locationIds = [];
  for (let i = 0; i < x.streets.length; i++) {
    const id = `demo_${L}_${i}`;
    // Fictional contacts: 555-01xx numbers are reserved for examples, example.com never delivers mail.
    const contact = `+1 202 555 01${String(i + 1).padStart(2, '0')}, store${i + 1}@example.com`;
    await set(`location:${id}`, { id, name: x.streets[i], region: x.cities[CITY_OF[i]], contact, demo: true });
    await pushIndex('locations:index', id);
    locationIds.push(id);
  }
  const sourceIssueKey = await createIssue(projectKey, x.release, x.release, ['wavefront-demo']);
  const campaign = await createCampaignRecord({
    sourceIssueKey,
    name: x.name, deadline: todayKey(new Date(Date.now() - 5 * 864e5)), upliftLow: x.low, upliftHigh: x.high,
    currency: x.currency, lang: L, requirements: x.reqs.map((label) => ({ label })), projectKey, demo: true,
  });
  return { campaignId: campaign.id, locationIds };
}

export async function finishDemo(campaignId) {
  const campaign = await get(`campaign:${campaignId}`);
  if (!campaign?.demo) throw new Error('Not a demo campaign.');
  if (campaign.demoSeeded) return { ok: true, campaignId };
  const x = TEXT[campaign.lang];
  const now = Date.now();
  const ago = (days) => new Date(now - days * 864e5).toISOString();
  const key = (i) => assignKey(campaignId, `demo_${campaign.lang}_${i}`);
  const photo = Buffer.from(DEMO_PHOTO_BASE64, 'base64');

  const apply = async (i, patch, proof) => {
    const aKey = key(i);
    const a = { ...(await get(aKey)), ...patch };
    await set(aKey, a);
    let record = null;
    if (proof) {
      // A missing sample photo must not stop the demo.
      const attachmentId = await attachPhoto(a.issueKey, photo, `demo-proof-${i}.jpg`).catch((e) => { console.error(e); return null; });
      record = {
        submissionId: `seed-${campaignId}-${i}`, attachmentIds: attachmentId ? [attachmentId] : [],
        results: campaign.requirements.map((r, n) => ({ label: r.label, done: !proof.causeCode || n !== 1 })),
        causeCode: proof.causeCode || '', comment: proof.comment || '', submittedAt: ago(1),
      };
      await set(`proof:${aKey}`, record);
    }
    await logEvent(aKey, patch.status, { seed: true });
    return { a, aKey, record };
  };
  const reauditRecord = async (aKey, when, record) => {
    const day = todayKey(new Date(when));
    await set(`reaudit:${aKey}:${day}`, record);
    const due = await get(`reaudit:due:${day}`, []);
    due.push(aKey);
    await set(`reaudit:due:${day}`, due);
    return day;
  };
  // Different days, so the demo wave has rings.
  const verified = (status, days) => ({ status, submittedAt: ago(days + 1), verifiedAt: ago(days), verifiedBy: 'demo' });

  await set(`reference:${campaignId}`, DEMO_PHOTO_BASE64);
  for (const [i, days] of [[0, 4], [1, 3]]) await apply(i, verified('verified', days)); // location 2 stays silent
  for (const [i, outcome, days] of [[3, 'passed', 2], [4, 'failed', 1]]) {
    const { aKey } = await apply(i, verified(`reaudit_${outcome}`, days + 2));
    await reauditRecord(aKey, now - days * 864e5, { scheduledFor: ago(days), status: 'closed', outcome, checkedAt: ago(days), resultIssueKey: null });
  }
  {
    const { a, aKey } = await apply(5, verified('reaudit_pending', 3));
    const issueKey = await createIssue(campaign.projectKey, `[${t(campaign.lang, 'j_reaudit')}] ${x.streets[5]} — "${campaign.name}"`, t(campaign.lang, 'j_reaudit_body'), ['wavefront-reaudit', `campaign-${campaignId}`]);
    await linkIssues(issueKey, a.issueKey, 'Relates');
    const day = await reauditRecord(aKey, now, { scheduledFor: ago(0), status: 'created', outcome: null, resultIssueKey: issueKey });
    await set(`reauditOpen:${aKey}`, day);
  }
  const submissions = [
    [6, 'pos_not_updated', x.pos], [7, 'pos_not_updated', ''], [8, '', ''], // 8: all done, nothing but the photo to judge
    [9, 'no_materials', x.materials], [10, 'store_overload', x.overload],
  ];
  for (const [i, causeCode, comment] of submissions) {
    const { a, record } = await apply(i, { status: 'submitted', causeCode: causeCode || null, submittedAt: ago(1) }, { causeCode, comment });
    if (causeCode) await routeCause(campaign, a, record);
  }
  // One sample warning so the reviewer sees what a reused photo looks like.
  await set(`proof:${key(8)}`, { ...(await get(`proof:${key(8)}`)), duplicateOf: { aKey: key(7), at: ago(1), exact: true } });
  await apply(11, { status: 'rejected', submittedAt: ago(2), rejectNote: x.blurry });

  await set(`campaign:${campaignId}`, { ...campaign, demoSeeded: true });
  return { ok: true, campaignId };
}

export async function seedDemoFlow(projectKey, lang = 'en') {
  const { campaignId, locationIds } = await startDemo(projectKey, lang);
  const campaign = await get(`campaign:${campaignId}`);
  for (let i = 0; i < locationIds.length; i += BATCH_SIZE) {
    const locations = [];
    for (const id of locationIds.slice(i, i + BATCH_SIZE)) locations.push(await get(`location:${id}`));
    const r = await addLocationsBatch(campaign, locations);
    if (r.failed) throw new Error(r.error);
  }
  return finishDemo(campaignId);
}

/**
 * Removes demo entries from the app's indexes and switches off the demo location links,
 * so an old demo link cannot add photos to Jira. Jira issues stay and are deleted manually.
 */
export async function resetDemoFlow() {
  const keep = [];
  for (const id of await get('campaigns:index', [])) {
    if (!(await get(`campaign:${id}`))?.demo) { keep.push(id); continue; }
    for (const locId of await get(`assign:byCampaign:${id}`, [])) await revokeToken(assignKey(id, locId));
  }
  await set('campaigns:index', keep);
  await set('locations:index', (await get('locations:index', [])).filter((id) => !id.startsWith('demo_')));
  return { ok: true };
}
