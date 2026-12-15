/** Поддельная платформа Forge для тестов: KVS в памяти и Jira REST. */
import { retryTiming } from '../src/retry.js';
retryTiming.baseMs = 1; // tests do not wait like a real busy Jira
const store = new Map();
globalThis.__WF_TEST_KVS__ = {
  get: async (k) => structuredClone(store.get(k)),
  set: async (k, v) => { store.set(k, structuredClone(v)); },
  delete: async (k) => { store.delete(k); },
};

export const jira = {
  granted: [],      // права «текущего пользователя»: ADMINISTER, ADMINISTER_PROJECTS, BROWSE_PROJECTS
  calls: [],        // { as: "user" | "app", method, path }
  issues: 0,
  webTriggerDown: false,
  webTriggerUrl: 'https://wt.example/proof',
  attachments: new Map(), // id -> bytes
  created: [],            // issuetype of every created issue
  failIssueFor: null,     // substring of a summary whose creation must fail
  throttle: 0,            // the next N issue creations answer 429, as a busy Jira does
};

const reply = (status, body) => new Response(body === null ? null : JSON.stringify(body), { status });

globalThis.__forge_fetch__ = async (info, path, init = {}) => {
  const method = init.method || 'GET';
  jira.calls.push({ as: info.provider, method, path });
  if (path.startsWith('/rest/api/3/mypermissions')) {
    const permissions = {};
    for (const key of jira.granted) permissions[key] = { havePermission: true };
    return reply(200, { permissions });
  }
  if (path === '/graphql') { // webTrigger.getUrl
    return jira.webTriggerDown ? reply(500, {}) : reply(200, { data: { createWebTriggerUrl: { url: jira.webTriggerUrl } } });
  }
  const content = path.match(/^\/rest\/api\/3\/attachment\/content\/([^?]+)/);
  if (content) {
    const bytes = jira.attachments.get(content[1]);
    return bytes ? new Response(bytes, { status: 200 }) : reply(404, {});
  }
  if (path.endsWith('/attachments')) {
    const id = `att-${jira.attachments.size + 1}`;
    jira.attachments.set(id, Buffer.from(await init.body.get('file').arrayBuffer()));
    return reply(200, [{ id }]);
  }
  const project = path.match(/^\/rest\/api\/3\/project\/([^?]+)\?expand=issueTypes$/);
  if (project) { // a Russian site: type names are translated, ids and levels are not
    if (project[1] === 'NOPE') return reply(404, {});
    return reply(200, { key: project[1], issueTypes: [
      { id: '3', name: 'Подзадача', subtask: true, hierarchyLevel: -1 },
      { id: '7', name: 'История', subtask: false, hierarchyLevel: 0 },
      { id: '2', name: 'Задача', subtask: false, hierarchyLevel: 0 },
      { id: '9', name: 'Эпик', subtask: false, hierarchyLevel: 1 },
    ] });
  }
  if (path === '/rest/api/3/issue' && jira.throttle > 0) { jira.throttle--; return reply(429, { errorMessages: ['rate limited'] }); }
  if (path === '/rest/api/3/issue' && jira.failIssueFor && JSON.parse(init.body).fields.summary.includes(jira.failIssueFor)) {
    return reply(429, { errorMessages: ['rate limited'] });
  }
  if (path === '/rest/api/3/issue') { jira.created.push(JSON.parse(init.body).fields.issuetype); return reply(201, { key: `WF-${++jira.issues}` }); }
  return reply(201, {});
};

globalThis.__forge_runtime__ = {
  metrics: { counter: () => ({ incr() {} }), timing: () => ({ measure: () => ({ stop() {} }) }) },
  appContext: {},
};
