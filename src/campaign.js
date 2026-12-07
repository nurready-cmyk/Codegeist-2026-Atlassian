import { get, set, pushIndex, logEvent, assignKey, daysBetween } from './store.js';
import { createEpic, createIssue, linkIssues, addComment } from './jira.js';

/**
 * Коды причин срыва. Источник — реальная практика сети (POS, материалы, обучение).
 * hq: true  → причина на стороне головного офиса → группируем в ОДНУ задачу ЦО на причину × кампанию.
 * hq: false → причина на точке → напоминание управляющему комментарием в задаче точки.
 */
export const CAUSE_CODES = {
  pos_not_updated: { hq: true, label: 'ЦО: не пришло обновление POS/кассы' },
  no_materials: { hq: true, label: 'ЦО: не доставлены материалы/товар' },
  staff_not_trained: { hq: true, label: 'ЦО: персонал не обучен' },
  price_not_loaded: { hq: true, label: 'ЦО: не загружены цены' },
  store_overload: { hq: false, label: 'Точка: не успеваем (загрузка персонала)' },
  store_forgot: { hq: false, label: 'Точка: не выполнили без причины' },
  other: { hq: false, label: 'Другое (комментарий)' },
};

export const isHQCause = (code) => Boolean(CAUSE_CODES[code]?.hq);

/** Из каких статусов точка может (повторно) отправить доказательство. */
export const canSubmitProof = (status) => ['assigned', 'rejected', 'reaudit_failed'].includes(status);

/**
 * Расчётная маржинальная экспозиция = дни просрочки × ожидаемый эффект/день (вводит пользователь).
 * Всегда диапазон от–до. Это НЕ подтверждённый убыток — в UI обязателен дисклеймер
 * "Estimated exposure — not actual loss".
 */
export function computeExposure(campaign, assignment, now = new Date()) {
  if (assignment.status === 'verified' || assignment.status === 'reaudit_passed') {
    return { days: 0, low: 0, high: 0 };
  }
  const days = daysBetween(campaign.deadline, now);
  return {
    days,
    low: days * (campaign.upliftLow || 0),
    high: days * (campaign.upliftHigh || 0),
  };
}

/**
 * Создание кампании: эпик в Jira + дочерняя задача на каждую точку + токены proof-форм.
 * Кампания = управленческое решение: ожидаемый эффект (₸/день/точка, от–до), дедлайн, требования.
 */
export async function createCampaignFlow({ name, deadline, upliftLow, upliftHigh, requirements, projectKey, locations }) {
  const campaignId = `c${Date.now()}`;
  const epicKey = await createEpic(
    projectKey,
    `[Wavefront] ${name}`,
    `Кампания Wavefront\nДедлайн: ${deadline}\nОжидаемый эффект: ${upliftLow}–${upliftHigh} /день/точка\nТребования:\n${requirements.map((r, i) => `${i + 1}. ${r.label}`).join('\n')}`
  );

  const campaign = {
    id: campaignId, epicKey, name, deadline,
    upliftLow: Number(upliftLow) || 0, upliftHigh: Number(upliftHigh) || 0,
    requirements, projectKey, createdAt: new Date().toISOString(),
  };
  await set(`campaign:${campaignId}`, campaign);
  await pushIndex('campaigns:index', campaignId);

  for (const loc of locations) {
    const issueKey = await createIssue(
      projectKey,
      `[${name}] ${loc.name}`,
      `Точка: ${loc.name} (${loc.region || '—'})\nВнедрить до: ${deadline}\nПодтверждение: ссылка proof-формы (выдаёт Wavefront)`,
      ['wavefront', `campaign-${campaignId}`]
    );
    await linkIssues(issueKey, epicKey, 'Relates');

    const aKey = assignKey(campaignId, loc.id);
    await set(aKey, {
      campaignId, locationId: loc.id, issueKey,
      status: 'assigned', causeCode: null,
      submittedAt: null, verifiedAt: null, verifiedBy: null, rejectNote: null,
    });
    await pushIndex(`assign:byCampaign:${campaignId}`, loc.id);

    const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().slice(0, 8);
    await set(`token:${token}`, {
      assignmentKey: aKey, active: true,
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    });
    // Обратный индекс: по назначению → токен (для построения ссылки в дашборде)
    await set(`tokenByAssign:${aKey}`, token);
    await logEvent(aKey, 'assigned', { issueKey });
  }
  return campaign;
}

/**
 * Маршрутизация причины — ядро продукта.
 * Причина ЦО: ОДНА сгруппированная задача нужной команде на причину × кампанию
 *   («POS-настройка: 35 точек», а не 35 задач). Системный сбой виден как одна строка.
 * Причина точки: напоминание комментарием в задачу точки.
 */
export async function routeCause(campaign, assignment, proof) {
  const code = proof.causeCode || 'other';
  const aKey = assignKey(assignment.campaignId, assignment.locationId);

  if (isHQCause(code)) {
    const hqKey = `hqtask:${assignment.campaignId}:${code}`;
    let taskKey = await get(hqKey);
    const line = `Точка ${assignment.locationId}: ${CAUSE_CODES[code].label}${proof.comment ? ` — ${proof.comment}` : ''}`;
    if (!taskKey) {
      taskKey = await createIssue(
        campaign.projectKey,
        `[Сбой ЦО] ${CAUSE_CODES[code].label} — кампания «${campaign.name}»`,
        `Системная причина, заявлена точками.\n\n${line}`,
        ['wavefront-hq', `campaign-${assignment.campaignId}`]
      );
      await set(hqKey, taskKey);
      await linkIssues(assignment.issueKey, taskKey, 'Relates');
      await logEvent(aKey, 'hq_task_created', { taskKey, causeCode: code });
    } else {
      await addComment(taskKey, line);
      await linkIssues(assignment.issueKey, taskKey, 'Relates');
      await logEvent(aKey, 'hq_task_appended', { taskKey, causeCode: code });
    }
    return { routed: 'hq', issueKey: taskKey };
  }

  await addComment(
    assignment.issueKey,
    `Напоминание Wavefront: подтверждение отправлено с причиной «${CAUSE_CODES[code].label}»${proof.comment ? ` — ${proof.comment}` : ''}. Требуется действие управляющего точки.`
  );
  await logEvent(aKey, 'store_reminded', { causeCode: code });
  return { routed: 'store', issueKey: assignment.issueKey };
}

/**
 * Импорт точек из CSV (строка = название;регион;контакт).
 * Защита от коллизий: одинаковое имя при повторном импорте — пропускаем;
 * одинаковое имя у РАЗНЫХ точек — уникальный суффикс.
 */
export async function importLocationsFlow(csv) {
  const lines = String(csv || '').split('\n').map((l) => l.trim()).filter(Boolean);
  let created = 0, skipped = 0;
  const items = [];
  for (const line of lines) {
    const [name, region = '', contact = ''] = line.split(/[;\t]/).map((s) => s.trim());
    if (!name) continue;
    const base = `loc_${name.toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '_')}`;
    let id = base;
    const existing = await get(`location:${id}`);
    if (existing) {
      if (existing.name === name) { skipped++; continue; } // уже импортирована ранее
      id = `${base}_${Date.now().toString(36)}`; // другая точка с тем же именем
    }
    const loc = { id, name, region, contact };
    await set(`location:${id}`, loc);
    await pushIndex('locations:index', id);
    items.push(loc);
    created++;
  }
  return { created, skipped, items };
}
