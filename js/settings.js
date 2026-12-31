function roomArt(room, i){
  if(room.image_url) return `<img src="${room.image_url}" alt="${esc(room.name)}">`;
  const namedKey = NAMED_ROOM_IMAGES[room.name];
  if(namedKey && IMAGES[namedKey]) return `<img src="${IMAGES[namedKey]}" alt="${esc(room.name)}">`;
  const palette = ['#6B4226','#B8862F','#211510','#9C4A32','#7A6A5C'];
  const c = palette[i % palette.length];
  const scenes = [
    `<g fill="none" stroke="${c}" stroke-width="2.2"><rect x="14" y="10" width="72" height="10" rx="2" fill="${c}" stroke="none" opacity="0.85"/>${[30,42,54,66,78].map(y=>`<line x1="14" y1="${y}" x2="86" y2="${y}"/>`).join('')}</g>`,
    `<g fill="none" stroke="${c}" stroke-width="2.4"><ellipse cx="50" cy="45" rx="30" ry="16" fill="${c}" opacity="0.15"/><ellipse cx="50" cy="45" rx="30" ry="16"/></g>`,
    `<g fill="none" stroke="${c}" stroke-width="2.4"><path d="M22 22 V64 H78 V22" /></g>`,
    `<g fill="none" stroke="${c}" stroke-width="2.4"><rect x="30" y="30" width="40" height="26" rx="4" fill="${c}" opacity="0.15"/><rect x="30" y="30" width="40" height="26" rx="4"/></g>`,
    `<g fill="none" stroke="${c}" stroke-width="2.2"><circle cx="34" cy="40" r="10" fill="${c}" opacity="0.15"/><circle cx="34" cy="40" r="10"/><circle cx="64" cy="55" r="10" fill="${c}" opacity="0.15"/><circle cx="64" cy="55" r="10"/></g>`,
  ];
  return `<svg viewBox="0 0 100 78" preserveAspectRatio="xMidYMid meet">${scenes[i % scenes.length]}</svg>`;
}
function renderSettings(main){
  const isAdmin = state.currentUserRole === 'admin';
  main.innerHTML = `
    <div class="topbar"><div><h1>Settings</h1><div class="meta">Room capacities, photos and reference lists</div></div></div>
    <div class="card" style="padding:18px; margin-bottom:16px;">
      <div class="section-title" style="padding:0 0 12px 0; border:none;">Rooms &amp; capacities</div>
      <div class="room-cards">
        ${state.rooms.map((r,i)=>`
          <div class="room-card">
            <div class="art">${roomArt(r,i)}</div>
            <div class="info"><div class="rname">${esc(r.name)}</div>
              <div class="rcap">Capacity <input type="number" min="1" data-id="${r.id}" value="${r.capacity}" style="width:60px; display:inline-block; padding:3px 6px;"> guests</div>
              <div style="margin-top:8px; display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                <label class="rowbtn" style="border:1px solid var(--line); border-radius:6px; padding:3px 8px; cursor:pointer;">
                  Upload photo<input type="file" accept="image/*" data-photo-for="${r.id}" style="display:none;">
                </label>
                <button class="rowbtn danger" data-remove-room="${r.id}">Remove room</button>
              </div>
            </div>
          </div>`).join('')}
      </div>
      <button class="btn primary" id="saveRooms">Save capacities</button>
      ${state.roomSetupIssues && state.roomSetupIssues.length? `
      <div style="margin-top:14px; padding:10px 14px; background:#FDECEC; border:1px solid #E7A9A9; border-radius:8px; font-size:13px; color:#7A2020;">
        <b>Some default rooms couldn't be added automatically:</b>
        <ul style="margin:6px 0 8px 18px;">${state.roomSetupIssues.map(f=>`<li>${esc(f.name)} — ${esc(f.error)}</li>`).join('')}</ul>
        <button class="btn secondary" id="retryDefaultRooms">Retry adding these rooms</button>
      </div>` : ''}
      <div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--line);">
        <div style="font-weight:600; margin-bottom:8px;">Add another room</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:flex-end;">
          <div style="flex:1; min-width:180px;"><label>Room name</label><input id="newRoomName" placeholder="e.g. FR6 Breakaway"></div>
          <div style="width:120px;"><label>Capacity</label><input type="number" min="1" id="newRoomCap" value="20"></div>
          <button class="btn primary" id="addRoomBtn" style="height:37px;">+ Add room</button>
          <button class="btn secondary" id="ensureDefaultRoomsBtn" style="height:37px;">Restore default room list</button>
        </div>
        <div style="font-size:12px; color:var(--slate); margin-top:6px;">Rooms can be added any time — there's no need to wait until the existing ones are full.</div>
      </div>
    </div>
    <div class="card" style="margin-bottom:16px;">
      <div class="section-title">Property gallery <small>tap a photo to enlarge</small></div>
      <div class="gallery-strip">
        <div class="gallery-thumb" data-full="${IMAGES.entranceWide}"><img src="${IMAGES.entranceWide}" alt="Hotel entrance, exterior"></div>
        <div class="gallery-thumb" data-full="${IMAGES.entrance}"><img src="${IMAGES.entrance}" alt="Lobby entrance at night"></div>
        <div class="gallery-thumb" data-full="${IMAGES.reception}"><img src="${IMAGES.reception}" alt="Reception desk"></div>
        <div class="gallery-thumb" data-full="${IMAGES.greatIndaba}"><img src="${IMAGES.greatIndaba}" alt="Great Indaba conference hall"></div>
        <div class="gallery-thumb" data-full="${IMAGES.ophir}"><img src="${IMAGES.ophir}" alt="Ophir conference room"></div>
      </div>
    </div>
    <div class="settings-grid">
      <div class="card">
        <div class="section-title">Reference lists</div>
        <div style="padding:14px 18px; font-size:13px;">
          <p><b>Statuses:</b> ${STATUSES.join(', ')}</p>
          <p><b>Event types:</b> ${EVENT_TYPES.join(', ')}</p>
          <p><b>Payment statuses:</b> ${PAYMENT_STATUSES.join(', ')}</p>
          <p style="color:var(--slate);">Tentative = hold or enquiry · Confirmed = secured · Completed = held · Cancelled = no longer proceeding.</p>
        </div>
      </div>
      <div class="card">
        <div class="section-title">Need help?</div>
        <div style="padding:14px 18px; font-size:13px; color:var(--ink-soft);">
          For password resets or access changes, contact an admin — this can be handled directly from the Users &amp; permissions panel below.
        </div>
      </div>
    </div>
    <div class="card" style="margin-top:16px;" id="usersCard">
      <div class="section-title">Users &amp; permissions ${isAdmin? '':'<small>admin only</small>'}</div>
      <div id="usersCardBody" style="padding:14px 18px; font-size:13px; color:var(--ink-soft);">
        ${isAdmin? 'Loading…' : 'Only admins can view and manage coordinator roles. Ask an existing admin to promote you from this screen.'}
      </div>
    </div>
    ${isAdmin? `
    <div class="card" style="margin-top:16px; border:1px solid #E7A9A9;">
      <div class="section-title" style="color:#B3261E;">Danger zone</div>
      <div style="padding:14px 18px; font-size:13px; color:var(--ink-soft);">
        <p style="margin-bottom:10px;">This permanently deletes every booking in the system (${liveBookings().length} currently). Rooms, clients, and users are not affected. This cannot be undone.</p>
        <button class="btn ghost" id="deleteAllBookingsBtn" style="border-color:#B3261E; color:#B3261E;">Delete ALL bookings…</button>
      </div>
    </div>` : ''}`;
  document.getElementById('saveRooms').onclick = async ()=>{
    for(const inp of main.querySelectorAll('.room-card input[type=number]')){ await saveRoomCapacity(Number(inp.dataset.id), Number(inp.value)||0); }
    render();
  };
  document.getElementById('addRoomBtn').onclick = async ()=>{
    const name = document.getElementById('newRoomName').value.trim();
    const cap = document.getElementById('newRoomCap').value;
    if(!name){ alert('Please name the new room.'); return; }
    await addRoom(name, cap);
    render();
  };
  const ensureBtn = document.getElementById('ensureDefaultRoomsBtn');
  if(ensureBtn) ensureBtn.onclick = async ()=>{
    ensureBtn.textContent = 'Checking…';
    const {added, failed} = await ensureDefaultRooms();
    state.roomSetupIssues = failed.length? failed : null;
    if(added.length) alert('Added: '+added.join(', '));
    else if(!failed.length) alert('All default rooms are already on the list.');
    render();
  };
  const retryBtn = document.getElementById('retryDefaultRooms');
  if(retryBtn) retryBtn.onclick = async ()=>{
    retryBtn.textContent = 'Retrying…';
    const {added, failed} = await ensureDefaultRooms();
    state.roomSetupIssues = failed.length? failed : null;
    if(added.length) alert('Added: '+added.join(', '));
    render();
  };
  main.querySelectorAll('[data-remove-room]').forEach(btn=> btn.onclick = async ()=>{
    const id = btn.dataset.removeRoom;
    const room = state.rooms.find(r=>String(r.id)===String(id));
    const inUse = liveBookings().some(b=> room && b.room===room.name);
    if(inUse && !confirm(`"${room.name}" still has bookings referencing it. Remove it from the room list anyway? Existing bookings will keep showing its name but it won't appear on the board or in new-booking pickers.`)) return;
    else if(!inUse && !confirm(`Remove "${room.name}" from the room list?`)) return;
    await deleteRoom(id);
    render();
  });
  main.querySelectorAll('[data-photo-for]').forEach(input=> input.onchange = async (e)=>{
    const file = e.target.files[0]; if(!file) return;
    try{
      const resized = await resizeImageToDataUrl(file, 1000, 0.8);
      await saveRoomImage(input.dataset.photoFor, resized);
    } catch(err){ alert('Could not process that image: '+err.message); }
    render();
  });
  main.querySelectorAll('.gallery-thumb').forEach(t=> t.onclick = ()=> openLightbox(t.dataset.full, t.querySelector('img').alt));
  const deleteAllBtn = document.getElementById('deleteAllBookingsBtn');
  if(deleteAllBtn) deleteAllBtn.onclick = openDeleteAllBookingsModal;
  if(isAdmin) loadAndRenderUsersPanel();
}
function openDeleteAllBookingsModal(){
  const overlay = document.createElement('div');
  overlay.className='overlay';
  overlay.innerHTML = `
    <div class="modal" style="max-width:420px;">
      <div class="modal-head"><h2 style="color:#B3261E;">Delete ALL bookings?</h2><button id="closeDelAllModal">&times;</button></div>
      <div class="modal-body">
        <p style="font-size:13.5px; color:var(--ink-soft); margin-bottom:14px;">
          This will permanently delete all <b>${liveBookings().length}</b> bookings currently in the system. This cannot be undone.
        </p>
        <label>Type <code>DELETE ALL</code> to confirm</label>
        <input id="delAllPhrase" placeholder="DELETE ALL" style="margin-bottom:12px;">
        <label>Enter your password to proceed</label>
        <input type="password" id="delAllPassword" placeholder="Your account password">
        <div id="delAllError" style="color:#B3261E; font-size:12.5px; margin-top:8px;"></div>
      </div>
      <div class="modal-foot"><div></div><div style="display:flex; gap:8px;">
        <button class="btn secondary" id="delAllCancel">Cancel</button>
        <button class="btn ghost" id="delAllConfirm" style="border-color:#B3261E; color:#B3261E;">Delete everything</button>
      </div></div>
    </div>`;
  document.body.appendChild(overlay);
  const close = ()=> overlay.remove();
  overlay.querySelector('#closeDelAllModal').onclick = close;
  overlay.querySelector('#delAllCancel').onclick = close;
  overlay.addEventListener('click', e=>{ if(e.target===overlay) close(); });
  overlay.querySelector('#delAllConfirm').onclick = async ()=>{
    const errBox = document.getElementById('delAllError');
    const phrase = document.getElementById('delAllPhrase').value.trim();
    const password = document.getElementById('delAllPassword').value;
    if(phrase !== 'DELETE ALL'){ errBox.textContent = 'Type "DELETE ALL" exactly to confirm.'; return; }
    if(!password){ errBox.textContent = 'Enter your password.'; return; }
    if(!state.currentUserEmail){ errBox.textContent = "Couldn't verify your account — try signing out and back in first."; return; }
    const btn = document.getElementById('delAllConfirm'); btn.textContent = 'Checking password…';
    // Re-verify identity by attempting to sign in again with the password just typed.
    // This doesn't just check a phrase was typed — it confirms it's really you, right now.
    const { error: pwError } = await sb.auth.signInWithPassword({ email: state.currentUserEmail, password });
    if(pwError){ errBox.textContent = 'Incorrect password.'; btn.textContent = 'Delete everything'; return; }
    btn.textContent = 'Deleting…';
    const ids = state.bookings.map(b=>b.id).filter(id=>id!=null);
    if(sb && ids.length){
      const { error: delError } = await sb.from('bookings').delete().in('id', ids);
      if(delError){ errBox.textContent = 'Could not delete: '+delError.message; btn.textContent = 'Delete everything'; return; }
    }
    await logActivity('purged','booking',null,`${ids.length} booking(s)`,'Delete-all from Danger zone');
    state.bookings = [];
    close();
    alert('All bookings have been deleted.');
    render();
  };
}
async function loadAndRenderUsersPanel(){
  const body = document.getElementById('usersCardBody');
  if(!body) return;
  if(!sb){ body.innerHTML = 'Connect a database to manage users.'; return; }
  const { data: profiles, error } = await sb.from('profiles').select('*').order('full_name');
  if(!body.isConnected) return; // the settings page was re-rendered while we were waiting — this copy is stale, do nothing
  const list = (!error && profiles) ? profiles : [];
  body.innerHTML = `
    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:flex-end; margin-bottom:16px; padding-bottom:14px; border-bottom:1px solid var(--line);">
      <div style="flex:1; min-width:160px;"><label>Full name</label><input id="inviteName" placeholder="Jane Moyo"></div>
      <div style="flex:1; min-width:200px;"><label>Email</label><input type="email" id="inviteEmail" placeholder="jane@monomotapahotel.com"></div>
      <div style="width:140px;"><label>Role</label><select id="inviteRole"><option value="coordinator">Coordinator</option><option value="admin">Admin</option></select></div>
      <button class="btn primary" id="inviteBtn" style="height:37px;">Invite teammate</button>
    </div>
    ${list.length? `<table class="list" style="margin:-4px -8px 0 -8px; width:calc(100% + 16px);">
      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th colspan="3"></th></tr></thead>
      <tbody>${list.map(p=>`<tr>
        <td><input data-name-for="${p.id}" value="${esc(p.full_name||'')}" style="width:100%;"></td>
        <td>${esc(p.email||'')}${p.active===false? ' <span style="color:#B3261E; font-size:11px; font-weight:600;">(deactivated)</span>':''}</td>
        <td><select data-role-for="${p.id}"><option value="coordinator" ${p.role==='coordinator'?'selected':''}>Coordinator</option><option value="admin" ${p.role==='admin'?'selected':''}>Admin</option></select></td>
        <td><button class="rowbtn" data-save-profile="${p.id}">Save</button></td>
        <td><button class="rowbtn" data-reset-pw="${esc(p.email||'')}">Reset password</button></td>
        <td>${p.active===false
          ? `<button class="rowbtn" data-reactivate-user="${p.id}">Reactivate</button>`
          : `<button class="rowbtn danger" data-deactivate-user="${p.id}" data-deactivate-email="${esc(p.email||'')}">Deactivate</button>`}</td>
      </tr>`).join('')}</tbody>
    </table>` : `<div style="color:var(--slate); font-size:13px;">No coordinator profiles yet — they appear here automatically the first time someone signs in, or invite one above.</div>`}
    <div id="usersHint" style="font-size:12px; color:var(--slate); margin-top:10px;"></div>`;
  body.querySelectorAll('[data-save-profile]').forEach(btn=> btn.onclick = async ()=>{
    const id = btn.dataset.saveProfile;
    const role = body.querySelector(`[data-role-for="${id}"]`).value;
    const full_name = body.querySelector(`[data-name-for="${id}"]`).value.trim();
    await saveProfileRole(id, role, full_name);
    if(id === (state.currentUserId||'')) state.currentUserRole = role;
    alert('Saved.');
  });
  body.querySelectorAll('[data-reset-pw]').forEach(btn=> btn.onclick = async ()=>{
    const email = btn.dataset.resetPw;
    if(!email){ alert('This profile has no email on file.'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    alert(error? ('Could not send reset email: '+error.message) : `Password reset email sent to ${email}.`);
  });
  // Deactivating keeps the person's record (so old bookings still show who
  // handled them) but blocks them from signing in. Nothing is deleted.
  body.querySelectorAll('[data-deactivate-user]').forEach(btn=> btn.onclick = async ()=>{
    const email = btn.dataset.deactivateEmail;
    if(!confirm(`Deactivate ${email}? They won't be able to sign in, but their record and history stay for audit purposes.`)) return;
    const id = btn.dataset.deactivateUser;
    const patch = { active:false, deactivated_at: new Date().toISOString() };
    const { error } = await sb.from('profiles').update(patch).eq('id', id);
    if(error){ alert('Could not deactivate: '+error.message); return; }
    await callAdminUsersFunction('deactivate', {userId:id}); // also blocks the login itself, if deployed
    await logActivity('deactivated','user',id,email);
    loadAndRenderUsersPanel();
  });
  body.querySelectorAll('[data-reactivate-user]').forEach(btn=> btn.onclick = async ()=>{
    const id = btn.dataset.reactivateUser;
    const patch = { active:true, deactivated_at:null };
    const { error } = await sb.from('profiles').update(patch).eq('id', id);
    if(error){ alert('Could not reactivate: '+error.message); return; }
    await callAdminUsersFunction('reactivate', {userId:id});
    await logActivity('reactivated','user',id,'');
    loadAndRenderUsersPanel();
  });
  const inviteBtn = body.querySelector('#inviteBtn');
  if(inviteBtn) inviteBtn.onclick = async ()=>{
    const full_name = body.querySelector('#inviteName').value.trim();
    const email = body.querySelector('#inviteEmail').value.trim();
    const role = body.querySelector('#inviteRole').value;
    if(!email){ alert('Please add an email address.'); return; }
    inviteBtn.textContent = 'Sending…';
    const result = await callAdminUsersFunction('invite', {email, full_name, role});
    if(!body.isConnected) return; // page moved on while we waited — don't touch a detached button
    inviteBtn.textContent = 'Invite teammate';
    if(result.ok){ alert(`Invite sent to ${email}.`); loadAndRenderUsersPanel(); }
    else { showAdminFunctionHint(result.message); }
  };
}
// Calls the "admin-users" Supabase Edge Function (see /supabase/functions/admin-users).
// That function holds the service-role key server-side — it is never exposed here —
// and only lets signed-in admins invite or remove a login.
async function callAdminUsersFunction(action, payload){
  try{
    const { data, error } = await sb.functions.invoke('admin-users', { body: { action, ...payload } });
    if(error){
      let detail = error.message || 'The admin-users function returned an error.';
      // supabase-js hides the actual response body behind error.context — read it for the real reason.
      if(error.context && typeof error.context.json === 'function'){
        try{ const body = await error.context.clone().json(); if(body && body.error) detail = body.error; } catch(e){}
      }
      return { ok:false, message: detail };
    }
    if(data && data.error) return { ok:false, message: data.error };
    return { ok:true, data };
  } catch(e){
    return { ok:false, message: e.message || 'Could not reach the admin-users function.' };
  }
}
function showAdminFunctionHint(message){
  const hint = document.getElementById('usersHint');
  const looksUndeployed = /non-2xx|not found|failed to fetch|404|could not reach/i.test(message||'');
  const text = looksUndeployed
    ? `${message} — this needs the "admin-users" Edge Function deployed once (see supabase/functions/admin-users in your project files, or ADMIN_SETUP.md for the two-command deploy).`
    : message;
  if(hint) hint.textContent = text; else alert(text);
}

/* ---------------- Booking modal ---------------- */
