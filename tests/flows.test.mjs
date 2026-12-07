import { jira } from './helpers.mjs';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert';

const { handler: resolver } = await import('../src/resolver.js');
const { handler: webtrigger } = await import('../src/webtrigger.js');
const { get, set, assignKey } = await import('../src/store.js');
const { createCampaignFlow } = await import('../src/campaign.js');

const invoke = (functionKey, payload) =>
  resolver({ call: { functionKey, payload }, context: {} }, { principal: { accountId: 'user-1' } });

const ADMIN = ['ADMINISTER', 'ADMINISTER_PROJECTS', 'BROWSE_PROJECTS'];
const PROJECT_ADMIN = ['ADMINISTER_PROJECTS', 'BROWSE_PROJECTS'];
const VIEWER = ['BROWSE_PROJECTS'];

const JPEG = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 1, 2]).toString('base64');
let n = 0;

/** Кампания с одной точкой; возвращает ключи для проверок. */
async function campaignWithPoint() {
  const location = { id: `loc_${++n}`, name: `Точка ${n}`, region: '', contact: '+7 700' };
  await set(`location:${location.id}`, location);
  await set('locations:index', [location.id]);
  const campaign = await createCampaignFlow({ name: 'Меню', deadline: '2026-12-01', upliftLow: 1, upliftHigh: 2, requirements: [{ label: 'a' }], projectKey: 'WF', locations: [location] });
  await set('campaigns:index', [campaign.id]);
  const aKey = assignKey(campaign.id, location.id);
  const token = await get(`tokenByAssign:${aKey}`);
  return { campaign, aKey, token };
}

const post = (token, causeCode = '') => webtrigger({
  method: 'POST',
  queryParameters: { token: [token] },
  body: JSON.stringify({ submissionId: `s-${++n}`, causeCode, photoBase64: JPEG, results: [] }),
});

beforeEach(() => { jira.granted = ADMIN; jira.calls.length = 0; });

test('webtrigger: контракт Forge — method, массивы в query и headers', async () => {
  const { aKey, token } = await campaignWithPoint();
  const page = await webtrigger({ method: 'GET', queryParameters: { token: [token] } });
  assert.equal(page.statusCode, 200);
  assert.deepEqual(page.headers['Content-Type'], ['text/html; charset=utf-8']);
  const sent = await post(token);
  assert.equal(sent.statusCode, 200);
  assert.equal(JSON.parse(sent.body).ok, true);
  assert.equal((await get(aKey)).status, 'submitted');
});

test('всё внедрено: причины нет, задача ЦО не создаётся', async () => {
  const { campaign, aKey, token } = await campaignWithPoint();
  assert.equal(JSON.parse((await post(token)).body).routed, null);
  assert.equal((await get(aKey)).causeCode, null);
  assert.equal(await get(`hqtask:${campaign.id}:pos_not_updated`), undefined);
});

test('ре-аудит провален: точка отправляет заново, даже если ссылка истекла', async () => {
  const { aKey, token } = await campaignWithPoint();
  await post(token);
  const random = Math.random;
  Math.random = () => 0; // точка точно попадает в выборку
  try { await invoke('verifyProof', { aKey, decision: 'accept' }); } finally { Math.random = random; }

  // «прошла неделя»: переносим запланированную проверку на сегодня
  const today = new Date().toISOString().slice(0, 10);
  const later = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  await set(`reaudit:${aKey}:${today}`, await get(`reaudit:${aKey}:${later}`));
  await set(`reaudit:due:${today}`, [aKey]);
  await invoke('runReauditNow', {});
  assert.equal((await get(aKey)).status, 'reaudit_pending');
  assert.equal((await post(token)).statusCode, 409);

  await set(`token:${token}`, { ...(await get(`token:${token}`)), expiresAt: '2020-01-01T00:00:00Z' });
  await invoke('closeReauditAction', { aKey, outcome: 'failed', note: 'меню снято' });
  assert.equal((await get(aKey)).status, 'reaudit_failed');

  const page = await webtrigger({ method: 'GET', queryParameters: { token: [token] } });
  assert.equal(page.statusCode, 200);
  assert.match(page.body, /Отправить подтверждение/);
  assert.equal((await post(token)).statusCode, 200);
  assert.equal((await get(aKey)).status, 'submitted');
  await invoke('verifyProof', { aKey, decision: 'accept' });
  assert.equal((await get(aKey)).status, 'verified');
});

test('без прав: каждое изменяющее действие отклоняется и ничего не пишет в Jira', async () => {
  const { campaign, aKey, token } = await campaignWithPoint();
  await post(token);
  jira.granted = VIEWER;
  jira.calls.length = 0;
  const actions = {
    importLocations: { csv: 'X' },
    createCampaign: { name: 'x', deadline: '2026-12-01', projectKey: 'WF', locationIds: [] },
    verifyProof: { aKey, decision: 'accept' },
    runReauditNow: {},
    closeReauditAction: { aKey, outcome: 'passed' },
    seedDemo: { projectKey: 'WF' },
    resetDemo: {},
  };
  for (const [name, payload] of Object.entries(actions)) {
    await assert.rejects(invoke(name, payload), /Недостаточно прав/, name);
  }
  assert.equal((await get(aKey)).status, 'submitted');
  assert.deepEqual(await get('campaigns:index'), [campaign.id]);
  // единственные обращения к Jira — вопрос о правах от имени пользователя
  assert.ok(jira.calls.every((c) => c.as === 'user' && c.path.startsWith('/rest/api/3/mypermissions')), JSON.stringify(jira.calls));
});

test('администратор проекта: проверяет свою кампанию, но не настройки сайта', async () => {
  const { aKey, token } = await campaignWithPoint();
  await post(token);
  jira.granted = PROJECT_ADMIN;
  await invoke('verifyProof', { aKey, decision: 'accept' });
  assert.equal((await get(aKey)).status, 'verified');
  await assert.rejects(invoke('resetDemo', {}), /администратор Jira/);
});

test('чтение: ссылки точек только администратору, без доступа к проекту — ничего', async () => {
  const { campaign } = await campaignWithPoint();
  const admin = await invoke('getDashboard', { campaignId: campaign.id }); // без какой-либо настройки URL
  assert.ok(admin.canManage);
  assert.match(admin.points[0].proofUrl, /^https:\/\/wt\.example\/proof\?token=[0-9a-f]{40}$/);

  jira.granted = VIEWER;
  jira.calls.length = 0;
  const viewer = await invoke('getDashboard', { campaignId: campaign.id });
  assert.ok(!jira.calls.some((c) => c.path === '/graphql'));
  assert.equal(viewer.canManage, false);
  assert.equal(viewer.points[0].proofUrl, '');
  const boot = await invoke('getBootstrap', {});
  assert.ok(boot.locations.every((l) => !('contact' in l)));

  jira.granted = [];
  await assert.rejects(invoke('getDashboard', { campaignId: campaign.id }), /Недостаточно прав/);
  assert.deepEqual((await invoke('getBootstrap', {})).campaigns, []);
});

test('чужой ключ или неизвестное решение не принимаются', async () => {
  const { campaign, aKey, token } = await campaignWithPoint();
  await post(token);
  await assert.rejects(invoke('verifyProof', { aKey: `campaign:${campaign.id}`, decision: 'accept' }), /не найдено/);
  await assert.rejects(invoke('verifyProof', { aKey, decision: 'whatever' }), /unknown decision/);
  assert.equal((await get(aKey)).status, 'submitted');
});

test('адрес формы недоступен: дашборд открывается и объясняет, почему нет ссылок', async () => {
  const { campaign } = await campaignWithPoint();
  jira.webTriggerDown = true;
  try {
    const d = await invoke('getDashboard', { campaignId: campaign.id });
    assert.equal(d.points[0].proofUrl, '');
    assert.match(d.linkError, /Не удалось получить адрес/);
  } finally {
    jira.webTriggerDown = false;
  }
});
