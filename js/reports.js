/* ---------------- Reports ---------------- */
const reportFilter = { from: iso(new Date()).slice(0,4)+'-01-01', to: iso(new Date()).slice(0,4)+'-12-31', status: '', chart: 'bar', measure: 'Bookings', group: 'Venue' };
let reportCharts = [];

function renderReports(main){
  const f = reportFilter;
  const rows = liveBookings().filter(b =>
    (f.status ? b.status===f.status : b.status!=='Cancelled') &&
    (b.start_date||'') >= f.from && (b.start_date||'') <= f.to);

  const table = (title, list, key) => {
    const groups = {};
    list.forEach(b=>{
      const g = groups[key(b)] || (groups[key(b)] = {n:0, covers:0, func:0, acc:0});
      g.n++; g.covers += Number(b.delegates)||0; g.func += functionRevenue(b); g.acc += accommRevenue(b);
    });
    const cur = list[0].currency || 'USD';
    return `<div class="card" style="overflow-x:auto; margin-bottom:16px; padding:14px 18px;">
      <h3>${esc(title)} (${esc(cur)})</h3>
      <table class="report-table"><thead><tr><th>${esc(title.replace('By ',''))}</th><th>Bookings</th><th>Covers</th><th>Function</th><th>Accommodation</th><th>Total</th></tr></thead>
      <tbody>${Object.keys(groups).sort().map(k=>{ const g=groups[k];
        return `<tr><td>${esc(k)}</td><td>${g.n}</td><td>${g.covers}</td><td>${money(g.func,cur)}</td><td>${money(g.acc,cur)}</td><td><b>${money(g.func+g.acc,cur)}</b></td></tr>`;
      }).join('')}</tbody></table></div>`;
  };

  // Currencies are never added together.
  const byCurrency = {};
  rows.forEach(b=> (byCurrency[b.currency||'USD'] = byCurrency[b.currency||'USD'] || []).push(b));
  const body = Object.keys(byCurrency).sort().map(c=>{
    const list = byCurrency[c];
    return table('By venue', list, b=>b.room||'No venue')
      + table('By month', list, b=>(b.start_date||'').slice(0,7))
      + table('By status', list, b=>b.status||'No status');
  }).join('');

  const select = (id, label, value, options) => `<label>${label} <select id="${id}">${options.map(([v,t])=>`<option value="${v}" ${value===v?'selected':''}>${t}</option>`).join('')}</select></label>`;
  // Revenue gets one chart per currency; bookings and covers are counted together.
  const chartSets = f.measure==='Revenue' ? Object.entries(byCurrency) : (rows.length ? [['', rows]] : []);
  const charts = rows.length ? `
    <div class="card" style="padding:14px 18px; margin-bottom:16px;">
      <div class="summary-controls">
        ${select('rChart','Chart',f.chart,[['bar','Bar'],['hbar','Horizontal bar'],['pie','Pie'],['doughnut','Doughnut'],['line','Line']])}
        ${select('rMeasure','Show',f.measure,[['Bookings','Bookings'],['Covers','Covers'],['Revenue','Revenue']])}
        ${select('rGroup','By',f.group,[['Venue','Venue'],['Month','Month'],['Status','Status']])}
      </div>
      ${chartSets.map(([c],i)=>`${c?`<h3>${esc(c)}</h3>`:''}<div style="position:relative; height:320px;"><canvas id="rCanvas${i}"></canvas></div>`).join('')}
    </div>` : '';

  main.innerHTML = `
    <div class="topbar"><div><h1>Reports</h1><div class="meta">Estimated revenue by booking start date · ${rows.length} booking(s)</div></div></div>
    <div class="summary-controls">
      <label>From <input type="date" id="rFrom" value="${f.from}"></label>
      <label>To <input type="date" id="rTo" value="${f.to}"></label>
      <label>Status <select id="rStatus">
        <option value="">All except cancelled</option>
        ${['Tentative','Confirmed','Completed','Cancelled'].map(s=>`<option ${f.status===s?'selected':''}>${s}</option>`).join('')}
      </select></label>
      <button class="btn secondary no-print" id="rPrint">Print / save as PDF</button>
    </div>
    ${charts}
    ${body || '<div class="card" style="padding:18px;">No bookings in this period.</div>'}`;

  const bind = (id, prop) => main.querySelector(id).onchange = e => { f[prop] = e.target.value; renderReports(main); };
  bind('#rFrom','from'); bind('#rTo','to'); bind('#rStatus','status');
  reportCharts.forEach(c=>c.destroy()); reportCharts = [];
  if(rows.length){
    bind('#rChart','chart'); bind('#rMeasure','measure'); bind('#rGroup','group');
    chartSets.forEach(([, list], i)=> drawReportChart(main.querySelector('#rCanvas'+i), list));
  }
  main.querySelector('#rPrint').onclick = () => window.print();
}

function drawReportChart(canvas, list){
  if(typeof Chart==='undefined'){ canvas.parentNode.textContent = 'Charts could not load. Check your internet connection.'; return; }
  const f = reportFilter;
  const key = { Venue: b=>b.room||'No venue', Month: b=>(b.start_date||'').slice(0,7), Status: b=>b.status||'No status' }[f.group];
  const value = { Bookings: ()=>1, Covers: b=>Number(b.delegates)||0, Revenue: b=>functionRevenue(b)+accommRevenue(b) }[f.measure];
  const totals = {};
  list.forEach(b=>{ totals[key(b)] = (totals[key(b)]||0) + value(b); });
  const labels = Object.keys(totals).sort();
  const round = f.chart==='pie' || f.chart==='doughnut';
  const colors = ['#0F5E5C','#C08A3E','#7A2E2E','#4A6FA5','#6B8F3C','#8A5A83','#D9C6A8','#4A3A30'];
  reportCharts.push(new Chart(canvas, {
    type: f.chart==='hbar' ? 'bar' : f.chart,
    data: { labels, datasets: [{ label: f.measure, data: labels.map(l=>totals[l]),
      backgroundColor: round ? labels.map((_,i)=>colors[i%colors.length]) : colors[0], borderColor: round ? '#fff' : colors[0] }] },
    options: { maintainAspectRatio:false, animation:false, indexAxis: f.chart==='hbar' ? 'y' : 'x',
      plugins: { legend: { display: round, position:'right' } },
      scales: round ? {} : { [f.chart==='hbar'?'x':'y']: { beginAtZero:true } } }
  }));
}
