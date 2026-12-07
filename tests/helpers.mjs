/** Поддельная платформа Forge для тестов: KVS в памяти и Jira REST. */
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
    return jira.webTriggerDown ? reply(500, {}) : reply(200, { data: { createWebTriggerUrl: { url: 'https://wt.example/proof' } } });
  }
  if (path.endsWith('/attachments')) return reply(200, [{ id: 'att-1' }]);
  if (path === '/rest/api/3/issue') return reply(201, { key: `WF-${++jira.issues}` });
  return reply(201, {});
};

globalThis.__forge_runtime__ = {
  metrics: { counter: () => ({ incr() {} }), timing: () => ({ measure: () => ({ stop() {} }) }) },
  appContext: {},
};
