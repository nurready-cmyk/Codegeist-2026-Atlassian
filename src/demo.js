import { get, set, del, pushIndex, logEvent, assignKey, todayKey } from './store.js';
import { createCampaignFlow, routeCause } from './campaign.js';
import { createIssue, linkIssues } from './jira.js';

/**
 * Демо-данные для судей и видео: кампания «идёт 12 дней», 12 точек со смешанными статусами.
 * Все сущности реально создаются в системе (эпик, задачи, вложения-метаданные, ре-аудиты) —
 * это НЕ нарисованный экран. В демо подписываем «демонстрационные данные».
 *
 * Распределение: 3 verified, 1 ре-аудит пройден, 1 провален, 1 открыт,
 * 3 submitted с причиной «ЦО: POS» (системный сбой), 1 «нет материалов», 1 «точка», 1 rejected.
 */

const DEMO_LOCS = [
  ['Абай 12', 'Алматы'], ['Достык 5', 'Алматы'], ['Сейфуллина 34', 'Алматы'],
  ['Толе би 89', 'Алматы'], ['Жибек Жолы 51', 'Алматы'], ['Розыбакиева 103', 'Алматы'],
  ['Мангилик Ел 20', 'Астана'], ['Кабанбай 17', 'Астана'], ['Туран 8', 'Астана'],
  ['Пушкина 9', 'Шымкент'], ['Гагарина 26', 'Караганда'], ['Назарбаева 3', 'Актобе'],
];

export async function seedDemoFlow(projectKey) {
  if (!projectKey) throw new Error('Укажите ключ проекта Jira (напр. WF)');
  await set('settings:projectKey', projectKey);
  const now = Date.now();

  const locations = [];
  for (const [name, region] of DEMO_LOCS) {
    const id = `demo_${name.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_')}`;
    if (!(await get(`location:${id}`))) {
      await set(`location:${id}`, { id, name, region, contact: '', demo: true });
      await pushIndex('locations:index', id);
    }
    locations.push(await get(`location:${id}`));
  }

  const campaign = await createCampaignFlow({
    name: 'ДЕМО: Новое зимнее меню',
    deadline: todayKey(new Date(now - 5 * 864e5)),
    upliftLow: 3000, upliftHigh: 6000,
    requirements: [
      { label: 'Новое меню вывешено на витрине' },
      { label: 'Цены в кассе обновлены' },
      { label: 'Бариста обучены новым напиткам' },
    ],
    projectKey, locations,
  });
  const cid = campaign.id;

  const patch = async (i, fn) => {
    const aKey = assignKey(cid, locations[i].id);
    const a = await get(aKey);
    await fn(a, aKey);
    await set(aKey, a);
    return { a, aKey };
  };
  const demoProof = (cid2, i, causeCode) => ({
    submissionId: `seed-${cid2}-${i}`, attachmentIds: [], results: campaign.requirements.map((r) => ({ label: r.label, done: true })),
    causeCode, comment: '', submittedAt: new Date(now - 864e5).toISOString(),
  });
  const duePush = async (day, aKey) => {
    const due = await get(`reaudit:due:${day}`, []);
    due.push(aKey);
    await set(`reaudit:due:${day}`, due);
  };

  // 0–2: verified (чистые)
  for (const i of [0, 1, 2]) {
    await patch(i, async (a, aKey) => {
      a.status = 'verified';
      a.submittedAt = new Date(now - 4 * 864e5).toISOString();
      a.verifiedAt = new Date(now - 3 * 864e5).toISOString();
      a.verifiedBy = 'demo';
      await set(`proof:${aKey}`, { ...demoProof(cid, i, 'other'), submittedAt: a.submittedAt });
      await logEvent(aKey, 'verified', { by: 'demo', seed: true });
    });
  }

  // 3: ре-аудит пройден
  {
    const { aKey } = await patch(3, async (a, k) => {
      a.status = 'reaudit_passed'; a.verifiedAt = new Date(now - 4 * 864e5).toISOString(); a.verifiedBy = 'demo';
      await set(`proof:${k}`, demoProof(cid, 3, 'other'));
    });
    const day = todayKey(new Date(now - 2 * 864e5));
    await set(`reaudit:${aKey}:${day}`, { scheduledFor: new Date(now - 2 * 864e5).toISOString(), status: 'closed', outcome: 'passed', checkedAt: new Date(now - 2 * 864e5).toISOString(), resultIssueKey: null });
    await duePush(day, aKey);
  }

  // 4: ре-аудит провален
  {
    const { aKey } = await patch(4, async (a, k) => {
      a.status = 'reaudit_failed'; a.verifiedAt = new Date(now - 4 * 864e5).toISOString(); a.verifiedBy = 'demo';
      await set(`proof:${k}`, demoProof(cid, 4, 'other'));
    });
    const day = todayKey(new Date(now - 864e5));
    await set(`reaudit:${aKey}:${day}`, { scheduledFor: new Date(now - 864e5).toISOString(), status: 'closed', outcome: 'failed', checkedAt: new Date(now - 864e5).toISOString(), resultIssueKey: null });
    await duePush(day, aKey);
  }

  // 5: открытый ре-аудит (реальная задача в Jira)
  {
    const { a, aKey } = await patch(5, async (a2, k) => {
      a2.status = 'reaudit_pending'; a2.verifiedAt = new Date(now - 4 * 864e5).toISOString(); a2.verifiedBy = 'demo';
      await set(`proof:${k}`, demoProof(cid, 5, 'other'));
    });
    const issueKey = await createIssue(projectKey, `[Ре-аудит] ${locations[5].name} — кампания «${campaign.name}»`, 'Повторная проверка (демо-данные).', ['wavefront-reaudit', `campaign-${cid}`]);
    await linkIssues(issueKey, a.issueKey, 'Relates');
    const day = todayKey(new Date(now));
    await set(`reaudit:${aKey}:${day}`, { scheduledFor: new Date(now).toISOString(), status: 'created', outcome: null, resultIssueKey: issueKey });
    await set(`reauditOpen:${aKey}`, day);
    await duePush(day, aKey);
  }

  // 6–8: submitted, причина «ЦО: POS» → системный сбой (ОДНА группированная задача)
  for (const i of [6, 7, 8]) {
    const { a, aKey } = await patch(i, async (a2) => {
      a2.status = 'submitted'; a2.causeCode = 'pos_not_updated'; a2.submittedAt = new Date(now - 864e5).toISOString();
    });
    const proof = { ...demoProof(cid, i, 'pos_not_updated'), comment: i === 6 ? 'Обновление кассы так и не пришло' : '' };
    await set(`proof:${aKey}`, proof);
    await routeCause(campaign, a, proof);
  }

  // 9: submitted, «ЦО: нет материалов»
  {
    const { a, aKey } = await patch(9, async (a2) => {
      a2.status = 'submitted'; a2.causeCode = 'no_materials'; a2.submittedAt = new Date(now - 864e5).toISOString();
    });
    const proof = { ...demoProof(cid, 9, 'no_materials'), comment: 'Нет сиропов и стаканов' };
    await set(`proof:${aKey}`, proof);
    await routeCause(campaign, a, proof);
  }

  // 10: submitted, причина на точке
  {
    const { a, aKey } = await patch(10, async (a2) => {
      a2.status = 'submitted'; a2.causeCode = 'store_overload'; a2.submittedAt = new Date(now - 864e5).toISOString();
    });
    const proof = { ...demoProof(cid, 10, 'store_overload'), comment: 'Не хватает людей в смене' };
    await set(`proof:${aKey}`, proof);
    await routeCause(campaign, a, proof);
  }

  // 11: rejected
  await patch(11, async (a) => {
    a.status = 'rejected'; a.submittedAt = new Date(now - 2 * 864e5).toISOString();
    a.rejectNote = 'Фото нечитаемое — отправьте повторно';
  });

  return { ok: true, campaignId: cid, note: 'Демонстрационные данные созданы' };
}

/** Убирает демо из индексов (задачи Jira остаются с меткой wavefront — удаляются вручную). */
export async function resetDemoFlow() {
  const campaigns = await get('campaigns:index', []);
  for (const id of campaigns.filter((c) => c.startsWith('c'))) {
    const camp = await get(`campaign:${id}`);
    if (camp?.name?.startsWith('ДЕМО:')) {
      await set('campaigns:index', campaigns.filter((x) => x !== id));
    }
  }
  const locs = await get('locations:index', []);
  await set('locations:index', locs.filter((l) => !l.startsWith('demo_')));
  return { ok: true };
}
