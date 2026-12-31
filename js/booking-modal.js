function openBookingModal(id, prefill){
  const editing = id ? state.bookings.find(b=>b.id===id) : null;
  const b = editing ? {...editing} : {
    id:null, client:'', contact_person:'', email:'', phone:'', event_name:'', event_type:'Conference', room:(prefill&&prefill.room)||state.rooms[0].name,
    status:'Tentative', start_date:(prefill&&prefill.start_date)||iso(new Date()), end_date:(prefill&&prefill.end_date)||(prefill&&prefill.start_date)||iso(new Date()),
    start_time:'08:00', end_time:'17:00', delegates:0, function_rate:0, discounted_rate:0, currency:'USD',
    accommodation_rate:0, nights:0, accommodation_delegates:0, payment_status:'Pending', handled_by:(state.currentUser||''), notes:''
  };
  const overlay = document.createElement('div');
  overlay.className='overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-head"><h2>${editing? 'Edit booking':'New booking'}</h2><button id="closeModal">&times;</button></div>
      <div class="modal-body"><div class="formgrid">
        <div><label>Client / organisation</label><input id="mClient" list="clientList" value="${esc(b.client)}"></div>
        <datalist id="clientList">${state.clients.map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist>
        <div><label>Conference / event name</label><input id="mEvent" value="${esc(b.event_name)}"></div>
        <div><label>Contact person</label><input id="mContact" value="${esc(b.contact_person||'')}"></div>
        <div><label>Contact email</label><input type="email" id="mEmail" value="${esc(b.email||'')}"></div>
        <div><label>Contact cell</label><input id="mPhone" value="${esc(b.phone||'')}"></div>
        <div><label>Handled by</label><input id="mHandledBy" value="${esc(b.handled_by||'')}"></div>
        <div><label>Event type</label><select id="mType">${EVENT_TYPES.map(t=>`<option ${b.event_type===t?'selected':''}>${t}</option>`).join('')}</select></div>
        <div><label>Room / venue</label><select id="mRoom">${state.rooms.map(r=>`<option ${b.room===r.name?'selected':''}>${esc(r.name)}</option>`).join('')}</select></div>
        <div><label>Status</label><select id="mStatus">${STATUSES.map(s=>`<option ${b.status===s?'selected':''}>${s}</option>`).join('')}</select></div>
        <div><label>Payment status</label><select id="mPay">${PAYMENT_STATUSES.map(s=>`<option ${b.payment_status===s?'selected':''}>${s}</option>`).join('')}</select></div>
        <div><label>Event date</label><input type="date" id="mStart" value="${b.start_date}"></div>
        <div><label>End date</label><input type="date" id="mEnd" value="${b.end_date}"></div>
        <div><label>Start time</label><input type="time" id="mStime" value="${b.start_time}"></div>
        <div><label>End time</label><input type="time" id="mEtime" value="${b.end_time}"></div>
        <div><label>Delegates</label><input type="number" min="0" id="mDelegates" value="${b.delegates}"></div>
        <div><label>Currency</label><select id="mCur">${CURRENCIES.map(c=>`<option ${b.currency===c?'selected':''}>${c}</option>`).join('')}</select></div>
        <div><label>Function rate — actual/standard (per delegate)</label><input type="number" min="0" step="0.01" id="mRate" value="${b.function_rate}"></div>
        <div><label>Discounted rate (per delegate) <small style="font-weight:400;color:var(--slate);">leave 0 if no discount</small></label><input type="number" min="0" step="0.01" id="mDiscRate" value="${b.discounted_rate||0}"></div>
        <div><label>Accommodation rate (per night)</label><input type="number" min="0" step="0.01" id="mAccRate" value="${b.accommodation_rate}"></div>
        <div><label>Nights</label><input type="number" min="0" id="mNights" value="${b.nights}"></div>
        <div><label>Accommodation delegates</label><input type="number" min="0" id="mAccDel" value="${b.accommodation_delegates}"></div>
        <div class="full"><label>Notes</label><textarea id="mNotes">${esc(b.notes)}</textarea></div>
        <div class="full" id="conflictBox"></div>
      </div></div>
      <div class="modal-foot">
        <div>${editing? `<button class="btn ghost" id="deleteBtn">Delete booking</button>`:''}</div>
        <div style="display:flex; gap:8px;"><button class="btn secondary" id="cancelBtn">Cancel</button><button class="btn primary" id="saveBtn">${editing? 'Save changes':'Create booking'}</button></div>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  function readForm(){
    return {
      client: document.getElementById('mClient').value.trim(),
      contact_person: document.getElementById('mContact').value.trim(),
      email: document.getElementById('mEmail').value.trim(),
      phone: document.getElementById('mPhone').value.trim(),
      handled_by: document.getElementById('mHandledBy').value.trim(),
      event_name: document.getElementById('mEvent').value.trim(),
      event_type: document.getElementById('mType').value,
      room: document.getElementById('mRoom').value,
      status: document.getElementById('mStatus').value,
      payment_status: document.getElementById('mPay').value,
      start_date: document.getElementById('mStart').value,
      end_date: document.getElementById('mEnd').value || document.getElementById('mStart').value,
      start_time: document.getElementById('mStime').value,
      end_time: document.getElementById('mEtime').value,
      delegates: Number(document.getElementById('mDelegates').value)||0,
      currency: document.getElementById('mCur').value,
      function_rate: Number(document.getElementById('mRate').value)||0,
      discounted_rate: Number(document.getElementById('mDiscRate').value)||0,
      accommodation_rate: Number(document.getElementById('mAccRate').value)||0,
      nights: Number(document.getElementById('mNights').value)||0,
      accommodation_delegates: Number(document.getElementById('mAccDel').value)||0,
      notes: document.getElementById('mNotes').value,
    };
  }
  function checkConflicts(){
    const draft = {...readForm(), id: editing? b.id : null};
    const conflicts = findConflicts(draft);
    const box = document.getElementById('conflictBox');
    const cap = roomCap(draft.room);
    let html='';
    if(conflicts.length) html += `<div class="warn-box">Double-booking check: this clashes with ${conflicts.map(c=>esc(c.client||c.event_name)+' ('+c.start_time+'–'+c.end_time+')').join(', ')} in ${esc(draft.room)}.</div>`;
    if(cap && draft.delegates > cap) html += `<div class="warn-box">Delegates (${draft.delegates}) exceed ${esc(draft.room)}'s capacity of ${cap}.</div>`;
    box.innerHTML = html;
  }
  overlay.querySelectorAll('input,select,textarea').forEach(el=> el.addEventListener('input', checkConflicts));
  checkConflicts();

  overlay.querySelector('#closeModal').onclick = ()=>overlay.remove();
  overlay.querySelector('#cancelBtn').onclick = ()=>overlay.remove();
  overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.remove(); });
  const delBtn = overlay.querySelector('#deleteBtn');
  if(delBtn) delBtn.onclick = async ()=>{
    if(confirm('Delete this booking? It will be archived and can be restored for 30 days.')){ await deleteBooking(b.id); overlay.remove(); render(); }
  };
  // Picking an existing client fills in their stored contact details automatically.
  const clientInput = overlay.querySelector('#mClient');
  clientInput.addEventListener('change', ()=>{
    const typed = clientInput.value.trim().toLowerCase();
    if(!typed) return;
    const match = state.clients.find(cl=> (cl.name||'').trim().toLowerCase() === typed);
    if(!match) return;
    const set = (id, val)=>{ const el = overlay.querySelector(id); if(el && !el.value.trim() && val) el.value = val; };
    set('#mContact', match.contact_person);
    set('#mEmail', match.email);
    set('#mPhone', match.phone);
  });
  overlay.querySelector('#saveBtn').onclick = async ()=>{
    const draft = readForm();
    if(!draft.client){ alert('Please add a client or organisation name.'); return; }
    // Warn if this same client already has a booking on this same date.
    const clash = liveBookings().find(x=>
      x.id !== b.id &&
      (x.client||'').trim().toLowerCase() === draft.client.trim().toLowerCase() &&
      x.start_date === draft.start_date
    );
    if(clash){
      const proceed = confirm(`"${draft.client}" already has a booking on ${draft.start_date} (${clash.room}, ${clash.start_time||''}${clash.start_time?'-'+clash.end_time:''}).\n\nAdd this as a separate booking anyway?`);
      if(!proceed) return;
    }
    if(editing){ await updateBooking(b.id, draft); }
    else { draft.created_by = state.currentUser; await insertBooking(draft); }
    await upsertClient({name: draft.client, contact_person: draft.contact_person, email: draft.email, phone: draft.phone});
    overlay.remove();
    render();
  };
}

