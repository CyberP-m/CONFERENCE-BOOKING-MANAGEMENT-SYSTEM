async function init(){
  if(!sb){ state.loaded = true; render(); return; } // config not filled in yet — gate shows a warning
  // Invite / password-reset links land here with #access_token=...&type=invite (or type=recovery)
  // in the URL. Detect that up front, before Supabase's client quietly consumes it.
  const hashParams = new URLSearchParams((window.location.hash||'').replace(/^#/, ''));
  if(hashParams.get('type')==='invite' || hashParams.get('type')==='recovery'){
    state.needsPasswordSetup = true;
  }
  const { data:{ session } } = await sb.auth.getSession();
  if(session){ state.currentUser = session.user.user_metadata.full_name || session.user.email; state.currentUserEmail = session.user.email; await loadUserRole(session); }
  sb.auth.onAuthStateChange(async (event, session)=>{
    if(event==='PASSWORD_RECOVERY'){ state.needsPasswordSetup = true; }
    if(event==='SIGNED_IN'){ state.currentUser = session.user.user_metadata.full_name || session.user.email; state.currentUserEmail = session.user.email; await loadUserRole(session); render(); }
    if(event==='SIGNED_OUT') { state.currentUser = null; state.currentUserEmail = null; state.currentUserRole='coordinator'; render(); }
    // Note: deliberately NOT re-rendering on other events like TOKEN_REFRESHED —
    // that happens silently in the background every so often and used to wipe out
    // whatever the person was in the middle of doing (e.g. filling in the invite form).
  });
  await loadAll();
}
async function loadUserRole(session){
  try{
    const uid = session.user.id;
    state.currentUserId = uid;
    let { data: profile } = await sb.from('profiles').select('*').eq('id', uid).maybeSingle();
    if(!profile){
      const insertRow = {id:uid, full_name: session.user.user_metadata.full_name || session.user.email, email: session.user.email, role:'coordinator'};
      const { data } = await sb.from('profiles').insert([insertRow]).select();
      profile = data && data[0];
    }
    state.currentUserRole = (profile && profile.role) || 'coordinator';
    if(profile && profile.full_name) state.currentUser = profile.full_name;
    if(profile && profile.active === false){
      alert('This account has been deactivated. Please contact an administrator.');
      await sb.auth.signOut();
      state.currentUser = null; state.currentUserEmail = null; state.currentUserRole='coordinator';
      render();
      return;
    }
  } catch(e){ state.currentUserRole = 'coordinator'; }
}
async function loadAll(){
  if(sb && state.currentUser){
    const [{data:rooms}, {data:bookings}] = await Promise.all([
      sb.from('rooms').select('*').order('id'),
      sb.from('bookings').select('*').order('start_date'),
    ]);
    if(rooms) state.rooms = rooms;
    if(bookings) state.bookings = bookings;
    await migrateRoomsAndClients();
  }
  state.loaded = true;
  render();
}
async function ensureDefaultRooms(){
  const added = [], failed = [];
  for(const nr of NEW_ROOMS_TO_ENSURE){
    if(!state.rooms.find(r=>r.name.trim().toLowerCase()===nr.name.trim().toLowerCase())){
      if(sb){
        try{
          const {data, error} = await sb.from('rooms').insert([nr]).select();
          if(error){ failed.push({name:nr.name, error:error.message}); console.error('Could not add room', nr.name, error); }
          else if(data && data[0]){ state.rooms.push(data[0]); added.push(nr.name); }
        } catch(e){ failed.push({name:nr.name, error:e.message}); console.error('Could not add room', nr.name, e); }
      } else {
        state.rooms.push({id:'local-'+Date.now()+'-'+nr.name, ...nr});
        added.push(nr.name);
      }
    }
  }
  return {added, failed};
}
async function migrateRoomsAndClients(){
  // Rename any rooms still using the old names, and fix up bookings that reference them.
  for(const room of state.rooms){
    const renamed = ROOM_RENAME_MAP[room.name];
    if(renamed){
      const oldName = room.name;
      room.name = renamed;
      if(sb) await sb.from('rooms').update({name:renamed}).eq('id', room.id);
      const affected = state.bookings.filter(b=>b.room===oldName);
      for(const b of affected){
        b.room = renamed;
        if(sb) await sb.from('bookings').update({room:renamed}).eq('id', b.id);
      }
    }
  }
  // Add any newly-introduced rooms that aren't in the database yet.
  const {failed} = await ensureDefaultRooms();
  if(failed.length){ state.roomSetupIssues = failed; }
  // Ensure a clients table mirror exists in memory even if the table is empty/missing.
  if(sb){
    const {data:clients, error} = await sb.from('clients').select('*').order('name');
    if(!error && clients) state.clients = clients;
    const {data:log, error:logErr} = await sb.from('activity_log').select('*').order('created_at',{ascending:false}).limit(500);
    if(!logErr && log) state.activityLog = log;
  }
  await purgeExpiredArchive();
}
async function saveRoomCapacity(id, capacity){
  const room = state.rooms.find(r=>r.id===id);
  if(room) room.capacity = capacity;
  if(sb) await sb.from('rooms').update({capacity}).eq('id', id);
}
// ---------------- Activity log ----------------
// Every create/update/delete/confirm writes one row here. Entries are never
// edited or removed, so this doubles as the audit trail.
function bookingLabel(b){
  if(!b) return '';
  return `${b.client||'(no client)'} — ${b.room||'(no room)'}, ${b.start_date||''}`;
}
async function logActivity(action, entityType, entityId, entityLabel, details){
  const row = {
    actor_email: state.currentUserEmail || null,
    actor_name: state.currentUser || null,
    action, entity_type: entityType,
    entity_id: entityId!=null ? String(entityId) : null,
    entity_label: entityLabel || null,
    details: details || null,
  };
  // Keep a local copy so the Activity view is instant, even before a refetch.
  state.activityLog.unshift({...row, id:'local-'+Date.now()+Math.random(), created_at:new Date().toISOString()});
  if(sb){
    try{ await sb.from('activity_log').insert([row]); }
    catch(e){ /* logging must never block the actual action */ }
  }
}
// Describes what actually changed between two versions of a booking, for the log.
function describeChanges(before, patch){
  const labels = {client:'client', event_name:'event', room:'room', status:'status', start_date:'date',
    end_date:'end date', start_time:'start time', end_time:'end time', delegates:'delegates',
    function_rate:'rate', discounted_rate:'discounted rate', payment_status:'payment status',
    contact_person:'contact', email:'email', phone:'cell', handled_by:'handled by', notes:'notes'};
  const parts = [];
  Object.keys(patch||{}).forEach(k=>{
    if(!(k in labels)) return;
    const from = before? before[k] : undefined;
    const to = patch[k];
    if(String(from??'') !== String(to??'')) parts.push(`${labels[k]}: "${from??''}" -> "${to??''}"`);
  });
  return parts.join('; ');
}
async function insertBooking(draft){
  if(sb){
    const {data, error} = await sb.from('bookings').insert([draft]).select();
    if(error){ alert('Could not save: '+error.message); return; }
    state.bookings.push(data[0]);
    await logActivity('created','booking',data[0].id,bookingLabel(data[0]));
  } else {
    draft.id = 'local-'+Date.now();
    state.bookings.push(draft);
    await logActivity('created','booking',draft.id,bookingLabel(draft));
  }
}
// Same as insertBooking, but never shows a popup — used during bulk import so a
// run of failures (e.g. an expired session partway through) doesn't spam the
// person with a wall of identical alert boxes they have to click through one by one.
async function insertBookingSilent(draft){
  if(sb){
    const {data, error} = await sb.from('bookings').insert([draft]).select();
    if(error) return {ok:false, error: error.message};
    state.bookings.push(data[0]);
    return {ok:true};
  } else {
    draft.id = 'local-'+Date.now();
    state.bookings.push(draft);
    return {ok:true};
  }
}
async function updateBooking(id, patch){
  const idx = state.bookings.findIndex(b=>b.id===id);
  const before = idx>-1 ? {...state.bookings[idx]} : null;
  if(idx>-1) state.bookings[idx] = {...state.bookings[idx], ...patch};
  if(sb){ const {error} = await sb.from('bookings').update(patch).eq('id', id); if(error){ alert('Could not save: '+error.message); return; } }
  const changed = describeChanges(before, patch);
  // Confirming is worth logging as its own action rather than a generic update.
  const action = (patch.status==='Confirmed' && before && before.status!=='Confirmed') ? 'confirmed' : 'updated';
  await logActivity(action,'booking',id,bookingLabel(state.bookings[idx]||before),changed);
}
// Bookings are archived rather than really deleted: they're stamped with a
// deleted_at time, hidden from normal views, and kept for 30 days so they can
// be restored or audited. purgeExpiredArchive() clears them out after that.
async function deleteBooking(id){
  const b = state.bookings.find(x=>x.id===id);
  const stamp = { deleted_at: new Date().toISOString(), deleted_by: state.currentUser || state.currentUserEmail || 'unknown' };
  const idx = state.bookings.findIndex(x=>x.id===id);
  if(idx>-1) state.bookings[idx] = {...state.bookings[idx], ...stamp};
  if(sb){
    const {error} = await sb.from('bookings').update(stamp).eq('id', id);
    if(error){ alert('Could not archive: '+error.message); return; }
  }
  await logActivity('deleted','booking',id,bookingLabel(b),'Archived — recoverable for 30 days');
}
async function restoreBooking(id){
  const b = state.bookings.find(x=>x.id===id);
  const patch = { deleted_at: null, deleted_by: null };
  const idx = state.bookings.findIndex(x=>x.id===id);
  if(idx>-1) state.bookings[idx] = {...state.bookings[idx], ...patch};
  if(sb){
    const {error} = await sb.from('bookings').update(patch).eq('id', id);
    if(error){ alert('Could not restore: '+error.message); return; }
  }
  await logActivity('restored','booking',id,bookingLabel(b));
}
// Permanently removes archived bookings past the 30-day window.
async function purgeExpiredArchive(){
  const cutoff = new Date(Date.now() - 30*24*60*60*1000).toISOString();
  const expired = state.bookings.filter(b=> b.deleted_at && b.deleted_at < cutoff);
  if(!expired.length) return;
  const ids = expired.map(b=>b.id);
  if(sb){
    const {error} = await sb.from('bookings').delete().in('id', ids);
    if(error) return; // leave them; we'll try again next load
  }
  state.bookings = state.bookings.filter(b=> !ids.includes(b.id));
  await logActivity('purged','booking',null,`${ids.length} archived booking(s)`,'Older than 30 days');
}
// Everything outside the Archive view works with live (non-archived) bookings.
function liveBookings(){ return state.bookings.filter(b=> !b.deleted_at); }

/* ---------------- Reminders for pending (Tentative) holds ---------------- */
// Keep REMINDER_DAYS the same as the REMINDER_DAYS setting of the send-reminders function.
const REMINDER_DAYS = 4;
function daysUntil(dateStr){ const t=new Date(); t.setHours(0,0,0,0); return Math.round((new Date(dateStr+'T00:00:00')-t)/86400000); }
function reminderDue(b){ const n=daysUntil(b.start_date); return b.status==='Tentative' && n>=0 && n<=REMINDER_DAYS; }
function reminderText(b){
  const who = b.contact_person || b.client || 'there';
  return `Dear ${who},\n\nThis is a friendly reminder from Monomotapa Hotel Conference & Banqueting. ${b.room||'The venue'} is currently on hold for ${b.event_name||b.event_type||'your event'} on ${b.start_date}.\n\nPlease let us know whether you would like to confirm this booking, so we can keep the date for you or release it to other clients.\n\nThank you.`;
}
function waNumber(p){ let d=String(p||'').replace(/\D/g,''); if(d.startsWith('00')) d=d.slice(2); if(d.startsWith('0')) d='263'+d.slice(1); return d.length>=11 ? d : ''; }
async function markReminded(b, channel){
  const patch = {reminder_sent_at:new Date().toISOString(), reminder_channel:channel};
  const i = state.bookings.findIndex(x=>x.id===b.id); if(i>-1) state.bookings[i] = {...state.bookings[i], ...patch};
  if(sb){ const {error} = await sb.from('bookings').update(patch).eq('id', b.id); if(error) console.warn('Reminder not saved (run reminders-setup.sql first):', error.message); }
  await logActivity('reminder sent','booking',b.id,bookingLabel(b),'via '+channel+' (manual)');
}
function reminderLine(b){
  const n = daysUntil(b.start_date); let status='';
  if(b.reminder_sent_at) status = `<div class="when">Reminder sent ${new Date(b.reminder_sent_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})} by ${esc(b.reminder_channel||'email')}</div>`;
  else if(reminderDue(b)) status = `<div class="when" style="color:var(--terracotta);font-weight:600;">Event ${n===0?'is today':n===1?'is tomorrow':'in '+n+' days'} — client not reminded yet</div>`;
  const links = [b.email?`<a href="#" class="rowbtn" data-remind="${b.id}" data-ch="email">Email reminder</a>`:'', b.phone?`<a href="#" class="rowbtn" data-remind="${b.id}" data-ch="WhatsApp">WhatsApp reminder</a>`:''].join('');
  return status + (links? `<div class="when">${links}</div>` : '');
}
function archivedBookings(){ return state.bookings.filter(b=> b.deleted_at); }
async function addRoom(name, capacity){
  const row = {name, capacity: Number(capacity)||0};
  if(sb){
    const {data, error} = await sb.from('rooms').insert([row]).select();
    if(error){ alert('Could not add room: '+error.message); return; }
    state.rooms.push(data[0]);
  } else {
    state.rooms.push({id:'local-'+Date.now(), ...row});
  }
}
async function deleteRoom(id){
  state.rooms = state.rooms.filter(r=>r.id!==id);
  if(sb) await sb.from('rooms').delete().eq('id', id);
}
function resizeImageToDataUrl(file, maxDim, quality){
  return new Promise((resolve, reject)=>{
    const img = new Image();
    const reader = new FileReader();
    reader.onerror = ()=> reject(new Error('Could not read the file.'));
    reader.onload = ()=>{
      img.onerror = ()=> reject(new Error('Not a readable image.'));
      img.onload = ()=>{
        let {width, height} = img;
        if(width > maxDim || height > maxDim){
          if(width > height){ height = Math.round(height * (maxDim/width)); width = maxDim; }
          else { width = Math.round(width * (maxDim/height)); height = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
async function saveRoomImage(id, dataUrl){
  const room = state.rooms.find(r=>r.id===id);
  if(room) room.image_url = dataUrl;
  if(sb) await sb.from('rooms').update({image_url:dataUrl}).eq('id', id);
}
async function upsertClient(client){
  const existing = state.clients.find(c=> (c.name||'').trim().toLowerCase() === (client.name||'').trim().toLowerCase());
  if(existing){
    const merged = {...existing, ...client};
    Object.assign(existing, merged);
    if(sb) await sb.from('clients').update(merged).eq('id', existing.id);
    return existing;
  } else {
    if(sb){
      const {data, error} = await sb.from('clients').insert([client]).select();
      if(!error && data){ state.clients.push(data[0]); return data[0]; }
    } else {
      const row = {id:'local-'+Date.now()+Math.random(), ...client};
      state.clients.push(row);
      return row;
    }
  }
}
async function deleteClient(id){
  state.clients = state.clients.filter(c=>c.id!==id);
  if(sb) await sb.from('clients').delete().eq('id', id);
}
async function saveProfileRole(id, role, full_name){
  const patch = full_name!==undefined ? {role, full_name} : {role};
  if(sb) await sb.from('profiles').update(patch).eq('id', id);
}

/* ---------------- Helpers ---------------- */
