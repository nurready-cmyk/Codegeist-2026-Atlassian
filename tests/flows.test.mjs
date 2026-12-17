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
  assert.match(page.body, /Send proof/);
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
    createCampaign: { name: 'x', deadline: '2026-12-01', projectKey: 'WF' },
    addCampaignLocations: { campaignId: campaign.id, locationIds: [] },
    verifyProof: { aKey, decision: 'accept' },
    revokeLink: { aKey },
    reissueLink: { aKey },
    runReauditNow: {},
    closeReauditAction: { aKey, outcome: 'passed' },
    startDemo: { projectKey: 'WF' },
    finishDemo: { campaignId: campaign.id },
    resetDemo: {},
  };
  for (const [name, payload] of Object.entries(actions)) {
    await assert.rejects(invoke(name, payload), /Not allowed/, name);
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
  await assert.rejects(invoke('resetDemo', {}), /Jira administrator/);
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
  assert.equal(viewer.points[0].proofUrl, undefined);
  const boot = await invoke('getBootstrap', {});
  assert.ok(boot.locations.every((l) => !('contact' in l)));
  assert.ok(viewer.points.every((p) => !('phone' in p) && !('email' in p) && !('linkState' in p)));

  jira.granted = [];
  await assert.rejects(invoke('getDashboard', { campaignId: campaign.id }), /Not allowed/);
  assert.deepEqual((await invoke('getBootstrap', {})).campaigns, []);
});

test('чужой ключ или неизвестное решение не принимаются', async () => {
  const { campaign, aKey, token } = await campaignWithPoint();
  await post(token);
  await assert.rejects(invoke('verifyProof', { aKey: `campaign:${campaign.id}`, decision: 'accept' }), /Assignment not found/);
  await assert.rejects(invoke('verifyProof', { aKey, decision: 'whatever' }), /unknown decision/);
  assert.equal((await get(aKey)).status, 'submitted');
});

test('адрес формы недоступен: дашборд открывается и объясняет, почему нет ссылок', async () => {
  const { campaign } = await campaignWithPoint();
  jira.webTriggerDown = true;
  try {
    const d = await invoke('getDashboard', { campaignId: campaign.id });
    assert.equal(d.points[0].proofUrl, undefined);
    assert.equal(d.linkError, true);
  } finally {
    jira.webTriggerDown = false;
  }
});

test('large network: 45 locations in batches; a failed one is retried without duplicates', async () => {
  const csv = Array.from({ length: 45 }, (_, i) => `Net ${i};City;+7 701 000 00 ${String(i).padStart(2, '0')}`).join('\n');
  const imported = await invoke('importLocations', { csv });
  const ids = imported.items.map((l) => l.id);
  assert.equal(ids.length, 45);
  const { campaignId } = await invoke('createCampaign', { name: 'Big', deadline: '2026-12-01', projectKey: 'WF', upliftLow: 1, upliftHigh: 2, currency: 'EUR', lang: 'ru', requirementsText: 'a\nb' });
  const { batchSize } = await invoke('getBootstrap', {});

  jira.failIssueFor = 'Net 7';
  const results = [];
  try {
    for (let i = 0; i < ids.length; i += batchSize) results.push(await invoke('addCampaignLocations', { campaignId, locationIds: ids.slice(i, i + batchSize) }));
  } finally { jira.failIssueFor = null; }
  assert.equal(results.reduce((n, r) => n + r.added, 0), 44);
  assert.equal(results.reduce((n, r) => n + r.failed, 0), 1);

  const created = () => jira.calls.filter((c) => c.method === 'POST' && c.path === '/rest/api/3/issue').length;
  const before = created();
  assert.deepEqual(await invoke('addCampaignLocations', { campaignId, locationIds: ids.slice(0, batchSize) }), { added: 1, failed: 0, error: '' });
  assert.equal(created() - before, 1);

  const d = await invoke('getDashboard', { campaignId });
  assert.equal(d.kpi.total, 45);
  assert.equal(d.campaign.currency, 'EUR');
  assert.equal(d.points.find((p) => p.location === 'Net 3').phone, '77010000003');
});

test('review: the reviewer gets the photo and the real checklist; client labels are ignored', async () => {
  const { aKey, token } = await campaignWithPoint();
  await webtrigger({ method: 'POST', queryParameters: { token: [token] }, body: JSON.stringify({ submissionId: `s-${++n}`, photoBase64: JPEG, causeCode: 'no_materials', comment: 'no cups', results: [{ label: '<b>forged</b>', done: false }, { label: 'extra', done: true }] }) });
  const e = await invoke('getEvidence', { aKey });
  assert.equal(e.photo, `data:image/jpeg;base64,${JPEG}`);
  assert.deepEqual(e.results, [{ label: 'a', done: false }]);
  assert.equal(e.comment, 'no cups');
  jira.granted = [];
  await assert.rejects(invoke('getEvidence', { aKey }), /Not allowed/);
});

test('links: revoke closes the form, a new link opens it, the old one stays closed', async () => {
  const { aKey, token } = await campaignWithPoint();
  const open = (tk) => webtrigger({ method: 'GET', queryParameters: { token: [tk] } });
  await invoke('revokeLink', { aKey });
  assert.equal((await open(token)).statusCode, 403);
  assert.equal((await post(token)).statusCode, 403);
  await invoke('reissueLink', { aKey });
  const fresh = await get(`tokenByAssign:${aKey}`);
  assert.notEqual(fresh, token);
  assert.equal((await open(fresh)).statusCode, 200);
  assert.equal((await open(token)).statusCode, 403);
});

test('proof page: campaign language, ?lang override, markup in names stays text', async () => {
  const { campaign, token } = await campaignWithPoint();
  await set(`campaign:${campaign.id}`, { ...campaign, name: '<img src=x onerror=alert(1)>', requirements: [{ label: '</script><script>alert(2)</script>' }] });
  const page = async (lang) => (await webtrigger({ method: 'GET', queryParameters: { token: [token], ...(lang ? { lang: [lang] } : {}) } })).body;
  const en = await page();
  assert.match(en, /Send proof/);
  assert.match(await page('ru'), /Отправить подтверждение/);
  assert.ok(!en.includes('<img src=x') && !en.includes('</script><script>alert(2)'));
  const script = en.slice(en.indexOf('<script>') + 8, en.lastIndexOf('</script>'));
  new Function(script); // the inline script must at least parse
});

test('rovo: numbers match the dashboard, nothing secret, nothing without access', async () => {
  const { listCampaigns, campaignDetail } = await import('../src/rovo.js');
  const { seedDemoFlow } = await import('../src/demo.js');
  await set('campaigns:index', []);
  const { campaignId } = await seedDemoFlow('WF');
  const detail = await campaignDetail({});
  const d = await invoke('getDashboard', { campaignId });
  assert.equal(detail.verifiedExecutionRate, d.kpi.ver);
  assert.deepEqual(detail.spotReaudit.sample, d.trust.sample);
  assert.equal(d.trust.sample, 2);
  assert.doesNotMatch(JSON.stringify(detail), /token|proofUrl|contact|phone|email|comment/i);
  // The agent's first action is the dashboard's first action: the biggest HQ blocker and its task.
  const top = [...d.hqClusters].sort((x, y) => y.count - x.count)[0];
  assert.equal(detail.systemicHqFailures[0].hqTaskKey, top.taskKey);
  assert.match(detail.nextStep, new RegExp(`HQ task ${top.taskKey}`));
  assert.equal(detail.waitingForReview.length, d.points.filter((p) => p.status === 'submitted').length);
  assert.match((await invoke('getEvidence', { aKey: d.points.find((p) => p.status === 'submitted').aKey })).photo, /^data:image\/jpeg;base64,/);
  jira.granted = [];
  assert.deepEqual((await listCampaigns()).campaigns, []);
});

test('a location sees why its proof was sent back', async () => {
  const { aKey, token } = await campaignWithPoint();
  const open = async () => (await webtrigger({ method: 'GET', queryParameters: { token: [token], lang: ['en'] } })).body;
  assert.ok(!(await open()).includes('sent this back'));
  const assignment = await get(aKey);
  await set(aKey, { ...assignment, status: 'rejected', rejectNote: 'Show the <register>' });
  const page = await open();
  assert.ok(page.includes('sent this back'));
  assert.ok(page.includes('Show the &lt;register&gt;'));
});

test('a reused photo is flagged for the reviewer, and never blocks the proof', async () => {
  const { similarPrints, matchPhoto } = await import('../src/photoMatch.js');
  const print = 'f0'.repeat(32);
  const near = 'f1' + 'f0'.repeat(31);
  assert.ok(similarPrints(print, near));
  assert.ok(!similarPrints(print, '0f'.repeat(32)));

  await set('photos:DUP', []);
  const bytes = (n) => Buffer.from([0xff, 0xd8, 0xff, n]);
  assert.equal(await matchPhoto('DUP', { bytes: bytes(1), fingerprint: print, aKey: 'a' }), null);
  assert.equal((await matchPhoto('DUP', { bytes: bytes(1), fingerprint: '', aKey: 'b' })).exact, true);
  const similar = await matchPhoto('DUP', { bytes: bytes(2), fingerprint: near, aKey: 'c' });
  assert.deepEqual([similar.aKey, similar.exact], ['a', false]);
  assert.equal(await matchPhoto('DUP', { bytes: bytes(3), fingerprint: '0'.repeat(64), aKey: 'd' }), null); // flat picture
  assert.equal(await matchPhoto('DUP', { bytes: bytes(4), fingerprint: 'nonsense', aKey: 'e' }), null);
});

const onIssue = (key, functionKey, payload = {}) =>
  resolver({ call: { functionKey, payload }, context: { extension: { issue: { key } } } }, { principal: { accountId: 'user-1' } });

test('issue panel: attach, see how far the change got, rights enforced, issue taken from Forge context', async () => {
  const { campaign, aKey, token } = await campaignWithPoint();
  const before = await onIssue('REL-1', 'getRollout', { issueKey: 'OTHER-9' });
  assert.deepEqual([before.issueKey, before.linked.length, before.attachable.length], ['REL-1', 0, 1]);

  jira.granted = VIEWER;
  assert.deepEqual((await onIssue('REL-1', 'getRollout')).attachable, []);
  await assert.rejects(onIssue('REL-1', 'attachRollout', { campaignId: campaign.id }), /Not allowed/);

  jira.granted = ADMIN;
  await onIssue('REL-1', 'attachRollout', { campaignId: campaign.id });
  await assert.rejects(onIssue('REL-2', 'attachRollout', { campaignId: campaign.id }), /already attached/);
  await post(token);
  await invoke('verifyProof', { aKey, decision: 'accept' });
  const [rollout] = (await onIssue('REL-1', 'getRollout')).linked;
  assert.deepEqual([rollout.ver, rollout.counts.verified, rollout.counts.total, rollout.canDetach], [100, 1, 1, true]);

  await assert.rejects(onIssue('REL-2', 'detachRollout', { campaignId: campaign.id }), /not attached/);
  await onIssue('REL-1', 'detachRollout', { campaignId: campaign.id });
  assert.equal((await onIssue('REL-1', 'getRollout')).linked.length, 0);

  jira.granted = [];
  const hidden = await onIssue(campaign.epicKey, 'getRollout');
  assert.deepEqual([hidden.linked, hidden.attachable], [[], []]);
});

test('reminder is recorded only while the location owes a proof, by a project admin', async () => {
  const { aKey, token } = await campaignWithPoint();
  jira.granted = VIEWER;
  await assert.rejects(invoke('markReminded', { aKey }), /Not allowed/);
  jira.granted = PROJECT_ADMIN;
  await invoke('markReminded', { aKey });
  assert.ok((await get(aKey)).remindedAt);
  await post(token);
  await assert.rejects(invoke('markReminded', { aKey }), /Nothing is expected/);
});

test('the same photo sent by two locations reaches the reviewer as a warning', async () => {
  await set('photos:WF', []);
  const first = await campaignWithPoint();
  await post(first.token);
  const second = await campaignWithPoint();
  await set('campaigns:index', [first.campaign.id, second.campaign.id]);
  assert.equal((await post(second.token)).statusCode, 200);
  const evidence = await invoke('getEvidence', { aKey: second.aKey });
  assert.deepEqual([evidence.duplicateOf.exact, evidence.duplicateOf.sameLocation], [true, false]);
  assert.match(evidence.duplicateOf.location, /^Точка /);
});

test('reference photo: project admin sets it, viewers and the location see it, bad files refused', async () => {
  const { campaign, token } = await campaignWithPoint();
  const open = async () => (await webtrigger({ method: 'GET', queryParameters: { token: [token], lang: ['en'] } })).body;
  assert.ok(!(await open()).includes('It should look like this'));

  jira.granted = VIEWER;
  await assert.rejects(invoke('setReference', { campaignId: campaign.id, photoBase64: JPEG }), /Not allowed/);
  jira.granted = PROJECT_ADMIN;
  await assert.rejects(invoke('setReference', { campaignId: campaign.id, photoBase64: Buffer.from('<svg>').toString('base64') }), /not a JPEG/);
  await assert.rejects(invoke('setReference', { campaignId: campaign.id, photoBase64: 'A'.repeat(200_001) }), /too large/);
  await invoke('setReference', { campaignId: campaign.id, photoBase64: JPEG });

  jira.granted = VIEWER;
  assert.equal((await invoke('getReference', { campaignId: campaign.id })).photo, `data:image/jpeg;base64,${JPEG}`);
  assert.equal((await invoke('getDashboard', { campaignId: campaign.id })).campaign.hasReference, true);
  assert.ok((await open()).includes(`data:image/jpeg;base64,${JPEG}`));
  jira.granted = [];
  await assert.rejects(invoke('getReference', { campaignId: campaign.id }), /Not allowed/);
});

test('issue types are picked by level, not by name, so a Russian Jira works', async () => {
  jira.created.length = 0;
  await campaignWithPoint();
  assert.deepEqual(jira.created.slice(0, 2), [{ id: '9' }, { id: '2' }]); // Эпик, then Задача (not История)
  const { issueTypes } = await import('../src/jira.js');
  await assert.rejects(issueTypes('NOPE'), /not found/);
});

test('contact page: admins only, contact stays out of the URL, key expires, message carries the form link', async () => {
  const { aKey, token } = await campaignWithPoint();
  await set(`location:${(await get(aKey)).locationId}`, { ...(await get(`location:${(await get(aKey)).locationId}`)), contact: '+1 202 555 0101, shop@example.com' });

  jira.granted = VIEWER;
  await assert.rejects(invoke('contactLink', { aKey, remind: true, lang: 'ru' }), /Not allowed|admin/i);

  jira.granted = PROJECT_ADMIN;
  const { url } = await invoke('contactLink', { aKey, remind: true, lang: 'ru' });
  // The full number, not '555': the random key itself is hex and holds '555' about once in 170 links.
  assert.doesNotMatch(url, /2025550101|202.?555.?0101|shop|example\.com\/?.*@/);
  const key = new URL(url).searchParams.get('contact');
  assert.match(key, /^[a-f0-9]{32}$/);
  assert.ok((await get(aKey)).remindedAt, 'opening it as a reminder marks the location reminded');

  const page = await webtrigger({ method: 'GET', queryParameters: { contact: [key] } });
  assert.equal(page.statusCode, 200);
  assert.deepEqual(page.headers['Cache-Control'], ['no-store']);
  assert.match(page.body, /href="tel:\+12025550101"/);
  assert.match(page.body, /href="sms:\+12025550101\?&amp;body=/);
  assert.match(page.body, /href="mailto:shop@example\.com\?subject=/);
  assert.match(page.body, /Позвонить/);
  assert.ok(page.body.includes(`token=${token}`), 'the message holds the location form link');

  await set(`contact:${key}`, { ...(await get(`contact:${key}`)), expiresAt: new Date(Date.now() - 1000).toISOString() });
  assert.equal((await webtrigger({ method: 'GET', queryParameters: { contact: [key] } })).statusCode, 403);
  assert.equal((await webtrigger({ method: 'GET', queryParameters: { contact: ['../etc'] } })).statusCode, 400);
});

test('public pages: bad link shapes never reach storage, safety headers on every answer', async () => {
  const { token } = await campaignWithPoint();
  for (const bad of ['x', '../../etc', 'A'.repeat(40), `${token}0`]) {
    const res = await webtrigger({ method: 'GET', queryParameters: { token: [bad] } });
    assert.equal(res.statusCode, 403, bad);
    assert.equal(await get(`rl:${bad}`), undefined, 'no rate-limit record for a malformed link');
  }

  const page = await webtrigger({ method: 'GET', queryParameters: { token: [token] } });
  assert.equal(page.statusCode, 200);
  const csp = page.headers['Content-Security-Policy'][0];
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /connect-src 'self'/);
  assert.deepEqual(page.headers['Referrer-Policy'], ['no-referrer']);
  assert.deepEqual(page.headers['X-Content-Type-Options'], ['nosniff']);
  assert.deepEqual(page.headers['Cache-Control'], ['no-store']);

  const odd = await webtrigger({ method: 'POST', queryParameters: { token: [token] }, body: JSON.stringify({ submissionId: 'a/b:c', photoBase64: JPEG }) });
  assert.equal(odd.statusCode, 400);
});

test('admin input limits: long names, too many requirements and oversized imports are refused', async () => {
  jira.granted = ADMIN;
  const base = { deadline: '2026-12-31', upliftLow: 1, upliftHigh: 2, projectKey: 'WF', requirementsText: 'a' };
  await assert.rejects(invoke('createCampaign', { ...base, name: 'x'.repeat(121) }), /longer than 120/);
  await assert.rejects(invoke('createCampaign', { ...base, name: 'ok', requirementsText: Array.from({ length: 21 }, (_, i) => `r${i}`).join('\n') }), /at most 20/);
  await assert.rejects(invoke('createCampaign', { ...base, name: 'ok', requirementsText: 'y'.repeat(201) }), /at most 200/);
  await assert.rejects(invoke('importLocations', { csv: Array.from({ length: 501 }, (_, i) => `L${i}`).join('\n') }), /at most 500/);
  await assert.rejects(invoke('importLocations', { csv: `${'n'.repeat(101)};City` }), /too long/);
});

test('plan B: a busy Jira (429) is asked again, and gives up after two retries', async () => {
  jira.throttle = 2;
  const { campaign } = await campaignWithPoint();
  assert.ok(campaign.epicKey, 'created after two 429 answers');
  assert.equal(jira.throttle, 0);

  jira.throttle = 3;
  await assert.rejects(campaignWithPoint(), /429/);
  jira.throttle = 0;
});

test('one round trip: bootstrap carries the dashboard of the asked campaign, admin fields only for admins', async () => {
  const { campaign } = await campaignWithPoint();
  jira.granted = PROJECT_ADMIN;
  const boot = await invoke('getBootstrap', { campaignId: campaign.id });
  assert.equal(boot.dashboard.campaign.id, campaign.id);
  assert.ok(boot.dashboard.points[0].proofUrl);
  jira.granted = VIEWER;
  const seen = await invoke('getBootstrap', { campaignId: 'unknown' });
  assert.equal(seen.dashboard.campaign.id, seen.campaigns.at(-1).id, 'unknown id falls back to the newest');
  assert.equal(seen.dashboard.points[0].proofUrl, undefined);
});

test('reloading the form does not use up the right to send the proof', async () => {
  const { token } = await campaignWithPoint();
  const open = () => webtrigger({ method: 'GET', queryParameters: { token: [token] } });
  for (let i = 0; i < 60; i++) assert.equal((await open()).statusCode, 200);
  assert.equal((await open()).statusCode, 429);
  assert.equal((await post(token)).statusCode, 200);
});

test('a negative or non-numeric effect per day is refused', async () => {
  const base = { name: 'M', deadline: '2026-12-01', requirementsText: 'a', projectKey: 'WF' };
  for (const bad of [{ upliftLow: '-5', upliftHigh: '2' }, { upliftLow: '1', upliftHigh: 'abc' }]) {
    await assert.rejects(invoke('createCampaign', { ...base, ...bad }), /zero or more/);
  }
});

test('done guard: Done before every location proved it → comment + label; last accept settles it', async () => {
  const { onIssueUpdated, NOT_DELIVERED } = await import('../src/doneGuard.js');
  const { campaign, aKey, token } = await campaignWithPoint();
  campaign.sourceIssueKey = 'WF-900';
  await set(`campaign:${campaign.id}`, campaign);
  const done = { issue: { key: 'WF-900', fields: { status: { statusCategory: { key: 'done' } } } }, changelog: { items: [{ field: 'status' }] } };

  jira.calls.length = 0;
  await onIssueUpdated({ ...done, changelog: { items: [{ field: 'labels' }] } });
  assert.equal(jira.calls.length, 0, 'label-only updates are ignored (no loop on our own label)');

  await onIssueUpdated(done);
  const g = await get(`doneGuard:${campaign.id}`);
  assert.equal(g.issueKey, 'WF-900');
  assert.ok(jira.calls.some((c) => c.method === 'PUT' && c.path === '/rest/api/3/issue/WF-900'), 'label added');
  assert.ok(jira.calls.some((c) => c.path === '/rest/api/3/issue/WF-900/comment'), 'comment posted');
  assert.equal(NOT_DELIVERED, 'wavefront-not-delivered');

  const dash = await invoke('getDashboard', { campaignId: campaign.id });
  assert.equal(dash.campaign.doneGuard.issueKey, 'WF-900');

  assert.equal((await post(token)).statusCode, 200);
  await invoke('verifyProof', { aKey, decision: 'accept' });
  assert.equal(await get(`doneGuard:${campaign.id}`), null, 'settled when every location is verified');
});

test('done guard: reopening clears it; issues without a campaign are left alone', async () => {
  const { onIssueUpdated } = await import('../src/doneGuard.js');
  const { campaign } = await campaignWithPoint();
  campaign.sourceIssueKey = 'WF-901';
  await set(`campaign:${campaign.id}`, campaign);
  const ev = (cat, key = 'WF-901') => ({ issue: { key, fields: { status: { statusCategory: { key: cat } } } }, changelog: { items: [{ field: 'status' }] } });
  await onIssueUpdated(ev('done'));
  assert.ok(await get(`doneGuard:${campaign.id}`));
  await onIssueUpdated(ev('indeterminate'));
  assert.equal(await get(`doneGuard:${campaign.id}`), null);
  jira.calls.length = 0;
  await onIssueUpdated(ev('done', 'WF-999'));
  assert.equal(jira.calls.filter((c) => c.method !== 'GET').length, 0);
});

test('agent post-status: comments as the user, only on the campaign\'s own issues', async () => {
  const { postStatus } = await import('../src/rovo.js');
  const { campaign } = await campaignWithPoint();
  campaign.sourceIssueKey = 'WF-902';
  await set(`campaign:${campaign.id}`, campaign);
  jira.calls.length = 0;
  const ok = await postStatus({ campaignId: campaign.id });
  assert.equal(ok.posted, true);
  assert.equal(ok.issueKey, 'WF-902');
  const call = jira.calls.find((c) => c.path === '/rest/api/3/issue/WF-902/comment');
  assert.equal(call.as, 'user', 'written as the user, so Jira permissions apply');
  const refused = await postStatus({ campaignId: campaign.id, issueKey: 'HR-1' });
  assert.match(refused.error, /only be posted/);
  assert.ok(!jira.calls.some((c) => c.path.includes('HR-1')));
});

const postBody = (token, body) => webtrigger({ method: 'POST', queryParameters: { token: [token] }, body: JSON.stringify(body) });

test('A-1: malformed proof fields get a clear 400, never a 500', async () => {
  const { token } = await campaignWithPoint();
  for (const body of [
    { submissionId: 'm1', results: null, photoBase64: JPEG },
    { submissionId: 'm2', photoBase64: 12345 },
    { submissionId: 'm3', photoBase64: JPEG, comment: { a: 1 } },
    { submissionId: 'm4', photoBase64: JPEG, causeCode: 7 },
    null,
  ]) {
    assert.equal((await postBody(token, body)).statusCode, 400, JSON.stringify(body));
  }
});

test('A-2: if the photo could not be saved, the same submission can be sent again', async () => {
  const { aKey, token } = await campaignWithPoint();
  const orig = globalThis.__forge_fetch__;
  globalThis.__forge_fetch__ = async (i, path, init) => (path.endsWith('/attachments') ? new Response('{}', { status: 500 }) : orig(i, path, init));
  try {
    assert.equal((await postBody(token, { submissionId: 'retry-1', photoBase64: JPEG })).statusCode, 502);
  } finally {
    globalThis.__forge_fetch__ = orig;
  }
  const again = await postBody(token, { submissionId: 'retry-1', photoBase64: JPEG });
  assert.equal(JSON.parse(again.body).duplicate, undefined);
  assert.equal((await get(aKey)).status, 'submitted');
});

test('A-3: a submission id used by one location does not swallow another location\'s proof', async () => {
  const a = await campaignWithPoint();
  const b = await campaignWithPoint();
  assert.equal((await postBody(a.token, { submissionId: 'shared-1', photoBase64: JPEG })).statusCode, 200);
  const res = await postBody(b.token, { submissionId: 'shared-1', photoBase64: JPEG });
  assert.equal(JSON.parse(res.body).duplicate, undefined);
  assert.equal((await get(b.aKey)).status, 'submitted');
  const replay = await postBody(a.token, { submissionId: 'shared-1', photoBase64: JPEG });
  assert.equal(JSON.parse(replay.body).duplicate, true, 'a real retry of the same location is still idempotent');
});

test('A-5: the share never reads 100% until every location is verified', async () => {
  const { verifiedShare } = await import('../src/overview.js');
  assert.equal(verifiedShare(199, 200), 99);
  assert.equal(verifiedShare(200, 200), 100);
  assert.equal(verifiedShare(1, 3), 33);
  assert.equal(verifiedShare(2, 3), 67);
  assert.equal(verifiedShare(0, 0), 0);
});

test('A-7: impossible deadlines and endless effects are refused', async () => {
  const base = { name: 'X', upliftLow: 1, upliftHigh: 2, requirementsText: 'a', projectKey: 'WF' };
  await assert.rejects(invoke('createCampaign', { ...base, deadline: '2026-13-45' }), /deadline/);
  await assert.rejects(invoke('createCampaign', { ...base, deadline: '2026-02-30' }), /deadline/);
  await assert.rejects(invoke('createCampaign', { ...base, deadline: '2026-12-01', upliftHigh: 1e308 }), /effect per day/);
});

test('A-8: moving the issue from one Done status to another does not repeat the comment', async () => {
  const { onIssueUpdated } = await import('../src/doneGuard.js');
  const { campaign } = await campaignWithPoint();
  campaign.sourceIssueKey = 'WF-902';
  await set(`campaign:${campaign.id}`, campaign);
  const done = { issue: { key: 'WF-902', fields: { status: { statusCategory: { key: 'done' } } } }, changelog: { items: [{ field: 'status' }] } };
  jira.calls.length = 0;
  await onIssueUpdated(done);
  await onIssueUpdated(done);
  assert.equal(jira.calls.filter((c) => c.method === 'POST' && c.path === '/rest/api/3/issue/WF-902/comment').length, 1);
});

test('F-01: the list of locations goes only to people who may create a campaign', async () => {
  await set('location:f01', { id: 'f01', name: 'Secret point 42', region: 'Almaty', contact: '+1 202 555 0142' });
  await set('locations:index', ['f01']);
  const names = async () => (await invoke('getBootstrap', {})).locations.map((l) => l.name);
  jira.granted = [];
  assert.deepEqual(await names(), [], 'no rights: no locations');
  jira.granted = VIEWER;
  assert.deepEqual(await names(), [], 'a viewer does not see the network');
  jira.granted = PROJECT_ADMIN;
  assert.deepEqual(await names(), ['Secret point 42'], 'a project admin picks locations for a campaign');
  jira.granted = ADMIN;
  assert.deepEqual(await names(), ['Secret point 42']);
});

test('K2-3: after "Remove demo" the demo location links no longer accept proof', async () => {
  const { seedDemoFlow, resetDemoFlow } = await import('../src/demo.js');
  await set('campaigns:index', []);
  const { campaignId } = await seedDemoFlow('WF');
  const ids = await get(`assign:byCampaign:${campaignId}`, []);
  const tokens = [];
  for (const id of ids) tokens.push(await get(`tokenByAssign:${assignKey(campaignId, id)}`));
  assert.ok(tokens.length > 0 && tokens.every(Boolean));
  await resetDemoFlow();
  for (const token of tokens) assert.equal((await get(`token:${token}`))?.active, false);
});
