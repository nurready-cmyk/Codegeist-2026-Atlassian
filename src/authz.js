import api, { route } from '@forge/api';
import { withRetry } from './retry.js';

/**
 * Проверки прав. Все изменения в Jira идут asApp, поэтому это единственный барьер.
 * Права спрашиваем asUser — у самого Jira, свою модель ролей не заводим.
 * Любой неуспешный ответ = отказ (fail closed). Ошибку согласия пользователя
 * (NeedsAuthenticationError) не перехватываем: Forge по ней показывает запрос доступа.
 */
async function myPermissions(path) {
  const res = await withRetry(() => api.asUser().requestJira(path));
  if (!res.ok) return {};
  const { permissions = {} } = await res.json();
  return permissions;
}

export async function isJiraAdmin() {
  const p = await myPermissions(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  return Boolean(p.ADMINISTER?.havePermission);
}

/** May create a campaign somewhere: Jira admin, or admin of at least one project. */
export async function canManageAnyProject() {
  // Without a project key Jira answers "in at least one project", which is what is asked here.
  const p = await myPermissions(route`/rest/api/3/mypermissions?permissions=ADMINISTER,ADMINISTER_PROJECTS`);
  return Boolean(p.ADMINISTER?.havePermission || p.ADMINISTER_PROJECTS?.havePermission);
}

export async function projectAccess(projectKey) {
  // Без ключа Jira отвечает «есть хотя бы в одном проекте» — это не то, что нам нужно.
  if (!projectKey) return { canView: false, canManage: false };
  const p = await myPermissions(route`/rest/api/3/mypermissions?permissions=ADMINISTER,ADMINISTER_PROJECTS,BROWSE_PROJECTS&projectKey=${projectKey}`);
  const canManage = Boolean(p.ADMINISTER?.havePermission || p.ADMINISTER_PROJECTS?.havePermission);
  return { canView: canManage || Boolean(p.BROWSE_PROJECTS?.havePermission), canManage };
}

export async function requireJiraAdmin() {
  if (!(await isJiraAdmin())) throw new Error('Not allowed: Jira administrator rights are required.');
}

export async function requireProjectAdmin(projectKey) {
  if (!(await projectAccess(projectKey)).canManage) {
    throw new Error(`Not allowed: project administrator rights on ${projectKey || '—'} are required.`);
  }
}
