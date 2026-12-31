function render(){
  renderAuthGate();
  if(!state.loaded || !state.currentUser){
    document.getElementById('main').innerHTML=''; document.getElementById('nav').innerHTML=''; return;
  }
  renderNav();
  const main = document.getElementById('main');
  if(state.view==='dashboard') renderDashboard(main);
  else if(state.view==='board') renderBoard(main);
  else if(state.view==='approvals') renderApprovals(main);
  else if(state.view==='list') renderList(main);
  else if(state.view==='clients') renderClients(main);
  else if(state.view==='archive') renderArchive(main);
  else if(state.view==='activity') renderActivity(main);
  else if(state.view==='summary') renderSummary(main);
  else if(state.view==='reports') renderReports(main);
  else if(state.view==='settings') renderSettings(main);
}
function renderNav(){
  const nav = document.getElementById('nav');
  const pending = liveBookings().filter(b=>b.status==='Tentative').length;
  nav.innerHTML = NAV_ITEMS.map(it=>`<button data-view="${it.id}" class="${state.view===it.id?'active':''}"><span class="ic">${it.ic}</span>${it.label}${it.id==='approvals'&&pending?`<span class="nav-badge">${pending}</span>`:''}</button>`).join('');
  nav.querySelectorAll('button').forEach(btn=> btn.onclick = ()=>{ state.view = btn.dataset.view; render(); });
}
function renderAuthGate(){
  const gate = document.getElementById('authGate');
  const authedAs = document.getElementById('authedAs');
  if(!state.loaded){ return; }

  if(!sb){
    authedAs.style.display='none'; gate.style.display='flex';
    gate.innerHTML = `<div class="auth-card"><div class="mark">MONOMOTAPA</div><div class="sub">Almost there</div>
      <p style="font-size:13px; color:var(--ink-soft);">This copy isn't connected to a database yet. Open this file, find the <code>SUPABASE_URL</code> / <code>SUPABASE_ANON_KEY</code> lines near the top of the script, and paste in the values from your Supabase project's API settings — see SETUP_GUIDE.md.</p></div>`;
    return;
  }

  if(state.currentUser){
    if(state.needsPasswordSetup){
      authedAs.style.display='none'; gate.style.display='flex';
      gate.innerHTML = `
        <div class="auth-card">
          <div class="mark">MONOMOTAPA</div>
          <div class="sub">Welcome, ${esc(state.currentUser)} — let's set your password</div>
          <p style="font-size:13px; color:var(--ink-soft); margin-bottom:14px;">Choose a password you'll use to sign in from now on.</p>
          <label>New password</label><input type="password" id="newPw1" placeholder="At least 8 characters">
          <label style="margin-top:10px;">Confirm password</label><input type="password" id="newPw2" placeholder="Type it again">
          <div id="pwSetupError" style="color:#B3261E; font-size:12.5px; margin-top:8px;"></div>
          <button class="btn primary" id="setPwBtn" style="margin-top:14px; width:100%;">Set password &amp; continue</button>
        </div>`;
      document.getElementById('setPwBtn').onclick = async ()=>{
        const p1 = document.getElementById('newPw1').value;
        const p2 = document.getElementById('newPw2').value;
        const errBox = document.getElementById('pwSetupError');
        if(p1.length < 8){ errBox.textContent = 'Password must be at least 8 characters.'; return; }
        if(p1 !== p2){ errBox.textContent = "Passwords don't match."; return; }
        const btn = document.getElementById('setPwBtn'); btn.textContent = 'Saving…';
        const { error } = await sb.auth.updateUser({ password: p1 });
        if(error){ errBox.textContent = error.message; btn.textContent = 'Set password & continue'; return; }
        state.needsPasswordSetup = false;
        history.replaceState(null, '', window.location.pathname); // clean the invite token out of the URL
        render();
      };
      return;
    }
    gate.style.display='none'; gate.innerHTML='';
    authedAs.style.display='flex';
    authedAs.innerHTML = `<div class="who">Signed in as<br><b style="color:#fff;">${esc(state.currentUser)}</b></div><a href="#" class="signout-link" id="signOutBtn">Sign out</a>`;
    document.getElementById('signOutBtn').onclick = async (e)=>{ e.preventDefault(); await sb.auth.signOut(); state.currentUser=null; render(); };
    return;
  }
  authedAs.style.display='none'; gate.style.display='flex';
  gate.innerHTML = `
    <div>
      <div class="auth-card">
        <div class="mark">MONOMOTAPA</div>
        <div class="sub">Sign in to the shared booking register</div>
        <label>Email</label><input type="email" id="loginEmail" autocomplete="username">
        <label>Password</label><input type="password" id="loginPassword" autocomplete="current-password">
        <button class="btn primary" id="loginBtn">Sign in</button>
        <div id="loginError"></div>
      </div>
    </div>`;
  const attempt = async ()=>{
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    document.getElementById('loginError').innerHTML = '';
    const {error} = await sb.auth.signInWithPassword({email, password});
    if(error) document.getElementById('loginError').innerHTML = `<div class="auth-error">${esc(error.message)}</div>`;
    else await loadAll();
  };
  document.getElementById('loginBtn').onclick = attempt;
  document.getElementById('loginPassword').addEventListener('keydown', e=>{ if(e.key==='Enter') attempt(); });
}

/* ---------------- Dashboard ---------------- */
function renderDashboard(main){
  const today = new Date(); const ws = mondayOf(today);
  const active = liveBookings().filter(b=>b.status!=='Cancelled');
  const thisWeek = active.filter(b=>isInWeek(b, ws));
  const confirmed = active.filter(b=>b.status==='Confirmed');
  const tentative = active.filter(b=>b.status==='Tentative');
  const monthKey = iso(today).slice(0,7);
  const thisMonth = active.filter(b=> (b.start_date||'').slice(0,7)===monthKey );
  const revenue = thisMonth.reduce((s,b)=>s+functionRevenue(b)+accommRevenue(b),0);
  const delegatesMonth = thisMonth.reduce((s,b)=>s+(Number(b.delegates)||0),0);
  const upcoming = active.filter(b=>b.start_date >= iso(today)).sort((a,b)=>a.start_date.localeCompare(b.start_date)).slice(0,6);
  const utilRows = state.rooms.map(r=>{
    const inWeek = thisWeek.filter(b=>b.room===r.name);
    const pct = inWeek.length ? Math.min(100, Math.round(inWeek.reduce((s,b)=>s+((Number(b.delegates)||0)/r.capacity*100),0)/inWeek.length)) : 0;
    return `<div class="util-row"><span class="rn">${esc(r.name)}</span><div class="util-bar"><div style="width:${pct}%"></div></div><span class="util-pct">${pct}%</span></div>`;
  }).join('');
  main.innerHTML = `
    <div class="hero-banner">
      <img src="${IMAGES.dashboardHero}" alt="Monomotapa Hotel entrance">
      <div class="hero-banner-overlay">
        <div class="hero-eyebrow">Monomotapa Hotel</div>
        <div class="hero-title">Conference &amp; Banqueting</div>
      </div>
    </div>
    <div class="topbar"><div><h1>Dashboard</h1><div class="meta">${fmtDateLong(today)} · week of ${fmtDate(ws)}</div></div></div>
    <div class="kpis">
      <div class="card kpi"><div class="label">Total bookings</div><div class="value">${active.length}</div><div class="sub">all future &amp; past, excl. cancelled</div></div>
      <div class="card kpi"><div class="label">Confirmed</div><div class="value">${confirmed.length}</div><div class="sub">secured functions</div></div>
      <div class="card kpi"><div class="label">Tentative</div><div class="value">${tentative.length}</div><div class="sub">holds awaiting confirmation</div></div>
      <div class="card kpi"><div class="label">Delegates this month</div><div class="value">${delegatesMonth}</div><div class="sub">${today.toLocaleDateString('en-GB',{month:'long'})}</div></div>
      <div class="card kpi"><div class="label">Est. revenue this month</div><div class="value" style="font-size:20px;">${revenue.toLocaleString(undefined,{maximumFractionDigits:0})}</div><div class="sub">function + accommodation, mixed currency</div></div>
    </div>
    <div class="grid2">
      <div class="card">
        <div class="section-title">Upcoming functions <small>next 6</small></div>
        <ul class="plain">
          ${upcoming.length? upcoming.map(b=>`<li class="upcoming-item"><div><div class="who">${esc(b.client||'Untitled')} — ${esc(b.event_name||b.event_type)}</div><div class="when">${esc(b.room)} · ${b.start_date}${b.start_time? ' · '+b.start_time+'–'+b.end_time:''}</div></div><span class="badge ${b.status}">${b.status}</span></li>`).join('') : '<div class="empty-state">Nothing booked yet — add your first function.</div>'}
        </ul>
      </div>
      <div class="card">
        <div class="section-title">Room utilisation <small>this week, by delegates vs. capacity</small></div>
        <div style="padding:8px 0;">${utilRows}</div>
      </div>
    </div>`;
}

/* ---------------- Booking board ---------------- */
function renderBoard(main){
  const ws = state.weekStart;
  const days = [0,1,2,3,4,5,6].map(n=>addDays(ws,n));
  main.innerHTML = `
    <div class="topbar"><div><h1>Booking board</h1><div class="meta">Rooms across, days down — click a cell to book</div></div></div>
    <div class="board-controls">
      <button class="nav" id="prevWeek">&larr;</button><span class="weeklabel">${fmtDate(ws)} – ${fmtDate(addDays(ws,6))}</span><button class="nav" id="nextWeek">&rarr;</button>
      <button class="btn secondary" id="thisWeek" style="margin-left:8px;">This week</button>
      <button class="btn secondary" id="exportBoardXlsx">Export week to Excel</button>
    </div>
    <div class="board-wrap"><table class="board">
      <thead><tr><th>Date</th>${state.rooms.map(r=>`<th>${esc(r.name)}<span class="cap">cap. ${r.capacity}</span></th>`).join('')}</tr></thead>
      <tbody>
        ${days.map(d=>{
          const dISO = iso(d);
          return `<tr><td class="datecell">${d.getDate()} ${d.toLocaleDateString('en-GB',{month:'short'})}<span class="dow">${d.toLocaleDateString('en-GB',{weekday:'long'})}</span></td>
            ${state.rooms.map(r=>{
              const items = liveBookings().filter(b=>b.room===r.name && overlaps(b.start_date,b.end_date,dISO,dISO));
              const chips = items.map(b=>`<span class="chip ${b.status}" data-id="${b.id}">${esc(b.client||b.event_name||'Booking')}<span class="t">${b.start_time||''}${b.start_time?'–'+b.end_time:''} · ${b.delegates||0}p</span></span>`).join('');
              return `<td data-room="${esc(r.name)}" data-date="${dISO}">${chips}</td>`;
            }).join('')}</tr>`;
        }).join('')}
      </tbody>
    </table></div>`;
  document.getElementById('prevWeek').onclick=()=>{ state.weekStart = addDays(state.weekStart,-7); renderBoard(main); };
  document.getElementById('nextWeek').onclick=()=>{ state.weekStart = addDays(state.weekStart,7); renderBoard(main); };
  document.getElementById('thisWeek').onclick=()=>{ state.weekStart = mondayOf(new Date()); renderBoard(main); };
  document.getElementById('exportBoardXlsx').onclick = ()=>exportBoardExcel(days);
  main.querySelectorAll('td[data-room]').forEach(td=> td.addEventListener('click', (e)=>{ if(e.target.closest('.chip')) return; openBookingModal(null, {room: td.dataset.room, start_date: td.dataset.date, end_date: td.dataset.date}); }));
  main.querySelectorAll('.chip').forEach(chip=> chip.addEventListener('click', (e)=>{ e.stopPropagation(); openBookingModal(chip.dataset.id); }));
}

/* ---------------- Approvals ---------------- */
function renderApprovals(main){
  const pending = liveBookings().filter(b=>b.status==='Tentative').sort((a,b)=>a.start_date.localeCompare(b.start_date));
  main.innerHTML = `
    <div class="topbar"><div><h1>Approvals</h1><div class="meta">Tentative holds waiting to be confirmed or declined</div></div>
      ${pending.length? '<button class="btn secondary" id="exportApprovalsXlsx">Export to Excel</button>':''}
    </div>
    <div class="card">
      ${pending.length? pending.map(b=>{
        const conflicts = findConflicts(b);
        return `<div class="approval-item">
          <div class="details">
            <div class="who">${esc(b.client||'Untitled')} — ${esc(b.event_name||b.event_type)}</div>
            <div class="when">${esc(b.room)} · ${b.start_date}${b.start_time? ' · '+b.start_time+'–'+b.end_time:''} · ${b.delegates||0} delegates</div>
            ${conflicts.length? `<div class="when" style="color:var(--terracotta);">⚠ clashes with ${conflicts.map(c=>esc(c.client||c.event_name)).join(', ')}</div>`:''}
            ${reminderLine(b)}
          </div>
          <div class="approval-actions">
            <input type="text" id="by-${b.id}" value="${esc(state.currentUser||'')}">
            <button class="btn primary" data-approve="${b.id}">Confirm</button>
            <button class="btn ghost" data-decline="${b.id}">Decline</button>
          </div>
        </div>`;
      }).join('') : `<div class="empty-state"><div class="glyph">&#10003;</div>Nothing waiting on approval right now.</div>`}
    </div>`;
  main.querySelectorAll('[data-approve]').forEach(btn=>{
    btn.onclick = async ()=>{
      const id = btn.dataset.approve;
      const by = document.getElementById('by-'+id).value.trim() || 'Coordinator';
      await updateBooking(id, {status:'Confirmed', approved_by: by, approved_at: new Date().toISOString()});
      renderApprovals(main); renderNav();
    };
  });
  main.querySelectorAll('[data-decline]').forEach(btn=>{
    btn.onclick = async ()=>{ await updateBooking(btn.dataset.decline, {status:'Cancelled'}); renderApprovals(main); renderNav(); };
  });
  main.querySelectorAll('[data-remind]').forEach(a=>{
    a.onclick = async (e)=>{
      e.preventDefault();
      const b = state.bookings.find(x=>String(x.id)===a.dataset.remind); if(!b) return;
      const txt = reminderText(b);
      if(a.dataset.ch==='email'){
        window.location.href = `mailto:${b.email}?subject=${encodeURIComponent('Please confirm your booking at Monomotapa Hotel')}&body=${encodeURIComponent(txt)}`;
      } else {
        const n = waNumber(b.phone); if(!n){ alert('This phone number looks incomplete. Edit the booking and add the full number.'); return; }
        window.open(`https://wa.me/${n}?text=${encodeURIComponent(txt)}`,'_blank');
      }
      await markReminded(b, a.dataset.ch);
      renderApprovals(main);
    };
  });
  const exApprovalsBtn = document.getElementById('exportApprovalsXlsx');
  if(exApprovalsBtn) exApprovalsBtn.onclick = ()=>exportApprovalsExcel(pending);
}

/* ---------------- All bookings ---------------- */
function renderList(main){
  const f = state.filters;
  let rows = liveBookings().slice().sort((a,b)=> (a.start_date||'').localeCompare(b.start_date||''));
  if(f.status!=='All') rows = rows.filter(b=>b.status===f.status);
  if(f.room!=='All') rows = rows.filter(b=>b.room===f.room);
  if(f.type!=='All') rows = rows.filter(b=>b.event_type===f.type);
  if(f.search) rows = rows.filter(b=> (b.client+' '+b.event_name).toLowerCase().includes(f.search.toLowerCase()));
  const totalMatching = rows.length;
  const pageSize = state.listPageSize === 'all' ? totalMatching : Number(state.listPageSize);
  const totalPages = pageSize>0 ? Math.max(1, Math.ceil(totalMatching/pageSize)) : 1;
  if(state.listPage > totalPages) state.listPage = totalPages;
  if(state.listPage < 1) state.listPage = 1;
  const startIdx = pageSize>0 ? (state.listPage-1)*pageSize : 0;
  const pageRows = pageSize>0 ? rows.slice(startIdx, startIdx+pageSize) : rows;
  main.innerHTML = `
    <div class="topbar"><div><h1>All bookings</h1><div class="meta">${totalMatching? `Showing ${startIdx+1}–${Math.min(startIdx+pageRows.length, totalMatching)} of ${totalMatching}` : '0'} (${liveBookings().length} total)</div></div></div>
    <div class="toolbar">
      <input type="text" id="fSearch" placeholder="Search client or event…" value="${esc(f.search)}">
      <select id="fStatus"><option value="All">All statuses</option>${STATUSES.map(s=>`<option ${f.status===s?'selected':''}>${s}</option>`).join('')}</select>
      <select id="fRoom"><option value="All">All rooms</option>${state.rooms.map(r=>`<option ${f.room===r.name?'selected':''}>${esc(r.name)}</option>`).join('')}</select>
      <select id="fType"><option value="All">All event types</option>${EVENT_TYPES.map(t=>`<option ${f.type===t?'selected':''}>${t}</option>`).join('')}</select>
      <button class="btn secondary" id="exportXlsx">Export to Excel</button>
      <button class="btn secondary" id="downloadTemplateBtn">Download import template</button>
      <button class="btn secondary" id="importXlsxBtn">Import from Excel</button>
      <input type="file" id="importXlsxInput" accept=".xlsx,.xls" style="display:none;">
      <select id="pageSizeSel" title="Rows per page">
        ${[5,10,25,50,100].map(n=>`<option value="${n}" ${String(state.listPageSize)===String(n)?'selected':''}>${n} per page</option>`).join('')}
        <option value="all" ${state.listPageSize==='all'?'selected':''}>Show all</option>
      </select>
    </div>
    <div class="card" style="overflow-x:auto;">
      ${rows.length? `<table class="list">
        <thead><tr><th>ID</th><th>Client</th><th>Event</th><th>Type</th><th>Room</th><th>Status</th><th>Date</th><th>Time</th><th>Delegates</th><th>Capacity %</th><th>Payment</th><th></th></tr></thead>
        <tbody>
          ${pageRows.map(b=>{
            const conflicts = findConflicts(b);
            const util = roomCap(b.room)? Math.round((Number(b.delegates)||0)/roomCap(b.room)*100) : 0;
            return `<tr>
              <td style="font-family:'IBM Plex Mono',monospace; font-size:12px;">${displayId(b)}</td>
              <td>${esc(b.client)}</td><td>${esc(b.event_name)}</td><td>${esc(b.event_type)}</td><td>${esc(b.room)}</td>
              <td><span class="badge ${b.status}">${b.status}</span></td>
              <td>${b.start_date}${b.end_date && b.end_date!==b.start_date ? ' → '+b.end_date : ''}</td>
              <td>${b.start_time||''}${b.start_time? '–'+b.end_time : ''}</td>
              <td>${b.delegates||0}</td>
              <td>${conflicts.length? `<span class="conflict">${util}% ⚠ clash</span>` : util+'%'}</td>
              <td>${esc(b.payment_status||'')}</td>
              <td><button class="rowbtn" data-edit="${b.id}">Edit</button> <button class="rowbtn danger" data-del="${b.id}">Delete</button></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>` : `<div class="empty-state"><div class="glyph">&#9723;</div>No bookings match these filters yet.</div>`}
    </div>
    ${totalPages>1? `<div style="display:flex; align-items:center; justify-content:center; gap:10px; margin-top:14px;">
      <button class="btn secondary" id="pgFirst" ${state.listPage===1?'disabled':''}>&laquo; First</button>
      <button class="btn secondary" id="pgPrev" ${state.listPage===1?'disabled':''}>&larr; Prev</button>
      <span style="font-size:13px; color:var(--ink-soft);">Page ${state.listPage} of ${totalPages}</span>
      <button class="btn secondary" id="pgNext" ${state.listPage===totalPages?'disabled':''}>Next &rarr;</button>
      <button class="btn secondary" id="pgLast" ${state.listPage===totalPages?'disabled':''}>Last &raquo;</button>
    </div>` : ''}`;
  document.getElementById('pageSizeSel').onchange = e=>{
    state.listPageSize = e.target.value==='all' ? 'all' : Number(e.target.value);
    state.listPage = 1; renderList(main);
  };
  const pg = (id, fn)=>{ const el = document.getElementById(id); if(el) el.onclick = ()=>{ fn(); renderList(main); }; };
  pg('pgFirst', ()=> state.listPage = 1);
  pg('pgPrev',  ()=> state.listPage = Math.max(1, state.listPage-1));
  pg('pgNext',  ()=> state.listPage = state.listPage+1);
  pg('pgLast',  ()=> state.listPage = totalPages);
  document.getElementById('fSearch').oninput = e=>{ state.filters.search = e.target.value; state.listPage=1; renderList(main); };
  document.getElementById('fStatus').onchange = e=>{ state.filters.status = e.target.value; state.listPage=1; renderList(main); };
  document.getElementById('fRoom').onchange = e=>{ state.filters.room = e.target.value; state.listPage=1; renderList(main); };
  document.getElementById('fType').onchange = e=>{ state.filters.type = e.target.value; state.listPage=1; renderList(main); };
  document.getElementById('exportXlsx').onclick = exportBookingsExcel;
  document.getElementById('downloadTemplateBtn').onclick = downloadImportTemplate;
  document.getElementById('importXlsxBtn').onclick = ()=> document.getElementById('importXlsxInput').click();
  document.getElementById('importXlsxInput').onchange = async (e)=>{
    const file = e.target.files[0]; if(!file) return;
    document.getElementById('importXlsxBtn').textContent = 'Importing…';
    try{
      const {imported, skipped, unmatchedSummary, stoppedEarly} = await importBookingsFromFile(file);
      await logActivity('imported','booking',null,`${imported} booking(s) from ${file.name}`, stoppedEarly? 'Stopped early: '+stoppedEarly : null);
      let msg = stoppedEarly
        ? `Import stopped early after adding ${imported} booking(s) — something went wrong partway through: "${stoppedEarly}". This usually means the session timed out during a long import. Sign out, sign back in, and re-run the import — bookings already added won't be duplicated.`
        : `Import complete: ${imported} booking(s) added.`;
      const unmatchedEntries = Object.entries(unmatchedSummary||{});
      if(unmatchedEntries.length){
        const total = unmatchedEntries.reduce((s,[,c])=>s+c, 0);
        msg += `\n\n${total} row(s) were skipped because their venue didn't match a room in this system. Venues seen:\n`;
        msg += unmatchedEntries.sort((a,b)=>b[1]-a[1]).slice(0,15).map(([name,count])=>`  • ${name} (${count})`).join('\n');
        msg += `\n\nAdd these as rooms (or fix the spelling) and re-import if you want them included.`;
      }
      alert(msg);
    } catch(err){ alert('Could not import this file: '+err.message); }
    e.target.value = '';
    renderList(main);
  };
  main.querySelectorAll('[data-edit]').forEach(b=> b.onclick = ()=>openBookingModal(b.dataset.edit));
  main.querySelectorAll('[data-del]').forEach(b=> b.onclick = async ()=>{
    if(confirm('Delete this booking permanently?')){ await deleteBooking(b.dataset.del); renderList(main); }
  });
}

/* ---------------- Clients ---------------- */
function renderClients(main){
  const q = (state.clientFilters.search||'').toLowerCase();
  // Merge stored client records with any organisations only seen on bookings so far
  const known = new Map();
  state.clients.forEach(c=> known.set((c.name||'').toLowerCase(), {...c}));
  liveBookings().forEach(b=>{
    const key = (b.client||'').toLowerCase(); if(!key) return;
    if(!known.has(key)) known.set(key, {name:b.client, contact_person:b.contact_person, email:b.email, phone:b.phone});
  });
  let rows = Array.from(known.values()).sort((a,b)=>(a.name||'').localeCompare(b.name||''));
  if(q) rows = rows.filter(c=> (c.name+' '+(c.contact_person||'')+' '+(c.email||'')).toLowerCase().includes(q));
  main.innerHTML = `
    <div class="topbar"><div><h1>Clients</h1><div class="meta">${rows.length} organisation(s) on file</div></div></div>
    <div class="toolbar">
      <input type="text" id="cSearch" placeholder="Search client, contact or email…" value="${esc(state.clientFilters.search)}">
      <button class="btn primary" id="addClientBtn">+ Add client</button>
      <button class="btn secondary" id="exportClientsXlsx">Export to Excel</button>
      <button class="btn secondary" id="clientTemplateBtn">Download import template</button>
      <button class="btn secondary" id="importClientsBtn">Import from Excel</button>
      <input type="file" id="importClientsInput" accept=".xlsx,.xls" style="display:none;">
    </div>
    <div class="card" style="overflow-x:auto;">
      ${rows.length? `<table class="list">
        <thead><tr><th>Organisation</th><th>Contact person</th><th>Email</th><th>Cell</th><th>Bookings</th><th></th></tr></thead>
        <tbody>
          ${rows.map(c=>{
            const count = liveBookings().filter(b=>(b.client||'').toLowerCase()===(c.name||'').toLowerCase()).length;
            return `<tr>
              <td>${esc(c.name)}</td><td>${esc(c.contact_person||'')}</td><td>${esc(c.email||'')}</td><td>${esc(c.phone||'')}</td><td>${count}</td>
              <td><button class="rowbtn" data-edit-client="${esc(c.name)}">Edit</button> ${c.id? `<button class="rowbtn danger" data-del-client="${c.id}">Delete</button>`:''}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>` : `<div class="empty-state"><div class="glyph">&#9822;</div>No clients on file yet — add one, or create a booking to add it automatically.</div>`}
    </div>`;
  document.getElementById('cSearch').oninput = e=>{ state.clientFilters.search = e.target.value; renderClients(main); };
  document.getElementById('exportClientsXlsx').onclick = exportClientsExcel;
  document.getElementById('clientTemplateBtn').onclick = downloadClientTemplate;
  document.getElementById('importClientsBtn').onclick = ()=> document.getElementById('importClientsInput').click();
  document.getElementById('importClientsInput').onchange = async (e)=>{
    const file = e.target.files[0]; if(!file) return;
    const btn = document.getElementById('importClientsBtn'); btn.textContent = 'Importing…';
    try{
      const {imported, updated, skipped} = await importClientsFromFile(file);
      await logActivity('imported','client',null,`${imported} added, ${updated} updated`);
      alert(`Client import complete:\n  • ${imported} new client(s) added\n  • ${updated} existing client(s) updated\n${skipped? '  • '+skipped+' row(s) skipped (no organisation name)':''}`);
    } catch(err){ alert('Could not import this file: '+err.message); }
    btn.textContent = 'Import from Excel';
    e.target.value = '';
    renderClients(main);
  };
  document.getElementById('addClientBtn').onclick = ()=>openClientModal(null);
  main.querySelectorAll('[data-edit-client]').forEach(b=> b.onclick = ()=>{
    const c = known.get(b.dataset.editClient.toLowerCase());
    openClientModal(c);
  });
  main.querySelectorAll('[data-del-client]').forEach(b=> b.onclick = async ()=>{
    if(confirm('Remove this client record? (Existing bookings are not affected.)')){ await deleteClient(b.dataset.delClient); renderClients(main); }
  });
}
function openClientModal(client){
  const c = client || {name:'', contact_person:'', email:'', phone:'', notes:''};
  const overlay = document.createElement('div');
  overlay.className='overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-head"><h2>${client? 'Edit client':'Add client'}</h2><button id="closeClientModal">&times;</button></div>
      <div class="modal-body"><div class="formgrid">
        <div class="full"><label>Organisation</label><input id="ccName" value="${esc(c.name)}" ${client? 'readonly':''}></div>
        <div><label>Contact person</label><input id="ccContact" value="${esc(c.contact_person||'')}"></div>
        <div><label>Email</label><input type="email" id="ccEmail" value="${esc(c.email||'')}"></div>
        <div><label>Cell</label><input id="ccPhone" value="${esc(c.phone||'')}"></div>
        <div class="full"><label>Notes</label><textarea id="ccNotes">${esc(c.notes||'')}</textarea></div>
      </div></div>
      <div class="modal-foot"><div></div><div style="display:flex; gap:8px;"><button class="btn secondary" id="ccCancel">Cancel</button><button class="btn primary" id="ccSave">Save</button></div></div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('#closeClientModal').onclick = ()=>overlay.remove();
  overlay.querySelector('#ccCancel').onclick = ()=>overlay.remove();
  overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.remove(); });
  overlay.querySelector('#ccSave').onclick = async ()=>{
    const name = document.getElementById('ccName').value.trim();
    if(!name){ alert('Please add an organisation name.'); return; }
    await upsertClient({
      name, contact_person: document.getElementById('ccContact').value.trim(),
      email: document.getElementById('ccEmail').value.trim(), phone: document.getElementById('ccPhone').value.trim(),
      notes: document.getElementById('ccNotes').value.trim(),
    });
    overlay.remove();
    render();
  };
}

/* ---------------- Archive (deleted bookings, kept 30 days) ---------------- */
function renderArchive(main){
  const q = (state.archiveSearch||'').toLowerCase();
  let rows = archivedBookings().slice().sort((a,b)=> (b.deleted_at||'').localeCompare(a.deleted_at||''));
  if(q) rows = rows.filter(b=> ((b.client||'')+' '+(b.event_name||'')+' '+(b.room||'')).toLowerCase().includes(q));
  const daysLeft = b=>{
    const ms = new Date(b.deleted_at).getTime() + 30*24*60*60*1000 - Date.now();
    return Math.max(0, Math.ceil(ms/(24*60*60*1000)));
  };
  main.innerHTML = `
    <div class="topbar"><div><h1>Archive</h1><div class="meta">Deleted bookings are kept here for 30 days, then removed permanently</div></div></div>
    <div class="toolbar">
      <input type="text" id="arSearch" placeholder="Search archived bookings…" value="${esc(state.archiveSearch)}">
      ${rows.length? '<button class="btn secondary" id="exportArchiveXlsx">Export to Excel</button>':''}
    </div>
    <div class="card" style="overflow-x:auto;">
      ${rows.length? `<table class="list">
        <thead><tr><th>Client</th><th>Event</th><th>Room</th><th>Date</th><th>Deleted</th><th>By</th><th>Removed in</th><th></th></tr></thead>
        <tbody>${rows.map(b=>`<tr>
          <td>${esc(b.client||'')}</td><td>${esc(b.event_name||'')}</td><td>${esc(b.room||'')}</td>
          <td>${b.start_date||''}</td>
          <td>${(b.deleted_at||'').slice(0,10)}</td>
          <td>${esc(b.deleted_by||'')}</td>
          <td>${daysLeft(b)} day(s)</td>
          <td><button class="rowbtn" data-restore="${b.id}">Restore</button></td>
        </tr>`).join('')}</tbody>
      </table>` : `<div class="empty-state"><div class="glyph">&#9851;</div>Nothing in the archive.</div>`}
    </div>`;
  document.getElementById('arSearch').oninput = e=>{ state.archiveSearch = e.target.value; renderArchive(main); };
  const exBtn = document.getElementById('exportArchiveXlsx');
  if(exBtn) exBtn.onclick = ()=>{
    const data = rows.map(b=>({'Client':b.client,'Event':b.event_name,'Room':b.room,'Date':b.start_date,
      'Deleted At':b.deleted_at,'Deleted By':b.deleted_by,'Days Until Removal':daysLeft(b)}));
    const ws = XLSX.utils.json_to_sheet(data); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ARCHIVE');
    XLSX.writeFile(wb, 'Monomotapa_Archive_'+iso(new Date())+'.xlsx');
  };
  main.querySelectorAll('[data-restore]').forEach(btn=> btn.onclick = async ()=>{
    await restoreBooking(btn.dataset.restore);
    render();
  });
}

/* ---------------- Activity log ---------------- */
function renderActivity(main){
  const q = (state.activitySearch||'').toLowerCase();
  let rows = state.activityLog.slice();
  if(q) rows = rows.filter(r=> ((r.actor_name||'')+' '+(r.actor_email||'')+' '+(r.action||'')+' '+(r.entity_label||'')+' '+(r.details||'')).toLowerCase().includes(q));
  const fmt = ts=>{ if(!ts) return ''; const d=new Date(ts); return d.toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}); };
  const actionColor = a=> a==='deleted'? '#B3261E' : a==='created'? '#1E7A43' : a==='confirmed'? '#1E5F8A' : 'var(--ink-soft)';
  main.innerHTML = `
    <div class="topbar"><div><h1>Activity log</h1><div class="meta">Who did what, and when — ${state.activityLog.length} recent entries</div></div></div>
    <div class="toolbar">
      <input type="text" id="acSearch" placeholder="Search by person, action or booking…" value="${esc(state.activitySearch||'')}">
      ${rows.length? '<button class="btn secondary" id="exportActivityXlsx">Export to Excel</button>':''}
    </div>
    <div class="card" style="overflow-x:auto;">
      ${rows.length? `<table class="list">
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>What</th><th>Details</th></tr></thead>
        <tbody>${rows.slice(0,300).map(r=>`<tr>
          <td style="white-space:nowrap;">${fmt(r.created_at)}</td>
          <td>${esc(r.actor_name||r.actor_email||'—')}</td>
          <td style="color:${actionColor(r.action)}; font-weight:600;">${esc(r.action||'')}</td>
          <td>${esc(r.entity_label||r.entity_type||'')}</td>
          <td style="font-size:12px; color:var(--slate);">${esc(r.details||'')}</td>
        </tr>`).join('')}</tbody>
      </table>` : `<div class="empty-state"><div class="glyph">&#9998;</div>No activity recorded yet.</div>`}
    </div>`;
  document.getElementById('acSearch').oninput = e=>{ state.activitySearch = e.target.value; renderActivity(main); };
  const exBtn = document.getElementById('exportActivityXlsx');
  if(exBtn) exBtn.onclick = ()=>{
    const data = rows.map(r=>({'When':r.created_at,'Who':r.actor_name||r.actor_email||'','Email':r.actor_email||'',
      'Action':r.action,'Entity Type':r.entity_type,'What':r.entity_label||'','Details':r.details||''}));
    const ws = XLSX.utils.json_to_sheet(data); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ACTIVITY LOG');
    XLSX.writeFile(wb, 'Monomotapa_ActivityLog_'+iso(new Date())+'.xlsx');
  };
}

/* ---------------- Weekly summary ---------------- */
function renderSummary(main){
  const ws = state.summaryWeekStart;
  const rows = liveBookings().filter(b=>b.status!=='Cancelled' && isInWeek(b, ws)).sort((a,b)=>a.start_date.localeCompare(b.start_date));
  const totalCovers = rows.reduce((s,b)=>s+(Number(b.delegates)||0),0);
  const totalFuncRev = rows.reduce((s,b)=>s+functionRevenue(b),0);
  const totalAccRev = rows.reduce((s,b)=>s+accommRevenue(b),0);
  main.innerHTML = `
    <div class="topbar"><div><h1>Weekly summary</h1><div class="meta">Banqueting &amp; conference functions, by week</div></div></div>
    <div class="summary-controls">
      <div style="display:flex; align-items:center; gap:8px;"><button class="nav" id="pw">&larr;</button><span class="weeklabel">${fmtDate(ws)} – ${fmtDate(addDays(ws,6))}</span><button class="nav" id="nw">&rarr;</button></div>
      <button class="btn secondary" id="tw">This week</button>
      <button class="btn secondary no-print" id="exportSummaryXlsx" ${rows.length? '':'disabled'}>Export to Excel</button>
      <button class="btn secondary no-print" id="printSummary">Print / save as PDF</button>
    </div>
    <div class="card" style="overflow-x:auto;">
      ${rows.length? `<table class="list">
        <thead><tr><th>Name</th><th>Type</th><th>Covers</th><th>Venue</th><th>Time</th><th>Rate (actual/standard)</th><th>Discounted rate</th><th>Function revenue</th><th>Accomm. rate</th><th>Nights</th><th>Accomm. delegates</th><th>Accomm. revenue</th><th>Payment status</th></tr></thead>
        <tbody>
          ${rows.map(b=>`<tr>
            <td>${esc(b.client)}</td><td>${esc(b.event_type)}</td><td>${b.delegates||0}</td><td>${esc(b.room)}</td>
            <td>${b.start_time||''}${b.start_time? '–'+b.end_time:''}</td><td>${money(b.function_rate,b.currency)}</td>
            <td>${b.discounted_rate? money(b.discounted_rate,b.currency) : '—'}</td>
            <td>${money(functionRevenue(b),b.currency)}</td><td>${money(b.accommodation_rate,b.currency)}</td>
            <td>${b.nights||0}</td><td>${b.accommodation_delegates||0}</td><td>${money(accommRevenue(b),b.currency)}</td>
            <td>${esc(b.payment_status||'')}</td>
          </tr>`).join('')}
        </tbody>
      </table>
      <div class="totals-strip"><span>Functions: <b>${rows.length}</b></span><span>Total covers: <b>${totalCovers}</b></span><span>Function revenue: <b>${totalFuncRev.toLocaleString()}</b></span><span>Accommodation revenue: <b>${totalAccRev.toLocaleString()}</b></span></div>
      ` : `<div class="empty-state"><div class="glyph">&#9723;</div>No functions booked for this week.</div>`}
    </div>`;
  document.getElementById('pw').onclick=()=>{ state.summaryWeekStart = addDays(state.summaryWeekStart,-7); renderSummary(main); };
  document.getElementById('nw').onclick=()=>{ state.summaryWeekStart = addDays(state.summaryWeekStart,7); renderSummary(main); };
  document.getElementById('tw').onclick=()=>{ state.summaryWeekStart = mondayOf(new Date()); renderSummary(main); };
  const exBtn = document.getElementById('exportSummaryXlsx');
  if(exBtn && !exBtn.disabled) exBtn.onclick = ()=>exportSummaryExcel(rows, ws);
  document.getElementById('printSummary').onclick = ()=>window.print();
}

/* ---------------- Settings ---------------- */
const NAMED_ROOM_IMAGES = {
  'Great Indaba': 'greatIndaba', 'Ophir': 'ophir',
  'Conference Room 1': 'conferenceRoom1', 'FR4': 'fr4',
};
