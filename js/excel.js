function exportBookingsExcel(){
  const rows = liveBookings().map(b=>({
    'Booking ID':displayId(b), 'Client / Organisation':b.client, 'Contact Person':b.contact_person||'', 'Email':b.email||'', 'Cell':b.phone||'',
    'Conference / Event':b.event_name, 'Event Type':b.event_type,
    'Room / Venue':b.room, 'Status':b.status, 'Event Date':b.start_date, 'End Date':b.end_date,
    'Start Time':b.start_time, 'End Time':b.end_time, 'Delegates':b.delegates, 'Room Capacity':roomCap(b.room),
    'Capacity Utilisation %': roomCap(b.room)? Math.round((Number(b.delegates)||0)/roomCap(b.room)*100):0,
    'Double Booking Check': findConflicts(b).length? 'CLASH':'OK', 'Notes':b.notes,
    'Function Rate (Actual/Standard)':b.function_rate, 'Discounted Rate':b.discounted_rate||0, 'Rate Applied':effectiveRate(b),
    'Currency':b.currency, 'Function Revenue':functionRevenue(b),
    'Accommodation Rate':b.accommodation_rate, 'Nights':b.nights, 'Accommodation Delegates':b.accommodation_delegates,
    'Accommodation Revenue':accommRevenue(b), 'Payment Status':b.payment_status, 'Handled By':b.handled_by||'',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'BOOKING ENTRY');
  XLSX.writeFile(wb, 'Monomotapa_Bookings_'+iso(new Date())+'.xlsx');
}
function exportClientsExcel(){
  const rows = state.clients.map(c=>({
    'Organisation':c.name, 'Contact Person':c.contact_person||'', 'Email':c.email||'', 'Cell':c.phone||'', 'Notes':c.notes||'',
    'Total Bookings': liveBookings().filter(b=>(b.client||'').toLowerCase()===(c.name||'').toLowerCase()).length,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'CLIENTS');
  XLSX.writeFile(wb, 'Monomotapa_Clients_'+iso(new Date())+'.xlsx');
}
function exportBoardExcel(days){
  const rows = [];
  days.forEach(d=>{
    const dISO = iso(d);
    state.rooms.forEach(r=>{
      const items = liveBookings().filter(b=>b.room===r.name && overlaps(b.start_date,b.end_date,dISO,dISO));
      items.forEach(b=> rows.push({'Date':dISO, 'Room':r.name, 'Client':b.client, 'Event':b.event_name, 'Time':(b.start_time||'')+(b.start_time?'–'+b.end_time:''), 'Status':b.status, 'Delegates':b.delegates}));
    });
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'BOOKING BOARD');
  XLSX.writeFile(wb, 'Monomotapa_Board_'+iso(days[0])+'.xlsx');
}
function exportApprovalsExcel(rows){
  const data = rows.map(b=>({
    'Client':b.client, 'Event':b.event_name, 'Room':b.room, 'Date':b.start_date, 'Time':(b.start_time||'')+(b.start_time?'–'+b.end_time:''),
    'Delegates':b.delegates, 'Conflict': findConflicts(b).length? 'CLASH':'OK',
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'PENDING APPROVALS');
  XLSX.writeFile(wb, 'Monomotapa_Approvals_'+iso(new Date())+'.xlsx');
}
function downloadImportTemplate(){
  const sample = [{
    'ORGANISATION':'Sample Organisation', 'START':'2025-01-14', 'END':'2025-01-14', 'ACCOMMODATION':'No',
    'PAX':50, 'TYPE OF FUNCTION':'Conference', 'TIME':'08:00-17:00', 'VENUE':'Great Indaba',
    'CONTACT':'Jane Doe', 'E-mail address':'jane@example.com', 'CELL':'0771234567', 'STATUS':'Tentative',
    'HANDLED BY':'Coordinator name', 'FUNCTION RATE':25, 'DISCOUNTED RATE':0, 'CURRENCY':'USD', 'PAYMENT STATUS':'Pending', 'NOTES':''
  }];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'IMPORT TEMPLATE');
  XLSX.writeFile(wb, 'Monomotapa_Import_Template.xlsx');
}
function excelDateToISO(v){
  if(v==null || v==='') return '';
  if(v instanceof Date) return iso(v);
  if(typeof v === 'number'){ const d = XLSX.SSF.parse_date_code(v); if(d) return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`; }
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if(m){ let [,a,b,y] = m; if(y.length===2) y = '20'+y; return `${y}-${String(b).padStart(2,'0')}-${String(a).padStart(2,'0')}`; }
  const m2 = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if(m2) return `${m2[1]}-${String(m2[2]).padStart(2,'0')}-${String(m2[3]).padStart(2,'0')}`;
  return '';
}
function safeCount(raw){
  if(raw instanceof Date) return 0; // a corrupted cell (Excel misread a typo as a date) — not a real count
  const digits = String(raw==null?'':raw).replace(/[^0-9]/g,'');
  if(!digits) return 0;
  const n = parseInt(digits, 10);
  return (isFinite(n) && n >= 0 && n <= 100000) ? n : 0; // clamp to a sane range so a garbled cell can't overflow the database
}
function safeRate(raw){
  if(raw instanceof Date) return 0; // a corrupted cell — not a real rate
  const n = Number(String(raw==null?'':raw).replace(/[^0-9.\-]/g,''));
  return (isFinite(n) && n >= 0 && n <= 100000) ? n : 0; // keeps decimals, still guards against overflow/garbage
}
async function importClientsFromFile(file){
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, {type:'array', cellDates:true});
  let imported = 0, updated = 0, skipped = 0;
  for(const sheetName of wb.SheetNames){
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {defval:''});
    for(const row of rows){
      const get = (...keys)=>{ for(const k of keys){ for(const rk of Object.keys(row)){ if(rk.trim().toLowerCase()===k.toLowerCase()) return row[rk]; } } return ''; };
      const name = String(get('ORGANISATION','Organisation','Client','Client / Organisation','Company','Name')||'').trim();
      if(!name){ skipped++; continue; }
      const existed = state.clients.some(cl=> (cl.name||'').trim().toLowerCase()===name.toLowerCase());
      await upsertClient({
        name,
        contact_person: String(get('CONTACT','Contact Person','Contact')||'').trim(),
        email: String(get('E-mail address','Email','E-mail')||'').trim(),
        phone: String(get('CELL','Cell','Phone','Tel Number','Mobile')||'').trim(),
        notes: String(get('NOTES','Notes')||'').trim(),
      });
      if(existed) updated++; else imported++;
    }
  }
  return {imported, updated, skipped};
}
function downloadClientTemplate(){
  const sample = [{'ORGANISATION':'Sample Organisation','CONTACT':'Jane Doe','E-mail address':'jane@example.com','CELL':'0771234567','NOTES':''}];
  const ws = XLSX.utils.json_to_sheet(sample); const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'CLIENT TEMPLATE');
  XLSX.writeFile(wb, 'Monomotapa_Client_Import_Template.xlsx');
}
async function importBookingsFromFile(file){
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, {type:'array', cellDates:true});
  let imported = 0, skipped = 0;
  const unmatchedRooms = [];
  let consecutiveFailures = 0;
  let stoppedEarly = null;
  outer:
  for(const sheetName of wb.SheetNames){
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(ws, {defval:''});
    for(const row of rows){
      const get = (...keys)=>{ for(const k of keys){ for(const rk of Object.keys(row)){ if(rk.trim().toLowerCase()===k.toLowerCase()) return row[rk]; } } return ''; };
      const org = String(get('ORGANISATION','Client / Organisation','Client','Name')||'').trim();
      const startRaw = get('START','Event Date','Start Date');
      if(!org || !startRaw){ skipped++; continue; }
      const startISO = excelDateToISO(startRaw) || iso(new Date());
      const endRaw = get('END','End Date');
      const endISO = excelDateToISO(endRaw) || startISO;
      const timeStr = String(get('TIME')||'');
      let start_time='08:00', end_time='17:00';
      const tm = timeStr.match(/(\d{1,2}[:h]?\d{0,2}\s*[ap]?m?)\s*[-–to]+\s*(\d{1,2}[:h]?\d{0,2}\s*[ap]?m?)/i);
      if(tm){ start_time = tm[1].trim(); end_time = tm[2].trim(); }
      const rawRoomName = String(get('VENUE','Room / Venue','Room')||'').trim();
      const roomKey = normalizeRoomKey(rawRoomName);
      const aliasTarget = ROOM_NAME_ALIASES[roomKey];
      const aliasedKey = aliasTarget ? normalizeRoomKey(aliasTarget) : roomKey;
      const matchedRoom = state.rooms.find(r=> normalizeRoomKey(r.name) === aliasedKey)
        || state.rooms.find(r=> aliasedKey && (aliasedKey.includes(normalizeRoomKey(r.name)) || normalizeRoomKey(r.name).includes(aliasedKey)));
      if(!matchedRoom){
        unmatchedRooms.push(rawRoomName || '(blank)');
        skipped++;
        continue; // don't guess a room -- skip this row entirely so it can be added by hand later
      }
      const alreadyExists = liveBookings().some(b=>
        (b.client||'').trim().toLowerCase()===org.toLowerCase() &&
        b.room===matchedRoom.name && b.start_date===startISO
      );
      if(alreadyExists){ skipped++; continue; }
      const draft = {
        client: org,
        contact_person: String(get('CONTACT','Contact Person')||''),
        email: String(get('E-mail address','Email')||''),
        phone: String(get('CELL','Cell','Phone')||''),
        event_name: String(get('TYPE OF FUNCTION','Event','Conference / Event')||''),
        event_type: EVENT_TYPES.find(t=>t.toLowerCase()===String(get('TYPE OF FUNCTION')||'').toLowerCase()) || 'Conference',
        room: matchedRoom.name,
        status: STATUSES.find(s=>s.toLowerCase()===String(get('STATUS')||'').toLowerCase()) || 'Tentative',
        start_date: startISO, end_date: endISO, start_time, end_time,
        delegates: safeCount(get('PAX','Delegates')),
        currency: CURRENCIES.find(c=>c===String(get('CURRENCY')||'').toUpperCase()) || 'USD',
        function_rate: safeRate(get('FUNCTION RATE','Function Rate','Rate')),
        discounted_rate: safeRate(get('DISCOUNTED RATE','Discounted Rate')),
        accommodation_rate:0, nights:0, accommodation_delegates:0,
        payment_status: PAYMENT_STATUSES.find(s=>s.toLowerCase()===String(get('PAYMENT STATUS')||'').toLowerCase()) || 'Pending',
        handled_by: String(get('HANDLED BY')||''),
        notes: String(get('ACCOMMODATION')? 'Accommodation: '+get('ACCOMMODATION') : (get('NOTES')||'')),
      };
      const result = await insertBookingSilent(draft);
      if(!result.ok){
        consecutiveFailures++;
        if(consecutiveFailures >= 3){
          stoppedEarly = result.error;
          break outer; // something's systemically wrong (e.g. session expired) — stop instead of failing on every remaining row
        }
        skipped++;
        continue;
      }
      consecutiveFailures = 0;
      await upsertClient({name: draft.client, contact_person: draft.contact_person, email: draft.email, phone: draft.phone});
      imported++;
    }
  }
  const unmatchedSummary = {};
  unmatchedRooms.forEach(r=> unmatchedSummary[r] = (unmatchedSummary[r]||0)+1);
  return {imported, skipped, unmatchedSummary, stoppedEarly};
}
function exportSummaryExcel(rows, ws){
  const data = rows.map(b=>({
    'Name':b.client, 'Type':b.event_type, 'Covers':b.delegates, 'Venue':b.room,
    'Time': (b.start_time||'')+(b.start_time? '-'+b.end_time:''), 'Function Rate (Actual/Standard)':b.function_rate, 'Discounted Rate':b.discounted_rate||0, 'Rate Applied':effectiveRate(b), 'Currency':b.currency,
    'Function Revenue':functionRevenue(b), 'Accommodation Rate':b.accommodation_rate, 'Nights':b.nights,
    'Number of Delegates':b.accommodation_delegates, 'Accommodation Revenue':accommRevenue(b), 'Payment Status':b.payment_status,
  }));
  const sheet = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, 'WEEKLY SUMMARY');
  XLSX.writeFile(wb, 'Monomotapa_Weekly_Summary_'+iso(ws)+'.xlsx');
}

/* ---------------- Render root ---------------- */
