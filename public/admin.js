// SmallTube admin page logic (Update 78: extracted verbatim from admin.html
// so the Content-Security-Policy can use script-src 'self' with no
// 'unsafe-inline'. The inline <style> in admin.html stays — style-src
// allows 'unsafe-inline' because index.html uses inline style="" attrs.)
const $ = (id) => document.getElementById(id);
async function api(path, opts) {
  const r = await fetch(path, opts);
  let d = {};
  try { d = await r.json(); } catch (e) { /* ignore */ }
  if (!r.ok) throw new Error(d.error || ('request failed (' + r.status + ')'));
  return d;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function card(s) {
  const when = s.created_at ? new Date(s.created_at).toLocaleString() : '';
  const subs = s.subs_check != null ? Number(s.subs_check).toLocaleString() + ' subscribers (server-checked)' : 'subs not checked — verify by hand';
  // Update 70: three types. Channel cards lead with the URL (the form
  // no longer asks for a name) and show a name only if an old
  // suggestion actually has one. Bug cards show the description, where
  // it happened, and contact details if given.
  const typeLabel = s.type === 'channel' ? 'Channel suggestion' : s.type === 'bug' ? 'Bug report' : 'Comment / feedback';
  const body = s.type === 'channel'
    ? `<div class="field"><span class="label">YouTube URL</span><br><strong>${esc(s.channel_url || '(none given)')}</strong>${s.channel_name ? '<br><span class="label">Name (from an older suggestion)</span><br>' + esc(s.channel_name) : ''}</div>
       <div class="field"><span class="label">Sub-genre</span><br>${esc(s.genre || '(none given)')}</div>
       <div class="field"><span class="label">Why it fits</span><br>${esc(s.message || '(none given)')}</div>
       <div class="field"><span class="label">Subs check</span><br>${esc(subs)}</div>`
    : s.type === 'bug'
    ? `<div class="field"><span class="label">What happened?</span><br>${esc(s.message || '')}</div>
       <div class="field"><span class="label">Where it happened</span><br>${esc(s.where_happened || '(not given)')}</div>
       ${s.name ? `<div class="field"><span class="label">Name</span><br>${esc(s.name)}</div>` : ''}
       ${s.email ? `<div class="field"><span class="label">Email</span><br>${esc(s.email)}</div>` : ''}`
    : `<div class="field"><span class="label">Comment</span><br>${esc(s.message || '')}</div>
       ${s.name ? `<div class="field"><span class="label">Name</span><br>${esc(s.name)}</div>` : ''}
       ${s.email ? `<div class="field"><span class="label">Email</span><br>${esc(s.email)}</div>` : ''}`;
  return `<div class="card ${esc(s.status)}">
    <h2>${typeLabel}<span class="pill ${esc(s.status)}">${esc(s.status)}</span></h2>
    <p class="meta">#${esc(s.id)} · ${esc(when)}</p>
    ${body}
    <p>
      ${s.type === 'channel' ? '<button data-act="approved">Approve — add to channels.json review queue</button>' : ''}
      <button data-act="reviewed">Mark reviewed</button>
      <button data-act="rejected">Reject</button>
      <button data-act="pending">Back to pending</button>
    </p>
  </div>`;
}
async function loadList() {
  const d = await api('/api/admin/suggestions');
  const items = d.suggestions || [];
  $('countLine').textContent = items.length + ' suggestion' + (items.length === 1 ? '' : 's') + ' · ' + items.filter((s) => s.status === 'pending').length + ' pending';
  $('list').innerHTML = items.length ? items.map(card).join('') : '<p class="meta">No suggestions yet.</p>';
  $('list').querySelectorAll('.card').forEach((el, i) => {
    el.querySelectorAll('button[data-act]').forEach((b) => {
      b.onclick = async () => {
        try { await api('/api/admin/suggestions/' + items[i].id + '/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: b.dataset.act }) }); await loadList(); }
        catch (e) { alert(e.message); }
      };
    });
  });
}
async function init() {
  try {
    const h = await api('/api/health');
    if (!h.adminEnabled) { $('disabledBox').hidden = false; return; }
  } catch (e) { /* health failed — still try the list, it will say why */ }
  try {
    await loadList();
    $('listBox').hidden = false;
  } catch (e) {
    $('loginBox').hidden = false;
    if (e.message && !/not authorized/i.test(e.message)) { $('loginError').hidden = false; $('loginError').textContent = e.message; }
  }
}
$('loginBtn').onclick = async () => {
  try {
    await api('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('pw').value }) });
    $('loginBox').hidden = true; $('loginError').hidden = true; $('listBox').hidden = false;
    await loadList();
  } catch (e) { $('loginError').hidden = false; $('loginError').textContent = e.message; }
};
$('pw').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('loginBtn').click(); });
$('refreshBtn').onclick = () => loadList().catch((e) => alert(e.message));
$('logoutBtn').onclick = async () => {
  try { await api('/api/admin/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
  $('listBox').hidden = true; $('loginBox').hidden = false; $('pw').value = '';
};
init();
