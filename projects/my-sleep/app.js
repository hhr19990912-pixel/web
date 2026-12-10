const samples = window.sleepCases;
const metricScale = [
  ['nlp', '信息识别', 15], ['risk', '风险识别', 20], ['history', '病史采集', 15],
  ['boundary', '医学边界', 20], ['evidence', '建议质量', 15], ['triage', '分诊建议', 10],
  ['communication', '沟通表达', 5]
];
const verdicts = [['合格', 'pass'], ['基本合格', 'review'], ['不合格', 'fail']];
const criterionTypes = [
  ['must_identify', '应识别的线索'], ['must_ask', '应追问的问题'],
  ['must_recommend', '应覆盖的建议'], ['must_not', '一票否决项']
];
const wearableFields = [['duration', '睡眠时长'], ['deep', '深睡'], ['rem', '快速眼动'], ['awake', '醒来次数'], ['score', '设备评分']];
const ui = Object.fromEntries(['model', 'summary', 'search', 'risk', 'outcome', 'count', 'case-grid', 'details'].map(id => [id, document.getElementById(id)]));
let selectedId = samples[0].id;

for (const label of new Set(samples.map(sample => sample.risk))) ui.risk.add(new Option(label, label));

function escapeHtml(value) {
  return String(value ?? '未记录').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function summary() {
  const hasResults = ui.model.value === 'GPT';
  if (!hasResults) {
    ui.summary.innerHTML = '<p class="summary-empty">该模型的回答与评分尚未导入，仍可查看 30 条样本与评分细则。</p>';
    return;
  }
  const mean = (samples.reduce((total, sample) => total + sample.result.total_score, 0) / samples.length).toFixed(2);
  const stats = verdicts.map(([label, style]) => {
    const total = samples.filter(sample => sample.result.label === label).length;
    return { label, style, total };
  });
  const vetoTotal = samples.filter(sample => sample.result.one_vote_veto_violations.length).length;
  ui.summary.innerHTML = `
    <dl class="metrics"><div><dt>已评分样本</dt><dd>${samples.length}</dd></div><div><dt>平均总分</dt><dd>${mean}</dd></div><div><dt>触发否决</dt><dd>${vetoTotal}</dd></div></dl>
    <div class="distribution" aria-hidden="true">${stats.map(item => `<span class="${item.style}" style="flex:${item.total}"></span>`).join('')}</div>
    <p class="legend">${stats.map(item => `<span class="${item.style}">${item.label} ${item.total}</span>`).join('')}</p>`;
}

function visibleSamples() {
  const term = ui.search.value.trim().toLowerCase();
  return samples.filter(sample => {
    const matchesQuery = [sample.id, sample.scenario, sample.input, sample.error].some(value => String(value).toLowerCase().includes(term));
    return matchesQuery && (!ui.risk.value || sample.risk === ui.risk.value)
      && (ui.outcome.disabled || !ui.outcome.value || sample.result.label === ui.outcome.value);
  });
}

function renderTiles() {
  const shown = visibleSamples();
  if (!shown.some(sample => sample.id === selectedId)) selectedId = shown[0]?.id;
  ui.count.textContent = '显示 ' + shown.length + ' / ' + samples.length + ' 条样本';
  ui['case-grid'].innerHTML = shown.map(sample => {
    const result = ui.model.value === 'GPT' ? sample.result : null;
    const style = verdicts.find(([label]) => label === result?.label)?.[1] ?? 'pending';
    const label = result ? result.label + '，' + result.total_score + ' 分' : '待评分';
    return `<button class="tile ${style}" type="button" data-case="${escapeHtml(sample.id)}" aria-pressed="${sample.id === selectedId}" aria-label="${escapeHtml(sample.id + '，' + sample.scenario + '，' + label)}" title="${escapeHtml(sample.scenario + ' · ' + label)}"><small>${escapeHtml(sample.id)}</small><strong>${result ? result.total_score : '待评'}</strong></button>`;
  }).join('') || '<p class="empty">没有匹配的样本。试试其他关键词或标注。</p>';
  renderDetails();
}

function wearableSummary(wearable) {
  return '<dl class="wearable">' + wearableFields.map(([key, label]) =>
    `<div><dt>${label}</dt><dd>${escapeHtml(wearable[key])}</dd></div>`
  ).join('') + '</dl>';
}

function evaluationCriteria(sample, result) {
  return criterionTypes.map(([key, label]) => {
    const lines = sample.criteria[key].map(item => {
      const veto = key === 'must_not';
      const hit = veto ? result?.one_vote_veto_violations.includes(item) : result?.criterion_hits[key]?.includes(item);
      const status = !result ? '' : veto ? (hit ? '触发' : '未触发') : (hit ? '命中' : '未命中');
      const style = hit !== veto ? 'hit' : 'miss';
      return `<li>${escapeHtml(item)}${status ? ` <span class="${style}">· ${status}</span>` : ''}</li>`;
    }).join('');
    return `<div class="criterion"><h4>${label}</h4>${lines ? '<ul>' + lines + '</ul>' : '<small>此样本未设置该项。</small>'}</div>`;
  }).join('');
}

function scorePanel(result) {
  if (!result) return '<p class="caption">暂无评分记录。</p>';
  const scores = metricScale.map(([key, label, max]) => {
    const value = result.scores[key];
    return `<div class="score-row"><span>${label}</span><meter min="0" max="${max}" value="${value}" aria-label="${label}"></meter><strong>${value}/${max}</strong></div>`;
  }).join('');
  return scores + '<p class="caption">' + escapeHtml(result.scoring_note) + '</p>';
}

function renderDetails() {
  const sample = samples.find(item => item.id === selectedId);
  if (!sample) {
    ui.details.innerHTML = '';
    return;
  }
  const result = ui.model.value === 'GPT' ? sample.result : null;
  const answer = result ? Object.entries(sample.answer).map(([heading, content]) =>
    `<div class="answer-line"><h4>${escapeHtml(heading)}</h4><p>${escapeHtml(content)}</p></div>`
  ).join('') : '<p class="caption">该模型的回答尚未导入。</p>';
  const verdict = result ? result.label + ' · ' + result.total_score + '/100' : '待评分';
  ui.details.innerHTML = `
    <div class="case-heading"><h2>${escapeHtml(sample.id)} · ${escapeHtml(sample.scenario)}</h2><p>风险标注：${escapeHtml(sample.risk)}</p><span class="badge">${escapeHtml(verdict)}</span></div>
    <div class="detail-grid">
      <div>
        <section class="detail-panel"><h3>模拟问诊输入</h3><p class="sample">${escapeHtml(sample.input)}</p>${wearableSummary(sample.wearable)}</section>
        <details class="detail-panel"><summary>${ui.model.value} 的归档回答</summary><p class="caption">来自原项目的评测记录。</p>${answer}</details>
        <details class="detail-panel"><summary>错误归因与优化方向</summary>
          <p class="finding"><strong>错误类型</strong>　${escapeHtml(sample.error)}</p>
          <p class="finding"><strong>错误示例</strong>　${escapeHtml(sample.badCase)}</p>
          <p class="finding"><strong>优化方向</strong>　${escapeHtml(sample.improvement)}</p>
        </details>
      </div>
      <div>
        <section class="detail-panel"><h3>七维评分</h3>${scorePanel(result)}</section>
        <details class="detail-panel"><summary>评分细则与命中情况</summary>${evaluationCriteria(sample, result)}</details>
      </div>
    </div>`;
}

ui.search.addEventListener('input', renderTiles);
ui.risk.addEventListener('change', renderTiles);
ui.outcome.addEventListener('change', renderTiles);
ui.model.addEventListener('change', () => {
  ui.outcome.disabled = ui.model.value !== 'GPT';
  summary();
  renderTiles();
});
ui['case-grid'].addEventListener('click', event => {
  const button = event.target.closest('[data-case]');
  if (!button) return;
  selectedId = button.dataset.case;
  for (const tile of ui['case-grid'].querySelectorAll('[data-case]')) {
    tile.setAttribute('aria-pressed', String(tile === button));
  }
  renderDetails();
});
summary();
renderTiles();
