/* Wavefront dashboard — Custom UI. Требует static/app/bridge.js (копия @forge/bridge, см. README). */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let boot = null;

async function init() {
  boot = await bridge.invoke('getBootstrap');
  const sel = $('campaignSelect');
  sel.innerHTML = boot.campaigns.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if (boot.wtBase) $('wtUrl').value = boot.wtBase;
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
  $('kpis').innerHTML = [
    [d.kpi.total, 'точек в кампании'],
    [d.kpi.ver + '%', 'Verified Execution Rate'],
    [d.kpi.submitted, 'на проверке у офиса'],
    [d.kpi.systemicHqCauses, 'системных сбоев ЦО'],
    [d.kpi.reauditFailed, 'срывов ре-аудита'],
  ].map(([n, l]) => `<div class="kpi"><div class="n">${n}</div><div class="l">${l}</div></div>`).join('');

  $('grid').innerHTML = d.points.map((p) => `<div class="sq ${esc(p.status)}" title="${esc(p.location)} — ${esc(p.status)}"></div>`).join('');

  $('sysList').innerHTML = d.hqClusters.length
    ? d.hqClusters.map((c) => `<div class="qitem"><span><b>1 системный сбой</b> · ${esc(c.cause)}</span><span class="tag hq">${c.count} точек</span></div>`).join('')
    : '<span class="disc">Системных причин ЦО не заявлено.</span>';

  $('queue').innerHTML = d.queue.slice(0, 12).map((p) => `
    <div class="qitem">
      <span>${esc(p.location)} <span class="tag ${p.causeHQ ? 'hq' : 'store'}">${p.causeHQ ? 'ЦО' : 'точка'}</span><br/>
      <span class="disc">${esc(p.causeLabel || p.status)} · просрочка ${p.exposure.days} дн.</span></span>
      <span class="money">₸${p.exposure.low.toLocaleString()}–${p.exposure.high.toLocaleString()}</span>
    </div>`).join('') || '<span class="disc">Все точки подтверждены.</span>';
  $('expDisc').textContent = d.exposureDisclaimer;

  $('trust').innerHTML = d.trust.sample
    ? `<div class="n" style="font-size:22px;font-weight:800">${d.trust.passed} из ${d.trust.sample}</div>
       <div class="disc">подтверждений выдержали повторную проверку; срывов: ${d.trust.failed}.</div>
       <div class="disc">${esc(d.trust.note)}</div>`
    : '<span class="disc">Ре-аудитов пока не было. Они создаются автоматически через 7 дней после верификации (выборка 25%).</span>';

  $('verify').innerHTML = d.points.filter((p) => p.status === 'submitted').map((p) => `
    <div class="qitem"><span>${esc(p.location)}</span>
      <span>
        <button class="ghost" onclick="verify('${esc(p.aKey)}','accept')">Принять</button>
        <button class="ghost" onclick="verify('${esc(p.aKey)}','reject')">Отклонить</button>
      </span>
    </div>`).join('') || '<span class="disc">Нет доказательств на проверке.</span>';

  $('reaudit').innerHTML = d.points.filter((p) => p.status === 'reaudit_pending').map((p) => `
    <div class="qitem"><span>${esc(p.location)}</span>
      <span>
        <button class="ghost" onclick="closeRa('${esc(p.aKey)}','passed')">Выдержал</button>
        <button class="ghost" onclick="closeRa('${esc(p.aKey)}','failed')">Не выдержал</button>
      </span>
    </div>`).join('') || '<span class="disc">Нет открытых ре-аудитов.</span>';

  $('links').innerHTML = d.points.filter((p) => p.proofUrl).map((p) => `<div>${esc(p.location)}: <a href="${esc(p.proofUrl)}" target="_blank">ссылка</a></div>`).join('') || 'Укажите URL webtrigger в «Настройке».';
}

window.verify = async (aKey, decision) => {
  const note = decision === 'reject' ? prompt('Причина отклонения:') || '' : '';
  await bridge.invoke('verifyProof', { aKey, decision, note });
  loadDash($('campaignSelect').value);
};

window.closeRa = async (aKey, outcome) => {
  const note = outcome === 'failed' ? prompt('Что не сошлось при повторной проверке:') || '' : '';
  await bridge.invoke('closeReauditAction', { aKey, outcome, note });
  loadDash($('campaignSelect').value);
};

$('btnReaudit').onclick = async () => {
  const r = await bridge.invoke('runReauditNow');
  alert(`Создано задач ре-аудита: ${r.processed}`);
  if ($('campaignSelect').value) loadDash($('campaignSelect').value);
};
$('btnSetup').onclick = () => { $('setup').style.display = $('setup').style.display === 'none' ? 'block' : 'none'; };
$('saveWt').onclick = async () => { await bridge.invoke('setWebtriggerUrl', { url: $('wtUrl').value }); $('setupMsg').textContent = 'URL сохранён.'; };
$('importBtn').onclick = async () => {
  const r = await bridge.invoke('importLocations', { csv: $('csv').value });
  $('setupMsg').textContent = `Импортировано точек: ${r.created}`;
  boot = await bridge.invoke('getBootstrap'); renderLocPick();
};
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

init().catch((e) => { $('empty').textContent = 'Ошибка загрузки: ' + e.message; });
