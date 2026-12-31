/* ---------------- Reports ---------------- */
const reportFilter = { from: iso(new Date()).slice(0,4)+'-01-01', to: iso(new Date()).slice(0,4)+'-12-31', status: '' };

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
    ${body || '<div class="card" style="padding:18px;">No bookings in this period.</div>'}`;

  const bind = (id, prop) => main.querySelector(id).onchange = e => { f[prop] = e.target.value; renderReports(main); };
  bind('#rFrom','from'); bind('#rTo','to'); bind('#rStatus','status');
  main.querySelector('#rPrint').onclick = () => window.print();
}
