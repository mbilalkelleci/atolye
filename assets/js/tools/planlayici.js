/* Araç 4: Jüri Planlayıcı — teslime kalan süreyi işlere böler, günlük hedef çıkarır */
(function () {
  const STORE = 'ea.plan.v1';
  const GUNLER = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const SABLON = [
    ['Konsept ve eskizler', 6], ['Plan çizimleri', 8], ['Kesitler', 5], ['Görünüşler', 4], ['3B model', 8],
    ['Render / görseller', 6], ['Pafta tasarımı', 5], ['Maket (lazer kesim + montaj)', 10], ['Baskı ve teslim hazırlığı', 3]
  ];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
  const f1 = v => (Math.round(v * 10) / 10).toLocaleString('tr-TR');
  const uid = () => Math.random().toString(36).slice(2, 9);
  const pad = n => String(n).padStart(2, '0');
  const isoLocal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const dayKey = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  function defaults() {
    const d = new Date(); d.setDate(d.getDate() + 10); d.setHours(10, 0, 0, 0);
    return { deadline: isoLocal(d), weekday: 6, weekend: 8, buffer: 15, tasks: SABLON.map(([name, hours]) => ({ id: uid(), name, hours, done: false })) };
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s && Array.isArray(s.tasks)) return Object.assign(defaults(), s); } catch (e) { /* yok say */ }
    return defaults();
  }
  function save(S) { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* yok say */ } }

  /* Bugünden jüri gününe kadarki çalışma günleri ve kapasiteleri */
  function days(S, now) {
    const dl = new Date(S.deadline);
    const out = [];
    if (!(dl > now)) return out;
    const d = new Date(now); d.setHours(0, 0, 0, 0);
    const end = new Date(dl); end.setHours(0, 0, 0, 0);
    for (let guard = 0; d <= end && guard < 400; guard++) {
      const weekend = d.getDay() === 0 || d.getDay() === 6;
      let cap = weekend ? S.weekend : S.weekday;
      const isToday = dayKey(d) === dayKey(now);
      const isJury = dayKey(d) === dayKey(dl);
      if (isToday) {
        // bugünün kalan kısmı: 09:00–23:00 arası çalışma penceresine göre
        const h = now.getHours() + now.getMinutes() / 60;
        cap *= Math.max(0, Math.min(1, (23 - Math.max(9, h)) / 14));
      }
      if (isJury) {
        // jüri günü: yalnızca jüri saatinden önceki 2 saati say (sabah son kontroller)
        const sabah = Math.max(0, dl.getHours() + dl.getMinutes() / 60 - 8); // 08:00'den jüri saatine kadar
        cap = Math.min(cap, 2, sabah);
      }
      out.push({ date: new Date(d), cap: Math.max(0, cap * (1 - S.buffer / 100)), isToday, isJury });
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  /* İşleri sırayla günlere dağıt */
  function schedule(S, now) {
    const D = days(S, now).map(x => Object.assign(x, { items: [], used: 0 }));
    const todo = S.tasks.filter(t => !t.done && t.hours > 0).map(t => ({ t, left: t.hours }));
    let di = 0;
    for (const w of todo) {
      while (w.left > 1e-6 && di < D.length) {
        const free = D[di].cap - D[di].used;
        if (free <= 0.05) { di++; continue; }
        const take = Math.min(free, w.left);
        D[di].items.push({ name: w.t.name, h: take });
        D[di].used += take; w.left -= take;
      }
    }
    const remaining = todo.reduce((s, w) => s + w.t.hours, 0);
    const capacity = D.reduce((s, d) => s + d.cap, 0);
    const unplaced = todo.reduce((s, w) => s + w.left, 0);
    return { D, remaining, capacity, unplaced };
  }

  function countdown(dl, now) {
    let ms = dl - now;
    if (ms <= 0) return 'Jüri zamanı geldi. Kolay gelsin.';
    const d = Math.floor(ms / 864e5); ms -= d * 864e5;
    const h = Math.floor(ms / 36e5); ms -= h * 36e5;
    const m = Math.floor(ms / 6e4);
    return `${d ? d + ' gün ' : ''}${h} saat ${m} dk`;
  }

  function mount(root) {
    const S = load();
    root.innerHTML = `
    <div class="tp">
      <aside class="tp-side">
        <section class="card">
          <h3><span class="num">1</span>Jüri</h3>
          <label class="lbl" style="margin-top:0">Jüri tarihi ve saati</label>
          <input id="plDeadline" type="datetime-local">
          <div class="countdown" id="plCount"></div>
        </section>
        <section class="card">
          <h3><span class="num">2</span>Çalışma süresi</h3>
          <div class="grid2">
            <label>Hafta içi (saat/gün)<input id="plWeekday" type="number" min="0" max="20" step="0.5"></label>
            <label>Hafta sonu (saat/gün)<input id="plWeekend" type="number" min="0" max="20" step="0.5"></label>
          </div>
          <label class="inline">Yedek pay <input id="plBuffer" type="number" min="0" max="60" step="5" class="w-num"> %</label>
          <p class="hint">Yedek pay, beklenmedik işler (yazıcı bozulması, revizyon…) için her günden ayrılan zamandır.</p>
        </section>
        <section class="card">
          <h3><span class="num">3</span>İşler</h3>
          <div id="plTasks" class="tasks"></div>
          <div class="row gap-s wrap" style="margin-top:10px">
            <button class="btn sm" id="plAdd">+ İş ekle</button>
            <button class="btn ghost sm" id="plReset">Şablona dön</button>
          </div>
          <p class="hint">Saat = o işi bitirmek için gereken (kalan) tahmini süre. Bitenleri işaretle; plan kendini günceller.</p>
        </section>
      </aside>
      <main class="tp-main" id="plMain"></main>
    </div>`;
    const $ = id => root.querySelector('#' + id);

    function renderTasks() {
      $('plTasks').innerHTML = S.tasks.map((t, i) => `
        <div class="task ${t.done ? 'done' : ''}" data-id="${t.id}">
          <input type="checkbox" data-k="done" ${t.done ? 'checked' : ''} title="Bitti">
          <input type="text" data-k="name" value="${esc(t.name)}">
          <input type="number" data-k="hours" min="0" step="0.5" value="${t.hours}" class="hrs" title="Kalan saat">
          <span class="task-btns">
            <button class="icon" data-mv="-1" ${i === 0 ? 'disabled' : ''} title="Yukarı">↑</button>
            <button class="icon" data-mv="1" ${i === S.tasks.length - 1 ? 'disabled' : ''} title="Aşağı">↓</button>
            <button class="icon" data-del title="Sil">×</button>
          </span>
        </div>`).join('');
    }

    function renderMain() {
      const now = new Date();
      const dl = new Date(S.deadline);
      $('plCount').textContent = isNaN(dl) ? '' : 'Jüriye ' + countdown(dl, now);
      if (isNaN(dl) || dl <= now) {
        $('plMain').innerHTML = `<div class="empty"><h2>${isNaN(dl) ? 'Jüri tarihini gir' : 'Jüri tarihi geçmiş'}</h2><p>Soldan jüri tarihini ve saatini seç; plan kendiliğinden çıkar.</p></div>`;
        return;
      }
      const R = schedule(S, now);
      const total = S.tasks.reduce((s, t) => s + (+t.hours || 0), 0);
      const doneH = S.tasks.filter(t => t.done).reduce((s, t) => s + (+t.hours || 0), 0);
      const pct = total ? Math.round(doneH / total * 100) : 0;
      const workDays = R.D.filter(d => d.cap > 0.05).length;
      let status, cls;
      if (R.unplaced > 0.05) {
        const need = workDays ? (R.remaining / workDays) / (1 - S.buffer / 100) : R.remaining;
        cls = 'bad';
        status = `<b>${f1(R.unplaced)} saat yetişmiyor.</b> Ya günde ortalama <b>${f1(need)} saat</b> çalışman gerekiyor ya da bazı işleri sadeleştirmen / yardım alman. En uzun işlere bak: ${S.tasks.filter(t => !t.done).sort((a, b) => b.hours - a.hours).slice(0, 2).map(t => esc(t.name)).join(', ')}.`;
      } else {
        const slack = R.capacity - R.remaining;
        cls = slack < R.capacity * 0.1 ? 'warn' : 'ok';
        status = cls === 'ok'
          ? `<b>Yetişiyor.</b> ${f1(slack)} saatlik boşluğun var (yedek paya ek olarak).`
          : `<b>Yetişiyor ama sıkışık.</b> Sadece ${f1(slack)} saat boşluk var; bir işin uzaması planı kaydırır.`;
      }
      const today = R.D.find(d => d.isToday);
      const todayHtml = today && today.items.length
        ? today.items.map(it => `<li><b>${esc(it.name)}</b> <span class="muted">— ${f1(it.h)} saat</span></li>`).join('')
        : '<li class="muted">Bugün için planlanmış iş yok.</li>';
      $('plMain').innerHTML = `
        <section class="card plan-head">
          <div class="stats">
            <div class="stat"><b>${f1(R.remaining)} sa</b><span>kalan iş</span></div>
            <div class="stat"><b>${f1(R.capacity)} sa</b><span>çalışılabilir süre</span></div>
            <div class="stat"><b>${workDays}</b><span>çalışma günü</span></div>
            <div class="stat"><b>%${pct}</b><span>tamamlandı</span></div>
          </div>
          <div class="progress"><i style="width:${pct}%"></i></div>
          <div class="status ${cls}">${status}</div>
        </section>
        <section class="card today">
          <h3>Bugün</h3>
          <ul>${todayHtml}</ul>
        </section>
        <section class="card">
          <h3>Gün gün plan</h3>
          <div class="days">${R.D.map(d => `
            <div class="day ${d.isToday ? 'is-today' : ''} ${d.isJury ? 'is-jury' : ''}">
              <div class="day-h"><b>${GUNLER[d.date.getDay()]} ${d.date.getDate()} ${AYLAR[d.date.getMonth()]}</b>
                <span class="muted">${d.isJury ? 'JÜRİ' : f1(d.used) + ' / ' + f1(d.cap) + ' sa'}</span></div>
              ${d.isJury ? `<div class="jury">JÜRİ ${pad(dl.getHours())}:${pad(dl.getMinutes())}</div>` : ''}
              <ul>${d.items.map(it => `<li>${esc(it.name)} <span class="muted">${f1(it.h)} sa</span></li>`).join('') || (d.isJury ? '' : '<li class="muted">boş</li>')}</ul>
            </div>`).join('')}</div>
        </section>`;
    }

    function all() { save(S); renderTasks(); renderMain(); }

    $('plDeadline').value = S.deadline; $('plWeekday').value = S.weekday; $('plWeekend').value = S.weekend; $('plBuffer').value = S.buffer;
    $('plDeadline').addEventListener('change', e => { S.deadline = e.target.value; save(S); renderMain(); });
    $('plWeekday').addEventListener('input', e => { S.weekday = Math.max(0, num(e.target.value, 6)); save(S); renderMain(); });
    $('plWeekend').addEventListener('input', e => { S.weekend = Math.max(0, num(e.target.value, 8)); save(S); renderMain(); });
    $('plBuffer').addEventListener('input', e => { S.buffer = Math.min(60, Math.max(0, num(e.target.value, 15))); save(S); renderMain(); });
    $('plTasks').addEventListener('input', e => {
      const row = e.target.closest('.task'); if (!row) return;
      const t = S.tasks.find(x => x.id === row.dataset.id); const k = e.target.dataset.k;
      if (k === 'name') t.name = e.target.value;
      else if (k === 'hours') t.hours = Math.max(0, num(e.target.value, 0));
      save(S); renderMain();
    });
    $('plTasks').addEventListener('change', e => {
      if (e.target.dataset.k !== 'done') return;
      const t = S.tasks.find(x => x.id === e.target.closest('.task').dataset.id);
      t.done = e.target.checked; all();
    });
    $('plTasks').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const i = S.tasks.findIndex(x => x.id === b.closest('.task').dataset.id);
      if (b.dataset.mv) { const j = i + +b.dataset.mv; [S.tasks[i], S.tasks[j]] = [S.tasks[j], S.tasks[i]]; }
      else if (b.hasAttribute('data-del')) S.tasks.splice(i, 1);
      all();
    });
    $('plAdd').addEventListener('click', () => { S.tasks.push({ id: uid(), name: 'Yeni iş', hours: 2, done: false }); all(); const ins = root.querySelectorAll('.task input[data-k="name"]'); ins[ins.length - 1].select(); });
    $('plReset').addEventListener('click', () => { if (confirm('İş listesi şablona dönsün mü? Kendi eklediğin işler silinir.')) { S.tasks = defaults().tasks; all(); } });
    all();
    const timer = setInterval(renderMain, 60 * 1000);
    return () => clearInterval(timer);
  }

  EA.tools = EA.tools || [];
  EA.tools.push({
    id: 'planlayici',
    title: 'Jüri Planlayıcı',
    kisa: 'Jüriye kalan süreyi işlere böler, gün gün planlar.',
    desc: 'Jüriye kalan süreyi işlere böler: gün gün plan, bugünün hedefi ve "yetişir mi?" uyarısı.',
    status: 'ready',
    icon: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="7" width="22" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 13h22M11 4v6M21 4v6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="m11 20 3 3 7-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    mount
  });
})();
