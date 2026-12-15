import api, { route } from '@forge/api';
import { withRetry } from './retry.js';

/** Все операции с Jira — от имени приложения (asApp). Скоупы: read:jira-work, write:jira-work. */

// Type names are translated ("Task" is "Задача" on a Russian site), so pick types by hierarchy level.
const typeCache = new Map();

export async function issueTypes(projectKey) {
  if (typeCache.has(projectKey)) return typeCache.get(projectKey);
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/project/${projectKey}?expand=issueTypes`));
  if (!res.ok) throw new Error(`Project ${projectKey} not found or not visible to the app (${res.status}).`);
  const all = (await res.json()).issueTypes || [];
  const standard = all.filter((x) => !x.subtask && (x.hierarchyLevel ?? 0) === 0);
  const task = standard.find((x) => /^(task|задача)$/i.test(x.name)) || standard[0];
  if (!task) throw new Error(`Project ${projectKey} has no standard issue type to create tasks in.`);
  const epic = all.find((x) => x.hierarchyLevel === 1) || task;
  const types = { taskId: task.id, epicId: epic.id };
  typeCache.set(projectKey, types);
  return types;
}

export async function createEpic(projectKey, name, description) {
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { id: (await issueTypes(projectKey)).epicId },
        summary: name,
        description: textToAdf(description),
      },
    }),
  }));
  const body = await res.json();
  if (!res.ok) throw new Error(`createEpic failed: ${res.status} ${JSON.stringify(body)}`);
  return body.key;
}

export async function createIssue(projectKey, summary, description, labels = []) {
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { id: (await issueTypes(projectKey)).taskId },
        summary,
        description: textToAdf(description),
        labels,
      },
    }),
  }));
  const body = await res.json();
  if (!res.ok) throw new Error(`createIssue failed: ${res.status} ${JSON.stringify(body)}`);
  return body.key;
}

export async function linkIssues(inwardKey, outwardKey, linkType = 'Relates') {
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/issueLink`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: { name: linkType },
      inwardIssue: { key: inwardKey },
      outwardIssue: { key: outwardKey },
    }),
  }));
  if (!res.ok) throw new Error(`linkIssues failed: ${res.status} ${await res.text()}`);
}

export async function addComment(issueKey, text) {
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: textToAdf(text) }),
  }));
  if (!res.ok) throw new Error(`addComment failed: ${res.status} ${await res.text()}`);
}

/**
 * Загрузка фото во вложение задачи.
 * ТОЧКА ПРОВЕРКИ СПАЙКА (день 1): FormData/Blob в рантайме Forge + заголовок X-Atlassian-Token.
 * Если FormData не пройдёт — запасной путь: собрать multipart тело вручную через Buffer и boundary.
 */
export async function attachPhoto(issueKey, bytes, filename) {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'image/jpeg' }), filename);
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/attachments`, {
    method: 'POST',
    headers: { 'X-Atlassian-Token': 'no-check' },
    body: form,
  }));
  const body = await res.json();
  if (!res.ok) throw new Error(`attachPhoto failed: ${res.status} ${JSON.stringify(body)}`);
  return Array.isArray(body) ? body[0].id : body.id;
}

/** True when the current user can see the issue. */
export async function canSeeIssue(issueKey) {
  const res = await withRetry(async () => api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary`));
  return res.ok;
}

/** Attachment bytes as the current user, so Jira's own permissions apply. */
export async function readAttachment(attachmentId) {
  const res = await withRetry(async () => api.asUser().requestJira(route`/rest/api/3/attachment/content/${attachmentId}?redirect=false`));
  if (!res.ok) throw new Error(`readAttachment failed: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function textToAdf(text) {
  return {
    type: 'doc',
    version: 1,
    content: String(text).split('\n').map((line) => ({
      type: 'paragraph',
      content: line ? [{ type: 'text', text: line }] : [],
    })),
  };
}

/** Status category of an issue: 'new', 'indeterminate' or 'done' ('' if unknown). */
export async function statusCategory(issueKey) {
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=status`));
  if (!res.ok) return '';
  return (await res.json())?.fields?.status?.statusCategory?.key || '';
}

/** Adds or removes one label without touching the others. */
export async function changeLabel(issueKey, label, add) {
  const res = await withRetry(async () => api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ update: { labels: [{ [add ? 'add' : 'remove']: label }] } }),
  }));
  if (!res.ok) throw new Error(`changeLabel failed: ${res.status} ${await res.text()}`);
}

/** A comment written as the current user: Jira's own comment permission decides. */
export async function addCommentAsUser(issueKey, text) {
  const res = await withRetry(async () => api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: textToAdf(text) }),
  }));
  if (!res.ok) throw new Error(`Jira did not accept the comment on ${issueKey} (${res.status}). Check that you can comment on it.`);
}
