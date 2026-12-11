const tasks = [
  { id: 'interview', kind: '招聘', title: '确认数据产品经理二面', details: '候选人许遥 · 面试官穆言', reason: '原时段与部门例会冲突，建议改为明天 15:30。' },
  { id: 'feedback', kind: '招聘', title: '补齐前端面试反馈', details: '候选人齐初 · 面试官周简', reason: '面试结束已超过 24 小时，待确认提醒草稿。' },
  { id: 'reactivate', kind: '招聘', title: '复联人才库里的前端候选人', details: '候选人段宁 · 人才储备', reason: '具备 React、性能优化与组件库经历，上次沟通已结束。' },
  { id: 'payroll', kind: '薪酬', title: '复核本月两条薪酬异动', details: '研发部 · 1 笔调薪、1 笔入职折算', reason: '两条记录与上月不同，核对后再标记完成。' },
  { id: 'onboarding', kind: '培训', title: '确认新人信息安全培训安排', details: '产品部及研发部 · 3 人', reason: '其中 1 人未完成，建议合并到本周五答疑。' }
];
const candidates = [
  { name: '许遥', role: '数据产品经理', stage: '二面', pay: [23, 27], skills: ['指标治理', '用户研究'], note: '完成数仓指标整合与产品落地，二面可追问口径冲突的处理方式。' },
  { name: '宋弈', role: '数据产品经理', stage: '初筛', pay: null, skills: ['SQL', '业务分析'], note: '材料涵盖经营分析和报表建设，期望薪资尚未登记。' },
  { name: '林意', role: '数据产品经理', stage: '人才储备', pay: [30, 33], skills: ['增长实验', '指标治理'], note: '具备实验平台经历，适合补充核对岗位预算和意向。' },
  { name: '段宁', role: '前端工程师', stage: '人才储备', pay: [21, 25], skills: ['React', '性能优化', '组件库'], note: '过往记录已有组件库维护与页面性能优化的具体案例。' },
  { name: '齐初', role: '前端工程师', stage: '一面', pay: [20, 23], skills: ['TypeScript', '自动化测试'], note: '已结束一面，等待面试官提交反馈。' },
  { name: '姚辛', role: '客户成功顾问', stage: '待入职', pay: [16, 18], skills: ['客户培训', '产品实施'], note: '已确认入职日期，待安排导师和产品培训。' }
];
const jobs = [
  { role: '数据产品经理', team: '产品部', budget: [22, 28], openings: 1, experience: '数据产品设计、指标治理、跨团队协作' },
  { role: '前端工程师', team: '研发部', budget: [19, 26], openings: 2, experience: 'React、组件库和性能优化' }
];
const assistants = ['面试提醒', '人才匹配', '薪酬异动复核'];
const skills = [
  { id: 'salary', label: '核对候选人薪资与岗位预算', icon: '薪酬' },
  { id: 'match', label: '从人才库找前端储备', icon: '招聘' },
  { id: 'feedback', label: '查找待补面试反馈', icon: '面试' }
];
const views = ['desk', 'reviews', 'talent', 'assistant', 'ops'];
const statuses = { approved: '已确认', returned: '已退回' };
const storageKey = 'hehaoran-pally-demo-v1';
const view = document.querySelector('#view');
const screen = document.querySelector('#screen');
const dialog = document.querySelector('#record');
let state = readState();
let reviewFilter = 'pending';
let operationsView = 'recruiting';
const historyEntries = [];

function readState() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    const decisions = Object.fromEntries(tasks.filter(task => ['approved', 'returned'].includes(value?.decisions?.[task.id])).map(task => [task.id, value.decisions[task.id]]));
    const enabled = Object.fromEntries(assistants.map(name => [name, value?.enabled?.[name] !== false]));
    return { decisions, enabled };
  } catch {
    return { decisions: {}, enabled: Object.fromEntries(assistants.map(name => [name, true])) };
  }
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    announce('此浏览器暂时无法保存，操作仅在本次页面有效。');
  }
}

function announce(message) {
  document.querySelector('#notice').textContent = message;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
}

function salary(range) {
  return range ? range.map(amount => (amount * 1000).toLocaleString('zh-CN')).join('–') + ' 元/月' : '未登记';
}

function currentView() {
  const hash = location.hash.slice(1);
  return views.includes(hash) ? hash : 'desk';
}

function pendingTasks() {
  return tasks.filter(task => !state.decisions[task.id]);
}

function taskRow(task, mode) {
  const { id, kind, title, details, reason } = task;
  const decision = state.decisions[id];
  const controls = mode === 'reviews' && !decision
    ? '<div class="actions"><button type="button" class="primary" data-task="' + id + '" data-decision="approved">确认</button><button type="button" data-task="' + id + '" data-decision="returned">退回</button></div>'
    : '<span class="flag' + (decision === 'returned' ? ' warm' : '') + '">' + (statuses[decision] || kind) + '</span>';
  return '<article class="row" data-kind="' + kind + '"><span class="stripe" aria-hidden="true"></span><div><h3 tabindex="-1">' + title + '</h3><small>' + details + '</small><p>' + reason + '</p></div>' + controls + '</article>';
}

function title(heading, note) {
  return '<div class="page-title"><h1>' + heading + '</h1><p>' + note + '</p></div>';
}

function desk() {
  const pending = pendingTasks();
  return `
    <section class="desk-head" aria-labelledby="overview-heading">
      <div class="page-title"><span class="workspace-name">栖桥科技 · 示例团队</span><h1 id="overview-heading">工作总览</h1><p>给 HR 处理招聘和人事待办。先打开审批收件箱，试着确认或退回一项面试安排。</p></div>
      <dl class="desk-metrics"><div><dt>待确认</dt><dd>${pending.length}</dd></div><div><dt>人才档案</dt><dd>${candidates.length}</dd></div><div><dt>招聘岗位</dt><dd>${jobs.length}</dd></div></dl>
    </section>
    <div class="desk-grid">
      <section class="panel" aria-labelledby="priorities">
        <header class="panel-head"><h2 id="priorities">优先处理</h2><a href="#reviews">打开审批收件箱 →</a></header>
        ${pending.length ? pending.slice(0, 3).map(task => taskRow(task, 'desk')).join('') : '<p class="empty">待确认事项已处理完毕。</p>'}
      </section>
      <div>
        <section class="panel" aria-labelledby="daily-title"><header class="panel-head"><h2 id="daily-title">今日日程</h2><span class="flag">示例</span></header>
          <div class="panel-body"><ul class="daily">
            <li><time datetime="10:00">10:00</time><div>前端面试复盘<small>研发部 · 收集补充反馈</small></div></li>
            <li><time datetime="14:30">14:30</time><div>月度核薪对账<small>人事与财务 · 确认异动</small></div></li>
            <li><time datetime="16:00">16:00</time><div>新人培训答疑<small>产品部、研发部</small></div></li>
          </ul></div>
        </section>
        <section class="panel separate" aria-labelledby="ask-title"><header class="panel-head"><h2 id="ask-title">快速查询</h2></header>
          <div class="panel-body"><a class="action" href="#assistant">用 AI 助理核对岗位预算 →</a></div>
        </section>
      </div>
    </div>`;
}

function reviews() {
  const pending = pendingTasks();
  const processed = tasks.filter(task => state.decisions[task.id]);
  const entries = reviewFilter === 'pending' ? pending : processed;
  return title('审批收件箱', '查看建议、核对依据，再确认或退回。') + `
    <div class="filters" aria-label="按审批状态筛选">
      <button type="button" data-review="pending" aria-pressed="${reviewFilter === 'pending'}">待确认 ${pending.length}</button>
      <button type="button" data-review="processed" aria-pressed="${reviewFilter === 'processed'}">已处理 ${processed.length}</button>
    </div>
    <section class="panel" aria-label="审批记录">${entries.length ? entries.map(task => taskRow(task, 'reviews')).join('') : '<p class="empty">这个列表暂时为空。</p>'}</section>`;
}

function talent() {
  return title('人才库', '根据姓名、岗位与技能查找档案，或只看储备人选。') + `
    <div class="filters">
      <label class="search">搜索人才<input id="talent-query" type="search" placeholder="例如 React、数据产品经理"></label>
      <label>跟进状态<select id="talent-stage"><option value="">全部状态</option><option>人才储备</option><option>初筛</option><option>一面</option><option>二面</option><option>待入职</option></select></label>
    </div>
    <p class="muted" id="talent-count" role="status"></p>
    <div class="panel list-wrap separate">
      <table><thead><tr><th scope="col">姓名</th><th scope="col">岗位 / 技能</th><th scope="col">跟进状态</th><th scope="col">期望薪资</th></tr></thead><tbody id="talent-rows"></tbody></table>
    </div>`;
}

function filterTalent() {
  const query = document.querySelector('#talent-query').value.trim().toLowerCase();
  const stage = document.querySelector('#talent-stage').value;
  const rows = candidates.map((person, index) => ({ person, index })).filter(({ person }) =>
    (!stage || person.stage === stage) && [person.name, person.role, ...person.skills].join(' ').toLowerCase().includes(query)
  );
  document.querySelector('#talent-count').textContent = '共 ' + rows.length + ' 份档案';
  document.querySelector('#talent-rows').innerHTML = rows.map(({ person, index }) =>
    `<tr><td><button class="text-button" type="button" data-person="${index}">${person.name}</button></td><td>${person.role}<small class="muted">${person.skills.join(' · ')}</small></td><td><span class="flag">${person.stage}</span></td><td>${salary(person.pay)}</td></tr>`
  ).join('') || '<tr><td colspan="4">没有符合条件的档案。可以换一个关键词或状态。</td></tr>';
}

function showCandidate(index) {
  const person = candidates[index];
  document.querySelector('#dialog-title').textContent = person.name + ' · ' + person.role;
  document.querySelector('#dialog-body').innerHTML = `<p><strong>跟进状态</strong>　${person.stage}</p><p><strong>期望薪资</strong>　${salary(person.pay)}</p><p><strong>技能</strong>　${person.skills.join('、')}</p><p>${person.note}</p>`;
  dialog.showModal();
}

function assistant() {
  return title('AI 助理', '在示例档案中查询预算、人才和面试反馈。回答由本地规则生成。') + `
    <div class="assistant-grid">
      <section class="panel" aria-labelledby="conversation-title"><header class="panel-head"><h2 id="conversation-title">工作对话</h2><span class="flag">离线演示</span></header>
        <div class="assistant-body"><div class="chat-log" id="chat-log" role="log"></div>
          <form class="prompt-form" id="prompt-form"><label class="sr-only" for="prompt">输入问题</label><input id="prompt" required maxlength="120" placeholder="例如 数据产品经理的薪资有没有超预算？"><button type="submit" class="primary">查询</button></form>
        </div>
      </section>
      <aside>
        <section class="panel" aria-labelledby="skills-title"><header class="panel-head"><h2 id="skills-title">可试用的技能</h2></header><div class="panel-body skill-list">${skills.map(skill => `<button type="button" data-skill="${skill.id}"><span class="flag">${skill.icon}</span> ${skill.label}</button>`).join('')}</div></section>
        <section class="panel separate" aria-labelledby="automation-title"><header class="panel-head"><h2 id="automation-title">助理配置</h2><span id="enabled-count" class="flag"></span></header>
          <div class="panel-body settings">${assistants.map((name, index) => `<label><input type="checkbox" data-setting="${index}" ${state.enabled[name] ? 'checked' : ''}> ${name}</label>`).join('')}<p class="muted">仅保存演示设置。</p></div>
        </section>
      </aside>
    </div>`;
}

function updateEnabledCount() {
  document.querySelector('#enabled-count').textContent = Object.values(state.enabled).filter(Boolean).length + ' 项已启用';
}

function salaryResponse(job) {
  const rows = candidates.filter(person => person.role === job.role).map(person => {
    const result = !person.pay ? '待补录' : person.pay[1] > job.budget[1] ? '上限超预算' : person.pay[0] < job.budget[0] ? '下限低于预算' : '区间内';
    return `<tr><td>${person.name}</td><td>${salary(person.pay)}</td><td>${result}</td></tr>`;
  });
  return `<h3>${job.role} · 预算核对</h3><p>岗位预算 ${salary(job.budget)}。来源为岗位需求和候选人薪资记录。</p><div class="list-wrap"><table class="compact"><thead><tr><th scope="col">候选人</th><th scope="col">期望薪资</th><th scope="col">结果</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function answerFor(question, skill) {
  if (skill === 'salary' || /薪资|工资|预算|薪酬/.test(question)) {
    const job = jobs.find(item => question.includes(item.role)) || jobs[0];
    return salaryResponse(job);
  }
  if (skill === 'feedback' || /面试|反馈|催/.test(question)) {
    const result = statuses[state.decisions.feedback];
    return `<h3>面试反馈</h3><p>齐初的一面记录缺少反馈。相关提醒当前状态为${result || '待确认'}。</p><div class="actions"><a href="#reviews">查看审批收件箱</a></div>`;
  }
  if (skill === 'match' || /储备|匹配|翻库|人才|前端/.test(question)) {
    const person = candidates.find(item => item.role === '前端工程师' && item.stage === '人才储备');
    return `<h3>前端岗位 · 储备人才</h3><p>${person.name}具备${person.skills.join('、')}经历。建议先确认求职意向。</p><div class="actions"><button type="button" data-person="${candidates.indexOf(person)}">查看来源档案</button><a href="#reviews">打开审批记录</a></div>`;
  }
  return '<p>当前示例支持岗位预算、前端人才匹配与面试反馈。试试右侧的示例问题。</p>';
}

function renderChat() {
  document.querySelector('#chat-log').innerHTML = historyEntries.map(entry =>
    '<div class="message question">' + escapeHtml(entry.question) + '</div><div class="message">' + entry.answer + '</div>'
  ).join('');
}

function ask(question, skill = '') {
  if (!question) return;
  historyEntries.push({ question, answer: answerFor(question, skill) });
  renderChat();
}

function operations() {
  const isRecruiting = operationsView === 'recruiting';
  const left = isRecruiting
    ? jobs.map(job => `<article class="ops-card"><h3>${job.role} <span class="flag">缺 ${job.openings} 人</span></h3><p>${job.team} · ${salary(job.budget)}</p><p>${job.experience}</p></article>`).join('')
    : '<article class="ops-card"><h3>在册与试用期</h3><p>栖桥科技示例团队 · 24 人 · 3 人处于试用期</p></article><article class="ops-card"><h3>薪酬台账</h3><p>本月有 2 笔异动，分别来自入职折算和调薪。</p></article><article class="ops-card"><h3>培训与绩效</h3><p>3 人参与入职培训，6 份季度目标待回顾。</p></article>';
  const right = isRecruiting
    ? '<p>数据产品经理 · 二面排期</p><p>前端工程师 · 一面反馈</p><div class="actions separate"><a class="action" href="#talent">查看人才档案</a></div>'
    : '<p>先核对薪酬与培训建议，再在审批收件箱确认。</p><div class="actions separate"><a class="action" href="#reviews">查看待审批事项</a></div>';
  return title('人事运营', '查看招聘岗位、员工事务与对应的后续动作。') + `
    <div class="filters" aria-label="选择人事模块">
      <button type="button" data-ops="recruiting" aria-pressed="${isRecruiting}">招聘与面试</button>
      <button type="button" data-ops="people" aria-pressed="${!isRecruiting}">员工与培训</button>
    </div>
    <div class="ops-grid">
      <section class="panel" aria-labelledby="ops-items"><header class="panel-head"><h2 id="ops-items">${isRecruiting ? '招聘岗位' : '员工事务'}</h2></header>${left}</section>
      <section class="panel" aria-labelledby="ops-follow"><header class="panel-head"><h2 id="ops-follow">跟进路径</h2></header><div class="panel-body">${right}</div></section>
    </div>`;
}

function render() {
  const active = currentView();
  const pages = { desk, reviews, talent, assistant, ops: operations };
  view.innerHTML = pages[active]();
  for (const link of document.querySelectorAll('.nav-inner a')) {
    if (link.hash === '#' + active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.querySelector('#nav-count').textContent = pendingTasks().length;
  if (active === 'talent') filterTalent();
  if (active === 'assistant') {
    renderChat();
    updateEnabledCount();
  }
}

view.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { review, task, decision, person, skill, ops } = button.dataset;
  if (review) {
    reviewFilter = review;
    render();
    view.querySelector('[data-review="' + review + '"]').focus();
  }
  if (task && statuses[decision] && !state.decisions[task]) {
    state.decisions[task] = decision;
    announce('事项' + statuses[decision] + '。');
    persist();
    render();
    (view.querySelector('[data-task]') || view.querySelector('[data-review="pending"]')).focus();
  }
  if (person !== undefined) showCandidate(Number(person));
  if (skill) ask(skills.find(item => item.id === skill).label, skill);
  if (ops) {
    operationsView = ops;
    render();
    view.querySelector('[data-ops="' + ops + '"]').focus();
  }
});

view.addEventListener('input', event => {
  if (event.target.id === 'talent-query') filterTalent();
});

view.addEventListener('change', event => {
  if (event.target.id === 'talent-stage') filterTalent();
  if (event.target.dataset.setting !== undefined) {
    state.enabled[assistants[Number(event.target.dataset.setting)]] = event.target.checked;
    announce('助理演示设置已更新。');
    persist();
    updateEnabledCount();
  }
});

view.addEventListener('submit', event => {
  if (event.target.id !== 'prompt-form') return;
  event.preventDefault();
  const input = document.querySelector('#prompt');
  ask(input.value.trim());
  input.value = '';
});

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  screen.focus();
  screen.scrollIntoView();
});

window.addEventListener('hashchange', () => {
  render();
  screen.focus();
  window.scrollTo(0, 0);
});
render();
