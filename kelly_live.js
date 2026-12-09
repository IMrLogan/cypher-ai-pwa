(function(){
  const SLIP_KEY = 'cypher_kelly_slip_v1', LIVE_KEY = 'cypher_kelly_live_v1', CFG_KEY = 'cypher_kelly_cfg_v1';
  document.body.insertAdjacentHTML('beforeend', `
    <button id="kellyFab" class="kelly-fab" onclick="abrirKellyModal()"><span>🧾 Boleto Kelly</span><span id="kellyFabCount" class="kelly-fab-badge">0</span></button>
    <div id="kellyModal" onclick="if(event.target===this)cerrarKellyModal()">
      <div class="kelly-sheet">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div><div style="font-weight:900;font-size:1.05rem;">🧾 Boleto Kelly & Seguimiento En Vivo</div><div style="font-size:0.75rem;color:#94a3b8;">Gestión matemática + progreso real estilo Draftea</div></div>
          <button onclick="cerrarKellyModal()" style="background:rgba(148,163,184,0.16);border:none;color:#f8fafc;border-radius:10px;padding:6px 11px;font-weight:800;cursor:pointer;">✕</button>
        </div>
        <div class="kelly-tabs">
          <button id="tabSlipBtn" class="kelly-tab-btn active" onclick="cambiarKellyTab('SLIP')">🎟️ Boleto (<span id="tabSlipNum">0</span>)</button>
          <button id="tabLiveBtn" class="kelly-tab-btn" onclick="cambiarKellyTab('LIVE')">📡 En Vivo (<span id="tabLiveNum">0</span>)</button>
        </div>
        <div id="kellyPanelSlip">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
            <div style="background:#111827;border:1px solid rgba(148,163,184,0.18);border-radius:11px;padding:8px 10px;">
              <label style="display:block;font-size:0.68rem;color:#94a3b8;font-weight:700;">BANKROLL ($ MXN)</label>
              <input id="kellyBankrollInput" type="number" min="50" step="50" value="1000" onchange="guardarConfigKelly()" style="width:100%;background:transparent;border:none;color:#f8fafc;font-weight:900;font-size:0.98rem;margin-top:2px;outline:none;">
            </div>
            <div style="background:#111827;border:1px solid rgba(148,163,184,0.18);border-radius:11px;padding:8px 10px;">
              <label style="display:block;font-size:0.68rem;color:#94a3b8;font-weight:700;">FRACCIÓN KELLY</label>
              <select id="kellyFractionSelect" onchange="guardarConfigKelly()" style="width:100%;background:#111827;border:none;color:#38bdf8;font-weight:800;font-size:0.88rem;margin-top:3px;outline:none;">
                <option value="0.25">0.25x (Conservador)</option><option value="0.5" selected>0.50x (Estándar Pro)</option><option value="1">1.00x (Kelly Completo)</option>
              </select>
            </div>
          </div>
          <div id="kellyLegsContainer"></div><div id="kellySummaryBox"></div>
        </div>
        <div id="kellyPanelLive" style="display:none;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span id="liveLastSync" style="font-size:0.74rem;color:#94a3b8;">Conectando con ESPN...</span>
            <button onclick="refrescarTicketsEnVivo(true)" style="background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.4);color:#38bdf8;border-radius:8px;padding:5px 10px;font-size:0.74rem;font-weight:800;cursor:pointer;">🔄 Actualizar</button>
          </div>
          <div id="kellyLiveContainer"></div>
        </div>
      </div>
    </div>`);

  window.SLIP_ITEM_REGISTRY = window.SLIP_ITEM_REGISTRY || new Map();
  window._kellyTab = 'SLIP'; window._liveCache = {};
  window.loadSlip = () => { try { return JSON.parse(localStorage.getItem(SLIP_KEY) || '[]'); } catch(e) { return []; } };
  window.saveSlip = (a) => { localStorage.setItem(SLIP_KEY, JSON.stringify(a)); actualizarBadgesKelly(); };
  window.loadLiveTickets = () => { try { return JSON.parse(localStorage.getItem(LIVE_KEY) || '[]'); } catch(e) { return []; } };
  window.saveLiveTickets = (a) => { localStorage.setItem(LIVE_KEY, JSON.stringify(a)); actualizarBadgesKelly(); };
  window.loadCfg = () => { try { const c = JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); return { bankroll: Number(c.bankroll || 1000), frac: Number(c.frac || 0.5) }; } catch(e) { return { bankroll: 1000, frac: 0.5 }; } };
  window.guardarConfigKelly = () => { localStorage.setItem(CFG_KEY, JSON.stringify({ bankroll: Math.max(10, Number(document.getElementById('kellyBankrollInput').value || 1000)), frac: Number(document.getElementById('kellyFractionSelect').value || 0.5) })); renderKellySlip(); };

  window.renderSlipBtn = function(item) {
    window.SLIP_ITEM_REGISTRY.set(item.id, item);
    const on = loadSlip().some(x => x.id === item.id), safeId = item.id.replace(/"/g, '&quot;');
    return `<button type="button" class="btn-add-slip ${on ? 'in-slip' : ''}" data-slip-id="${safeId}" onclick="event.stopPropagation(); toggleSlipById(this.getAttribute('data-slip-id'))">${on ? '✓ En Boleto' : '+ Boleto'}</button>`;
  };
  window.toggleSlipById = function(id) {
    const item = window.SLIP_ITEM_REGISTRY.get(id); if (!item) return;
    let slip = loadSlip(); const idx = slip.findIndex(x => x.id === id);
    if (idx >= 0) slip.splice(idx, 1); else slip.push(item);
    saveSlip(slip);
    document.querySelectorAll('[data-slip-id]').forEach(b => { const on = slip.some(x => x.id === b.getAttribute('data-slip-id')); b.classList.toggle('in-slip', on); b.textContent = on ? '✓ En Boleto' : '+ Boleto'; });
    if (document.getElementById('kellyModal').classList.contains('open')) renderKellySlip();
  };
  window.actualizarBadgesKelly = () => {
    const s = loadSlip().length, l = loadLiveTickets().length;
    if (document.getElementById('kellyFabCount')) document.getElementById('kellyFabCount').textContent = s + (l ? ' • 📡' + l : '');
    if (document.getElementById('tabSlipNum')) document.getElementById('tabSlipNum').textContent = s;
    if (document.getElementById('tabLiveNum')) document.getElementById('tabLiveNum').textContent = l;
  };
  window.abrirKellyModal = () => {
    const cfg = loadCfg(); document.getElementById('kellyBankrollInput').value = cfg.bankroll; document.getElementById('kellyFractionSelect').value = String(cfg.frac);
    document.getElementById('kellyModal').classList.add('open'); renderKellySlip();
    if (!loadSlip().length && loadLiveTickets().length) cambiarKellyTab('LIVE');
  };
  window.cerrarKellyModal = () => document.getElementById('kellyModal').classList.remove('open');
  window.cambiarKellyTab = (tab) => {
    window._kellyTab = tab;
    document.getElementById('tabSlipBtn').classList.toggle('active', tab === 'SLIP'); document.getElementById('tabLiveBtn').classList.toggle('active', tab === 'LIVE');
    document.getElementById('kellyPanelSlip').style.display = tab === 'SLIP' ? 'block' : 'none'; document.getElementById('kellyPanelLive').style.display = tab === 'LIVE' ? 'block' : 'none';
    if (tab === 'LIVE') refrescarTicketsEnVivo(false); else renderKellySlip();
  };
  window.renderKellySlip = function() {
    const slip = loadSlip(), cont = document.getElementById('kellyLegsContainer'), sumBox = document.getElementById('kellySummaryBox');
    if (!slip.length) { cont.innerHTML = `<div style="text-align:center;padding:24px 12px;color:#94a3b8;font-size:0.84rem;">Toca <b>+ Boleto</b> en cualquier partido o Player Prop para calcular tu stake Kelly y seguirlo en vivo.</div>`; sumBox.innerHTML = ''; return; }
    cont.innerHTML = slip.map((leg, i) => `<div class="kelly-leg-card"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;"><div><div style="font-size:0.72rem;color:#38bdf8;font-weight:800;">${leg.deporte} • ${leg.partido}</div><div style="font-size:0.88rem;font-weight:800;margin-top:2px;">${leg.jugador ? leg.jugador + ' — ' : ''}${leg.pick}</div><div style="font-size:0.73rem;color:#94a3b8;margin-top:2px;">Prob: <b>${Number(leg.prob).toFixed(1)}%</b> • Cuota: <b>@${Number(leg.cuota).toFixed(2)}</b></div></div><button onclick="eliminarLegSlip(${i})" style="background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.35);color:#fca5a5;border-radius:8px;padding:4px 8px;font-size:0.74rem;font-weight:800;cursor:pointer;">✕</button></div></div>`).join('');
    const cfg = loadCfg(); let cuotaComb = 1.0, probComb = 1.0;
    slip.forEach(l => { cuotaComb *= Math.max(1.05, Number(l.cuota || 1.91)); probComb *= Math.min(0.95, Math.max(0.05, Number(l.prob || 55) / 100)); });
    const b = cuotaComb - 1.0, kellyApplied = Math.min(0.25, (b > 0 ? Math.max(0, (probComb * b - (1.0 - probComb)) / b) : 0) * cfg.frac);
    const stakeMxn = Math.round(cfg.bankroll * kellyApplied), ganNeta = (stakeMxn * cuotaComb - stakeMxn).toFixed(0), edgePct = ((probComb * cuotaComb - 1.0) * 100).toFixed(1);
    sumBox.innerHTML = `<div style="background:linear-gradient(135deg,rgba(16,185,129,0.14),rgba(14,165,233,0.12));border:1px solid rgba(16,185,129,0.4);border-radius:14px;padding:12px;margin-top:10px;"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;margin-bottom:10px;"><div><div style="font-size:0.68rem;color:#94a3b8;">CUOTA TOTAL</div><div style="font-weight:900;font-size:0.98rem;color:#fbbf24;">@${cuotaComb.toFixed(2)}</div></div><div><div style="font-size:0.68rem;color:#94a3b8;">PROB / EDGE</div><div style="font-weight:900;font-size:0.92rem;color:#38bdf8;">${(probComb*100).toFixed(1)}% (${edgePct >= 0 ? '+' : ''}${edgePct}%)</div></div><div><div style="font-size:0.68rem;color:#94a3b8;">STAKE KELLY (${(kellyApplied*100).toFixed(1)}%)</div><div style="font-weight:900;font-size:1.02rem;color:#34d399;">$${stakeMxn} MXN</div></div></div><div style="font-size:0.75rem;color:#cbd5e1;text-align:center;margin-bottom:10px;">Retorno potencial: <b>$${(stakeMxn + Number(ganNeta)).toFixed(0)} MXN</b> (+$${ganNeta} ganancia)</div><button onclick="guardarTicketEnVivo(${cuotaComb.toFixed(2)}, ${stakeMxn})" style="width:100%;background:linear-gradient(135deg,#10b981,#059669);border:none;color:#022c22;font-weight:900;font-size:0.88rem;padding:11px;border-radius:11px;cursor:pointer;">🚀 Guardar Ticket y Seguir Barras en Vivo</button></div>`;
  };
  window.eliminarLegSlip = (i) => { const s = loadSlip(); s.splice(i, 1); saveSlip(s); renderKellySlip(); };
  window.eliminarTicketVivo = (tid) => { saveLiveTickets(loadLiveTickets().filter(t => t.ticket_id !== tid)); renderTicketsEnVivo(); };
  window.guardarTicketEnVivo = (cuotaTotal, stakeMxn) => {
    const slip = loadSlip(); if (!slip.length) return;
    const live = loadLiveTickets(); live.unshift({ ticket_id: 'TK-' + Date.now().toString(36).toUpperCase(), creado: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }), cuota_total: cuotaTotal, stake: stakeMxn, legs: slip });
    saveLiveTickets(live); saveSlip([]); document.querySelectorAll('[data-slip-id]').forEach(b => { b.classList.remove('in-slip'); b.textContent = '+ Boleto'; }); cambiarKellyTab('LIVE');
  };

  const _d0 = new Date(Date.now() - 6*3600*1000).toISOString().slice(0,10).replace(/-/g,'');
  const _d1 = new Date(Date.now() + 18*3600*1000).toISOString().slice(0,10).replace(/-/g,'');
  const ESPN_URLS = {
    NBA: [`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${_d0}`, `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${_d1}`],
    NCAAB: [`https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?groups=50&limit=350&dates=${_d0}`, `https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard?groups=50&limit=350&dates=${_d1}`],
    NFL: ['https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard'],
    NHL: [`https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${_d0}`, `https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard?dates=${_d1}`],
    SOCCER: ['https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard','https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard','https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard','https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard','https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/scoreboard','https://site.api.espn.com/apis/site/v2/sports/soccer/mex.1/scoreboard'],
    UFC: ['https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard']
  };
  const SUMM_URLS = { NBA: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=', NCAAB: 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/summary?event=', NFL: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=', NHL: 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/summary?event=' };
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const teamMatch = (a, b) => { if (!a || !b) return false; if (a.includes(b) || b.includes(a)) return true; const wa = a.split(' ').filter(w => w.length >= 4), wb = b.split(' ').filter(w => w.length >= 4); return wa.some(x => wb.includes(x)); };

  function parseObjetivo(leg) {
    const p = String(leg.pick || ''), pLow = norm(p), numM = p.match(/([+-]?\d+(?:\.\d+)?)/);
    const val = numM ? parseFloat(numM[1]) : null, esUnder = /\b(menos de|under|bajas)\b/i.test(p);
    if (leg.tipo === 'PROP') {
      let statKey = 'points', unit = 'pts';
      if (/asist/i.test(pLow)) { statKey = 'assists'; unit = 'ast'; } else if (/rebot/i.test(pLow)) { statKey = 'rebounds'; unit = 'reb'; } else if (/triple/i.test(pLow)) { statKey = 'threePointFieldGoalsMade'; unit = '3PT'; } else if (/tiros a puerta|tiros al arco|sot/i.test(pLow)) { statKey = 'shotsOnGoal'; unit = 'tiros'; } else if (/gol/i.test(pLow)) { statKey = 'goals'; unit = 'goles'; }
      return { modo: 'PROP', statKey, unit, target: val !== null ? val : 1.0, esUnder };
    }
    const ouM = p.match(/^(.*?)\b(mas de|más de|menos de|over|under)\b\s*(\d+(?:\.\d+)?)/i);
    if (ouM) {
      const pref = norm(ouM[1]).replace(/\b(total|goles|puntos|pts)\b/g, '').trim(), target = parseFloat(ouM[3]);
      if (pref.length >= 3) return { modo: 'TEAM_TOTAL', teamPick: pref, target, esUnder };
      return { modo: 'TOTAL', target, esUnder };
    }
    const spM = p.match(/([+-]\d+(?:\.\d+)?)/);
    return { modo: 'SIDE', teamPick: norm(p.replace(/([+-]\d+(?:\.\d+)?)/g, '').replace(/\b(ml|moneyline|gana|handicap)\b/gi, '')), spread: spM ? parseFloat(spM[1]) : 0.0 };
  }

  async function getEvsDep(dep) {
    const urls = ESPN_URLS[dep]; if (!urls) return [];
    if (!window._liveCache[dep] || Date.now() - window._liveCache[dep].ts > 25000) {
      const res = await Promise.all(urls.map(u => fetch(u).then(r => r.json()).catch(() => ({ events: [] }))));
      window._liveCache[dep] = { ts: Date.now(), evs: res.flatMap(r => r.events || []) };
    }
    return window._liveCache[dep].evs;
  }

  async function evaluarLeg(leg) {
    const obj = parseObjetivo(leg), evs = await getEvsDep(leg.deporte);
    const tk = String(leg.partido || '').split(/\s*(?:@|\bvs\.?\b|\bat\b)\s*/i).map(x => norm(x)).filter(Boolean);
    const ev = evs.find(e => {
      const cs = ((e.competitions && e.competitions[0]) || {}).competitors || [];
      const names = cs.map(c => norm((c.team && c.team.displayName) || (c.athlete && c.athlete.displayName) || ''));
      return tk.length >= 2 && names.some(n => teamMatch(n, tk[0])) && names.some(n => teamMatch(n, tk[1]));
    });
    if (!ev) return { estadoTxt: '⏳ Programado / Sin datos', actualTxt: '0 / ' + (obj.target || '—'), pct: 0, zone: 'zone-red' };

    const comp = ev.competitions[0], st = (comp.status && comp.status.type) || {}, state = st.state || 'pre';
    const reloj = state === 'pre' ? ('🕒 ' + (st.shortDetail || 'Por iniciar')) : (state === 'post' ? ('🏁 ' + (st.shortDetail || 'Final')) : ('🔴 ' + (st.shortDetail || 'En vivo')));
    const cs = comp.competitors || [], c0 = cs[0] || {}, c1 = cs[1] || {};
    const sc0 = Number(c0.score || 0), sc1 = Number(c1.score || 0);
    const n0 = norm((c0.team && c0.team.displayName) || (c0.athlete && c0.athlete.displayName) || '');
    const n1 = norm((c1.team && c1.team.displayName) || (c1.athlete && c1.athlete.displayName) || '');

    if (obj.modo === 'PROP') {
      let cur = 0;
      if (SUMM_URLS[leg.deporte] && state !== 'pre') {
        const ck = leg.deporte + ':' + ev.id;
        if (!window._liveCache[ck] || Date.now() - window._liveCache[ck].ts > 25000) {
          try { window._liveCache[ck] = { ts: Date.now(), data: await (await fetch(SUMM_URLS[leg.deporte] + ev.id)).json() }; } catch(e) {}
        }
        const summ = window._liveCache[ck] && window._liveCache[ck].data, pNorm = norm(leg.jugador), last = pNorm.split(' ').pop();
        ((summ && summ.boxscore && summ.boxscore.players) || []).forEach(g => (g.statistics || []).forEach(sb => {
          const idx = (sb.names || []).indexOf(obj.statKey);
          (sb.athletes || []).forEach(a => { const dn = norm(a.athlete && a.athlete.displayName); if (dn && (dn === pNorm || (last.length >= 4 && dn.includes(last))) && idx >= 0) cur = parseFloat(String((a.stats || [])[idx] || '0').split('-')[0]) || 0; });
        }));
      }
      const meta = Math.ceil(obj.target), pct = Math.min(100, Math.round((cur / Math.max(0.5, obj.target)) * 100));
      return { estadoTxt: `${reloj} • ${cur > obj.target ? '✅ COBRADO' : (pct >= 50 ? '🔥 A punto' : 'En progreso')}`, actualTxt: `${cur} / ${meta}`, pct, zone: cur > obj.target ? 'zone-green' : (pct >= 50 ? 'zone-amber' : 'zone-red') };
    }
    if (obj.modo === 'TEAM_TOTAL') {
      const es0 = teamMatch(n0, obj.teamPick), cur = es0 ? sc0 : sc1, meta = Math.ceil(obj.target);
      const ok = obj.esUnder ? (cur < obj.target && state === 'post') : (cur > obj.target);
      const pct = obj.esUnder ? Math.max(0, Math.min(100, Math.round(((obj.target - cur) / Math.max(0.5, obj.target)) * 100))) : Math.min(100, Math.round((cur / Math.max(0.5, obj.target)) * 100));
      return { estadoTxt: `${reloj} • Marcador ${sc1}-${sc0}`, actualTxt: `${cur} / ${meta}`, pct, zone: ok ? 'zone-green' : (pct >= 50 ? 'zone-amber' : 'zone-red') };
    }
    if (obj.modo === 'TOTAL') {
      const tot = sc0 + sc1, pct = Math.min(100, Math.round((tot / Math.max(1, obj.target)) * 100)), ok = obj.esUnder ? (tot < obj.target && state === 'post') : (tot > obj.target);
      return { estadoTxt: `${reloj} • Marcador ${sc1}-${sc0}`, actualTxt: `${tot} / ${obj.target}`, pct: obj.esUnder ? Math.max(0, 100 - pct) : pct, zone: ok ? 'zone-green' : (pct >= 55 ? 'zone-amber' : 'zone-red') };
    }
    const es0 = teamMatch(n0, obj.teamPick), mi = es0 ? sc0 : sc1, riv = es0 ? sc1 : sc0, m = (mi + obj.spread) - riv;
    const tagM = state === 'pre' ? 'Por iniciar' : (m > 0 ? `✅ Cubriendo (${m >= 0 ? '+' : ''}${m.toFixed(1)})` : (m === 0 ? '⚖️ Empatado' : `⚠️ Abajo (${m.toFixed(1)})`));
    return { estadoTxt: `${reloj} • ${tagM}`, actualTxt: `${mi} - ${riv}`, pct: state === 'pre' ? 0 : Math.max(10, Math.min(100, Math.round(50 + m * 12))), zone: state === 'pre' ? 'zone-red' : (m > 0 ? 'zone-green' : (m === 0 ? 'zone-amber' : 'zone-red')) };
  }

  window.refrescarTicketsEnVivo = async (force) => { if (force) window._liveCache = {}; await renderTicketsEnVivo(); };
  window.renderTicketsEnVivo = async function() {
    const live = loadLiveTickets(), cont = document.getElementById('kellyLiveContainer');
    if (!live.length) { cont.innerHTML = `<div style="text-align:center;padding:24px 12px;color:#94a3b8;font-size:0.84rem;">Aún no tienes tickets guardados en seguimiento en vivo.</div>`; return; }
    let out = '';
    for (const tk of live) {
      let legsH = '';
      for (const l of tk.legs) {
        const p = await evaluarLeg(l), col = p.zone === 'zone-green' ? '#34d399' : (p.zone === 'zone-amber' ? '#fbbf24' : '#f87171');
        legsH += `<div style="padding:8px 0;border-top:1px solid rgba(148,163,184,0.12);"><div style="display:flex;justify-content:space-between;font-size:0.82rem;font-weight:800;"><span>${l.jugador ? l.jugador + ' • ' : ''}${l.pick}</span><span>${p.actualTxt}</span></div><div class="draftea-bar-wrap"><div class="draftea-bar-meta"><span style="color:#94a3b8;">${p.estadoTxt}</span><span style="color:${col};">${p.pct}%</span></div><div class="draftea-bar-track"><div class="draftea-bar-fill ${p.zone}" style="width:${p.pct}%;"></div></div></div></div>`;
      }
      out += `<div class="kelly-leg-card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><div><span style="font-weight:900;font-size:0.84rem;color:#38bdf8;">${tk.ticket_id}</span><span style="font-size:0.74rem;color:#94a3b8;"> • ${tk.creado} • Stake <b>$${tk.stake}</b> (@${tk.cuota_total})</span></div><button onclick="eliminarTicketVivo('${tk.ticket_id}')" style="background:rgba(239,68,68,0.14);border:none;color:#fca5a5;border-radius:7px;padding:3px 7px;font-size:0.72rem;font-weight:800;cursor:pointer;">Borrar</button></div>${legsH}</div>`;
    }
    cont.innerHTML = out;
    if (document.getElementById('liveLastSync')) document.getElementById('liveLastSync').textContent = 'Actualizado: ' + new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };
  setInterval(() => { if (document.getElementById('kellyModal').classList.contains('open') && window._kellyTab === 'LIVE') renderTicketsEnVivo(); }, 30000);
  actualizarBadgesKelly();
})();
