/* Wavefront dashboard — Custom UI. Требует static/app/bridge.js (копия @forge/bridge, см. README). */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => '₸' + Math.round(n).toLocaleString('ru-KZ');
let boot = null;

// alert() в песочнице Forge может не показываться — сообщения выводим на странице.
const say = (text) => { $('msg').textContent = text; $('msg').style.display = text ? 'block' : 'none'; };
const act = async (fn) => { say(''); try { await fn(); } catch (e) { say('Ошибка: ' + e.message); } };

async function init() {
  boot = await bridge.invoke('getBootstrap');
  const sel = $('campaignSelect');
  sel.innerHTML = boot.campaigns.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if (boot.wtBase) $('wtUrl').value = boot.wtBase;
  for (const id of ['btnReaudit', 'saveWt', 'importBtn', 'demoBtn', 'resetDemoBtn']) $(id).disabled = !boot.isAdmin;
  renderLocPick();
  if (boot.campaigns.length) {
    $('dash').style.display = 'block'; $('empty').style.display = 'none';
    sel.onchange = () => loadDash(sel.value);
    loadDash(sel.value);
  }
}

function renderLocPick() {
  $('locPick').innerHTML = boot.locations.length
    ? boot.locations.map((l) => `<label style="margin-right:10px"><input type="checkbox" class="locc" value="${esc(l.id)}" checked/> ${esc(l.name)}</label>`).join('')
    : 'Сначала импортируйте точки.';
}

async function loadDash(campaignId) {
  const d = await bridge.invoke('getDashboard', { campaignId });
  const buttons = (html) => (d.canManage ? html : '<span class="disc">только администратор проекта</span>');
  const k = d.kpi;

  // VER-кольцо
  const C = 2 * Math.PI * 52;
  $('verRing').setAttribute('stroke-dasharray', `${(k.ver / 100) * C} ${C}`);
  $('verText').textContent = k.ver + '%';

  $('kpis').innerHTML = [
    [k.total, 'точек в кампании', ''],
    [k.submitted, 'на проверке у офиса', 'warn'],
    [k.systemicHqCauses, 'системных сбоев ЦО', k.systemicHqCauses ? 'bad' : 'good'],
    [k.reauditFailed, 'срывов ре-аудита', k.reauditFailed ? 'bad' : 'good'],
    [k.verified, 'внедрено подтверждённо', 'good'],
  ].map(([n, l, cls]) => `<div class="kpi ${cls}"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');

  $('grid').innerHTML = d.points.map((p) => `<div class="sq ${esc(p.status)}" title="${esc(p.location)} — ${esc(p.status)}"></div>`).join('');

  $('sysList').innerHTML = d.hqClusters.length
    ? d.hqClusters.map((c) => `
      <div class="qitem">
        <span><span class="big">1</span> системный сбой · ${esc(c.cause)}<br/>
        <span class="disc">${esc(c.locations.join(', '))}</span></span>
        <span class="tag hq">${c.count} точек</span>
      </div>`).join('')
    : '<span class="disc">Системных причин ЦО не заявлено.</span>';

  const maxExp = Math.max(1, ...d.queue.map((p) => p.exposure.high));
  $('queue').innerHTML = d.queue.slice(0, 10).map((p) => `
    <div class="qitem" style="display:block">
      <div style="display:flex;justify-content:space-between;gap:10px">
        <span>${esc(p.location)} <span class="tag ${p.causeHQ ? 'hq' : 'store'}">${p.causeHQ ? 'ЦО' : 'точка'}</span><br/>
        <span class="disc">${esc(p.causeLabel || p.status)} · просрочка ${p.exposure.days} дн.</span></span>
        <span class="money">${money(p.exposure.low)}–${money(p.exposure.high)}</span>
      </div>
      <div class="bar"><i style="width:${Math.round((p.exposure.high / maxExp) * 100)}%"></i></div>
    </div>`).join('') || '<span class="disc">Все точки подтверждены.</span>';
  $('expDisc').textContent = d.exposureDisclaimer;

  $('trust').innerHTML = d.trust.sample
    ? `<div style="font-size:26px;font-weight:800">${d.trust.passed} <span style="color:#8b949e">из</span> ${d.trust.sample}</div>
       <div class="disc">подтверждений выдержали повторную проверку · срывов: ${d.trust.failed}</div>
       <div class="disc">${esc(d.trust.note)}</div>`
    : '<span class="disc">Ре-аудитов пока не было. Создаются автоматически через 7 дней после верификации (выборка 25%).</span>';

  $('verify').innerHTML = d.points.filter((p) => p.status === 'submitted').map((p) => `
    <div class="qitem"><span>${esc(p.location)}<br/><span class="disc">${esc(p.causeLabel || '')}</span></span>
      <span>${buttons(`
        <button class="ghost" data-verify="accept" data-akey="${esc(p.aKey)}">Принять</button>
        <button class="ghost" data-verify="reject" data-akey="${esc(p.aKey)}">Отклонить</button>`)}
      </span>
    </div>`).join('') || '<span class="disc">Нет доказательств на проверке.</span>';

  $('reaudit').innerHTML = d.points.filter((p) => p.status === 'reaudit_pending').map((p) => `
    <div class="qitem"><span>${esc(p.location)}</span>
      <span>${buttons(`
        <button class="ghost" data-close="passed" data-akey="${esc(p.aKey)}">Выдержал</button>
        <button class="ghost" data-close="failed" data-akey="${esc(p.aKey)}">Не выдержал</button>`)}
      </span>
    </div>`).join('') || '<span class="disc">Нет открытых ре-аудитов.</span>';

  $('links').innerHTML = d.points.filter((p) => p.proofUrl).map((p) => `<div>${esc(p.location)}: <a href="${esc(p.proofUrl)}" target="_blank">ссылка</a></div>`).join('') || (d.canManage ? 'Укажите URL webtrigger в «Настройке».' : 'Ссылки доступны администратору проекта.');
}

const verify = (aKey, decision) => act(async () => {
  const note = decision === 'reject' ? prompt('Причина отклонения:') || '' : '';
  await bridge.invoke('verifyProof', { aKey, decision, note });
  await loadDash($('campaignSelect').value);
});

const closeRa = (aKey, outcome) => act(async () => {
  const note = outcome === 'failed' ? prompt('Что не сошлось при повторной проверке:') || '' : '';
  await bridge.invoke('closeReauditAction', { aKey, outcome, note });
  await loadDash($('campaignSelect').value);
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-akey]');
  if (!b) return;
  if (b.dataset.verify) verify(b.dataset.akey, b.dataset.verify);
  else closeRa(b.dataset.akey, b.dataset.close);
});

$('btnReaudit').onclick = () => act(async () => {
  const r = await bridge.invoke('runReauditNow');
  if ($('campaignSelect').value) await loadDash($('campaignSelect').value);
  say(`Создано задач ре-аудита: ${r.processed}`);
});
$('btnSetup').onclick = () => { $('setup').style.display = $('setup').style.display === 'none' ? 'block' : 'none'; };
$('saveWt').onclick = () => act(async () => { await bridge.invoke('setWebtriggerUrl', { url: $('wtUrl').value }); $('setupMsg').textContent = 'URL сохранён.'; });
$('importBtn').onclick = () => act(async () => {
  const r = await bridge.invoke('importLocations', { csv: $('csv').value });
  $('setupMsg').textContent = `Импортировано: ${r.created}, пропущено дублей: ${r.skipped}`;
  boot = await bridge.invoke('getBootstrap'); renderLocPick();
});
$('createBtn').onclick = async () => {
  const locationIds = [...document.querySelectorAll('.locc:checked')].map((c) => c.value);
  try {
    await bridge.invoke('createCampaign', {
      name: $('cName').value, deadline: $('cDeadline').value, projectKey: $('cProject').value,
      upliftLow: $('cLow').value, upliftHigh: $('cHigh').value,
      requirementsText: $('cReqs').value, locationIds,
    });
    location.reload();
  } catch (e) { $('setupMsg').textContent = 'Ошибка: ' + e.message; }
};
$('demoBtn').onclick = async () => {
  $('setupMsg').textContent = 'Создаю демо (эпик, задачи, доказательства, ре-аудиты)…';
  try {
    await bridge.invoke('seedDemo', { projectKey: $('cProject').value || (await bridge.invoke('getBootstrap'), $('cProject').value) });
    location.reload();
  } catch (e) { $('setupMsg').textContent = 'Ошибка: ' + e.message; }
};
$('resetDemoBtn').onclick = () => act(async () => { await bridge.invoke('resetDemo'); location.reload(); });

init().catch((e) => { $('empty').textContent = 'Ошибка загрузки: ' + e.message; });
