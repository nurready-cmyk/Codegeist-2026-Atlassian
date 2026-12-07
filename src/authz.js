import { route } from '@forge/api';
import { requestJiraAs } from './platform.js';

/** Права спрашиваем у Jira от имени самого пользователя (asUser). */
const requestJiraUser = requestJiraAs('user');

/**
 * Проверки прав. Все изменения в Jira идут asApp, поэтому это единственный барьер.
 * Права спрашиваем asUser — у самого Jira, свою модель ролей не заводим.
 * Любой неуспешный ответ = отказ (fail closed). Ошибку согласия пользователя
 * (NeedsAuthenticationError) не перехватываем: Forge по ней показывает запрос доступа.
 */
async function myPermissions(path) {
  const res = await requestJiraUser(path);
  if (!res.ok) return {};
  const { permissions = {} } = await res.json();
  return permissions;
}

export async function isJiraAdmin() {
  const p = await myPermissions(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  return Boolean(p.ADMINISTER?.havePermission);
}

export async function projectAccess(projectKey) {
  // Без ключа Jira отвечает «есть хотя бы в одном проекте» — это не то, что нам нужно.
  if (!projectKey) return { canView: false, canManage: false };
  const p = await myPermissions(route`/rest/api/3/mypermissions?permissions=ADMINISTER,ADMINISTER_PROJECTS,BROWSE_PROJECTS&projectKey=${projectKey}`);
  const canManage = Boolean(p.ADMINISTER?.havePermission || p.ADMINISTER_PROJECTS?.havePermission);
  return { canView: canManage || Boolean(p.BROWSE_PROJECTS?.havePermission), canManage };
}

export async function requireJiraAdmin() {
  if (!(await isJiraAdmin())) throw new Error('Недостаточно прав: нужен администратор Jira.');
}

export async function requireProjectAdmin(projectKey) {
  if (!(await projectAccess(projectKey)).canManage) {
    throw new Error(`Недостаточно прав: нужен администратор проекта ${projectKey || '—'}.`);
  }
}
