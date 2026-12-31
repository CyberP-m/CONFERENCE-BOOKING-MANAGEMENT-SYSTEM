import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return reply({ error: 'Please sign in.' }, 401);

  const { data: me } = await admin.from('profiles').select('role, active').eq('id', user.id).single();
  if (me?.role !== 'admin' || me.active === false) return reply({ error: 'Admins only.' }, 403);

  const { action, email, full_name, role, userId } = await req.json();

  if (action === 'invite') {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { full_name } });
    if (error) return reply({ error: error.message }, 400);
    const { error: saveError } = await admin.from('profiles').upsert({
      id: data.user.id, email, full_name: full_name || email,
      role: role === 'admin' ? 'admin' : 'coordinator',
    });
    return saveError ? reply({ error: saveError.message }, 400) : reply({ ok: true });
  }
  if (action === 'deactivate' || action === 'reactivate') {
    const { error } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: action === 'deactivate' ? '876000h' : 'none',
    });
    return error ? reply({ error: error.message }, 400) : reply({ ok: true });
  }
  return reply({ error: 'Unknown action.' }, 400);
});
