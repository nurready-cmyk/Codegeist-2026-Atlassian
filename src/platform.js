import api from '@forge/api';

/**
 * Единая точка вызова Jira REST из приложения.
 * В Forge — настоящий api.asApp()/asUser().requestJira.
 * В тестах — подмена из tests/helpers.mjs (globalThis.__forge_fetch__).
 * Тот же паттерн, что __WF_TEST_KVS__ для KVS в store.js: без неё тесты
 * тянули бы настоящий рантайм Forge и не могли работать на свежей установке.
 *
 * provider: 'app' — действия приложения (задачи, вложения, комментарии);
 *           'user' — только вопросы о правах самого пользователя (authz.js).
 *           В проде мапится на api.asApp()/api.asUser(); в тестовый хук уходит как есть.
 */
export const requestJiraAs = (provider) => (path, init) =>
  globalThis.__forge_fetch__
    ? globalThis.__forge_fetch__({ provider }, path, init)
    : api[provider === 'app' ? 'asApp' : 'asUser']().requestJira(path, init);
