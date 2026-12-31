
const SUPABASE_URL = 'https://jrbdqfvsveklrxdjabwt.supabase.co';

const SUPABASE_ANON_KEY = 'sb_publishable_3xQL4gHD_veW5wN1ULtFug_9Q1FY5fU';

const sb = SUPABASE_URL.startsWith('http')
  ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const DEFAULT_ROOMS_FALLBACK = [
  {id:1,name:'Great Indaba', capacity:200},{id:2,name:'Aquarium', capacity:80},{id:3,name:'Ophir', capacity:60},
  {id:4,name:'Conference Room 1', capacity:40},{id:5,name:'FR4', capacity:20},
  {id:6,name:'FR5', capacity:20},{id:7,name:'17 Boardroom', capacity:16},
  {id:8,name:'16 Mutapa Boardroom', capacity:16},{id:9,name:'16 Mutapa Conference', capacity:40},
];
/* Old names being renamed — used to auto-migrate any existing database rows */
const ROOM_RENAME_MAP = {'Conference Room 1 (NZC)':'Conference Room 1', 'FR4 Breakaway':'FR4', '17 Board Room':'17 Boardroom'};
const NEW_ROOMS_TO_ENSURE = [
  {name:'FR5', capacity:20},{name:'17 Boardroom', capacity:16},
  {name:'16 Mutapa Boardroom', capacity:16},{name:'16 Mutapa Conference', capacity:40},
];
// Alternate/legacy spellings seen in old spreadsheets, mapped to the real current room name.
// Strips spaces/punctuation/casing so "Function Room 1", "functionroom 1", and
// "FR1" all reduce to the same comparable key: "functionroom1" / "fr1" etc.
function normalizeRoomKey(s){
  return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
}
const ROOM_NAME_ALIASES = {
  'fr1':'Conference Room 1', 'functionroom1':'Conference Room 1',
  'gindaba':'Great Indaba',
};
const EVENT_TYPES = ['Conference','Workshop','Training','Meeting','Dinner','Wedding','Other'];
const STATUSES = ['Tentative','Confirmed','Completed','Cancelled'];
const PAYMENT_STATUSES = ['Pending','Invoiced','Purchase Order','Paid'];
const CURRENCIES = ['USD','ZWG'];
const NAV_ITEMS = [
  {id:'dashboard', label:'Dashboard', ic:'&#9673;'},
  {id:'board', label:'Booking board', ic:'&#9638;'},
  {id:'approvals', label:'Approvals', ic:'&#10003;'},
  {id:'list', label:'All bookings', ic:'&#9776;'},
  {id:'clients', label:'Clients', ic:'&#9822;'},
  {id:'archive', label:'Archive', ic:'&#9851;'},
  {id:'activity', label:'Activity log', ic:'&#9998;'},
  {id:'summary', label:'Weekly summary', ic:'&#8981;'},
  {id:'reports', label:'Reports', ic:'&#9636;'},
  {id:'settings', label:'Settings', ic:'&#9881;'},
];

let state = {
  bookings: [],
  rooms: DEFAULT_ROOMS_FALLBACK.map(r=>({...r})),
  clients: [],
  currentUser: null,
  currentUserId: null,
  currentUserRole: 'coordinator',
  view: 'dashboard',
  weekStart: mondayOf(new Date()),
  summaryWeekStart: mondayOf(new Date()),
  filters: {status:'All', room:'All', type:'All', search:''},
  clientFilters: {search:''},
  loaded:false,
  roomSetupIssues: null,
  needsPasswordSetup: false,
  currentUserEmail: null,
  activityLog: [],
  listPageSize: 25,
  listPage: 1,
  archiveSearch: '',
  activitySearch: '',
};

/* ---------------- Auth + data loading ---------------- */
