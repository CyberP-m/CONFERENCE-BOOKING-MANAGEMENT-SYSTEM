function mondayOf(d){ const x=new Date(d); const day=x.getDay(); x.setDate(x.getDate()+(day===0?-6:1-day)); x.setHours(0,0,0,0); return x; }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }
function iso(d){ const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0'); return `${y}-${m}-${day}`; }
function fmtDate(d){ return d.toLocaleDateString('en-GB',{weekday:'short', day:'numeric', month:'short'}); }
function fmtDateLong(d){ return d.toLocaleDateString('en-GB',{day:'numeric', month:'long', year:'numeric'}); }
function money(n, cur){ n = Number(n)||0; return (cur||'USD')+' '+n.toLocaleString(undefined,{minimumFractionDigits:0, maximumFractionDigits:2}); }
function roomCap(name){ const r = state.rooms.find(r=>r.name===name); return r? r.capacity : 0; }
function displayId(b){ return 'MNH-'+String(b.booking_no||0).padStart(4,'0'); }
function overlaps(aStart,aEnd,bStart,bEnd){ return aStart <= bEnd && bStart <= aEnd; }
function timeOverlap(aS,aE,bS,bE){ return aS < bE && bS < aE; }
function findConflicts(booking){
  return liveBookings().filter(b=>{
    if(b.id===booking.id) return false;
    if(b.room !== booking.room) return false;
    if(b.status==='Cancelled' || booking.status==='Cancelled') return false;
    if(!overlaps(booking.start_date, booking.end_date, b.start_date, b.end_date)) return false;
    return timeOverlap(booking.start_time||'00:00', booking.end_time||'23:59', b.start_time||'00:00', b.end_time||'23:59');
  });
}
function effectiveRate(b){ const disc = Number(b.discounted_rate)||0; return disc>0 ? disc : (Number(b.function_rate)||0); }
function functionRevenue(b){ return effectiveRate(b) * (Number(b.delegates)||0); }
function accommRevenue(b){ return (Number(b.accommodation_rate)||0) * (Number(b.nights)||0) * (Number(b.accommodation_delegates)||0); }
function isInWeek(b, weekStart){ const ws=iso(weekStart), we=iso(addDays(weekStart,6)); return overlaps(b.start_date, b.end_date, ws, we); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function openLightbox(src, alt){
  const ov = document.createElement('div');
  ov.className = 'lightbox-overlay';
  ov.innerHTML = `<img src="${src}" alt="${esc(alt||'Property photo')}">`;
  ov.addEventListener('click', ()=> ov.remove());
  document.addEventListener('keydown', function escClose(e){ if(e.key==='Escape'){ ov.remove(); document.removeEventListener('keydown', escClose); } });
  document.body.appendChild(ov);
}
