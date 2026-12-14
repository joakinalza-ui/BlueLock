// ===================================================================
// Modo Entrenamiento: 18 turnos para subir 5 estadísticas (máx. 9.999).
// Cada turno eliges entrenar una estadística, descansar o motivarte.
// Las cartas de apoyo suben de amistad al coincidir contigo, la energía
// condiciona el riesgo de fallo y el estado mental multiplica los puntos.
// ===================================================================

const TOTAL_TURNS = 18;
const MAX_STAT = 9999;
const EVENT_EVERY = 3;

const ICONS = {
    tiro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>',
    regate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18c5 0 3-12 8-12s3 12 8 12"/><circle cx="12" cy="20" r="1.5" fill="currentColor"/></svg>',
    pase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h14"/><path d="M13 6l6 6-6 6"/><circle cx="4" cy="12" r="1.5" fill="currentColor"/></svg>',
    velocidad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L5 14h6l-1 8 8-12h-6z"/></svg>',
    fisico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/></svg>',
};

const STATS = [
    { key: "tiro", name: "Tiro", cost: 16 },
    { key: "regate", name: "Regate", cost: 15 },
    { key: "pase", name: "Pase", cost: 14 },
    { key: "velocidad", name: "Velocidad", cost: 17 },
    { key: "fisico", name: "Físico", cost: 20 },
];

const RANKS = [
    ["G", 0], ["F", 1000], ["E", 2000], ["D", 3000], ["C", 4000],
    ["B", 5000], ["A", 6000], ["S", 7000], ["SS", 8000], ["SSS", 9000],
];

const MOODS = [
    { name: "Bajo", mult: 0.8 },
    { name: "Normal", mult: 1.0 },
    { name: "Motivado", mult: 1.2 },
    { name: "FLOW", mult: 1.5 },
];

const EVENTS = [
    { title: "El capitán te observa", text: "Isagi se queda mirando tus remates desde la banda.", a: { label: "Pedirle consejo", sub: "+500 Tiro", stat: "tiro", pts: 500 }, b: { label: "Ignorarlo y seguir", sub: "Etiqueta «Instinto Egoísta»", tag: "Instinto Egoísta" } },
    { title: "Duelo uno contra uno", text: "Un compañero te reta a superarlo en el regate.", a: { label: "Aceptar el duelo", sub: "+500 Regate", stat: "regate", pts: 500 }, b: { label: "Estudiar sus movimientos", sub: "Etiqueta «Duelista»", tag: "Duelista" } },
    { title: "Sesión de vídeo", text: "El entrenador pone las jugadas del último partido.", a: { label: "Analizar los pases", sub: "+450 Pase", stat: "pase", pts: 450 }, b: { label: "Analizar el campo entero", sub: "Etiqueta «Visión de Juego»", tag: "Visión de Juego" } },
    { title: "Carrera de resistencia", text: "Toca dar vueltas al campo hasta no poder más.", a: { label: "Apretar el ritmo", sub: "+500 Velocidad", stat: "velocidad", pts: 500 }, b: { label: "Controlar la respiración", sub: "Etiqueta «Pulmones de Acero»", tag: "Pulmones de Acero" } },
    { title: "Gimnasio nocturno", text: "La sala de pesas sigue abierta a estas horas.", a: { label: "Subir la carga", sub: "+500 Físico", stat: "fisico", pts: 500 }, b: { label: "Trabajar el equilibrio", sub: "Etiqueta «Cuerpo de Hierro»", tag: "Cuerpo de Hierro" } },
    { title: "Charla con el entrenador", text: "Te cuenta lo que espera de un delantero de verdad.", a: { label: "Escuchar con atención", sub: "+350 Tiro y +350 Pase", multi: [["tiro", 350], ["pase", 350]] }, b: { label: "Responder con ambición", sub: "Etiqueta «Mentalidad Ganadora»", tag: "Mentalidad Ganadora" } },
    { title: "Partidillo callejero", text: "Un grupo de chavales te invita a jugar en la plaza.", a: { label: "Jugar de regateador", sub: "+400 Regate", stat: "regate", pts: 400 }, b: { label: "Jugar de pura intuición", sub: "Etiqueta «Ritmo Callejero»", tag: "Ritmo Callejero" } },
    { title: "Tarde de presión", text: "Todo el equipo mira tu próximo entrenamiento.", a: { label: "Responder con velocidad", sub: "+400 Velocidad", stat: "velocidad", pts: 400 }, b: { label: "Mantener la calma", sub: "Etiqueta «Sangre Fría»", tag: "Sangre Fría" } },
];

const TAG_BONUS = 0.03;

// ---------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------
function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function chance(p) { return Math.random() < p; }
function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = rand(0, i);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
function rankOf(value) {
    let letter = RANKS[0][0];
    for (const [l, min] of RANKS) if (value >= min) letter = l;
    return letter;
}
function rankIndex(value) { return RANKS.findIndex(([l]) => l === rankOf(value)); }
function fmt(n) { return Math.round(n).toLocaleString("es-ES"); }
function clampStat(v) { return Math.max(0, Math.min(MAX_STAT, Math.round(v))); }

// ---------------------------------------------------------------
// Estado
// ---------------------------------------------------------------
let state = null;

function pickSupportCards(hero) {
    const pool = (typeof CHARACTER_ROSTER !== "undefined" ? CHARACTER_ROSTER : [])
        .filter((c) => c.sprite && (!hero || c.id !== hero.id));
    const statsByPosition = {
        DEL: ["tiro", "regate"], MED: ["pase", "regate"], DEF: ["fisico", "velocidad"], POR: ["fisico", "pase"],
    };
    return shuffle(pool).slice(0, 5).map((c) => {
        const options = statsByPosition[c.position] || STATS.map((s) => s.key);
        return { char: c, stat: options[rand(0, options.length - 1)], friend: 0 };
    });
}

function newGame() {
    const hero = typeof getHomeCharacter === "function" ? getHomeCharacter() : null;
    const stats = {};
    STATS.forEach((s) => { stats[s.key] = rand(700, 1300); });
    state = {
        hero,
        turn: 1,
        energy: 100,
        mood: 1,
        stats,
        tags: [],
        cards: pickSupportCards(hero),
        eventsLeft: shuffle(EVENTS).slice(0, 5),
        offer: null,
        busy: false,
        lastRating: 0,
    };
    state.lastRating = rating();
    rollOffer();
}

function rating() {
    const total = STATS.reduce((sum, s) => sum + state.stats[s.key], 0);
    return Math.min(MAX_STAT, Math.floor(total / STATS.length));
}

// Prepara lo que se ve en los botones este turno: puntos base, coste,
// sinergia (1 o 2 estadísticas) y qué cartas de apoyo coinciden dónde.
function rollOffer() {
    const synergyCount = chance(0.4) ? 2 : 1;
    const synergyKeys = shuffle(STATS.map((s) => s.key)).slice(0, synergyCount);
    const offer = {};
    STATS.forEach((s) => {
        offer[s.key] = {
            base: rand(1100, 1550),
            cost: Math.max(8, s.cost + rand(-2, 2)),
            synergy: synergyKeys.includes(s.key),
            mates: [],
        };
    });
    state.cards.forEach((card, i) => {
        const key = chance(0.55) ? card.stat : STATS[rand(0, STATS.length - 1)].key;
        offer[key].mates.push(i);
    });
    state.offer = offer;
}

function supportBonus(key) {
    return state.offer[key].mates.reduce((sum, i) => sum + 0.04 + 0.08 * (state.cards[i].friend / 100), 0);
}

function pointsFor(key) {
    const o = state.offer[key];
    const current = state.stats[key];
    const diminishing = Math.max(0.25, 1 - current / 12000);
    const raw = o.base
        * MOODS[state.mood].mult
        * (o.synergy ? 1.5 : 1)
        * (1 + supportBonus(key))
        * (1 + TAG_BONUS * state.tags.length)
        * diminishing;
    return Math.max(0, Math.min(MAX_STAT - current, Math.round(raw)));
}

function riskFor(key) {
    const low = Math.max(0, 45 - state.energy);
    return Math.min(60, Math.round(4 + low * 0.9));
}

// ---------------------------------------------------------------
// Pintado
// ---------------------------------------------------------------
const $ = (id) => document.getElementById(id);

function renderHeader() {
    $("tr-turn").textContent = Math.min(state.turn, TOTAL_TURNS);

    const r = rating();
    const letter = rankOf(r);
    const medal = $("tr-medal");
    medal.textContent = letter;
    medal.className = `tr-medal r-${letter}`;
    $("tr-rating").textContent = fmt(r);

    const fill = $("tr-energy-fill");
    fill.style.width = `${state.energy}%`;
    fill.classList.toggle("is-mid", state.energy < 60 && state.energy >= 30);
    fill.classList.toggle("is-low", state.energy < 30);
    $("tr-energy-val").textContent = `${Math.round(state.energy)}%`;

    const mood = MOODS[state.mood];
    const chip = $("tr-mood-chip");
    chip.textContent = `${mood.name} x${mood.mult.toFixed(1)}`;
    chip.className = `tr-mood-chip m${state.mood}`;

    // Aura del delantero: más intensa y más dorada según el rango global.
    const idx = RANKS.findIndex(([l]) => l === letter);
    const aura = $("tr-aura");
    const gold = idx >= 7;
    aura.style.setProperty("--aura", gold ? "rgba(255,205,70,0.85)" : idx >= 5 ? "rgba(70,230,190,0.6)" : "rgba(47,139,255,0.55)");
    aura.style.setProperty("--aura-o", String(0.35 + idx * 0.07));
    $("tr-hero-img").style.setProperty("--aura", gold ? "rgba(255,205,70,0.9)" : "rgba(47,139,255,0.7)");
}

function renderStats() {
    $("tr-stats").innerHTML = STATS.map((s) => {
        const v = state.stats[s.key];
        const letter = rankOf(v);
        return `<div class="tr-stat" id="tr-stat-${s.key}">
            <span class="tr-stat-name">${ICONS[s.key]}${s.name}</span>
            <div class="tr-stat-bar"><i class="${v >= 7000 ? "hi" : ""}" style="width:${(v / MAX_STAT) * 100}%"></i></div>
            <span class="tr-stat-val">${fmt(v)}</span>
            <span class="tr-medal r-${letter}">${letter}</span>
        </div>`;
    }).join("");
}

function renderCards() {
    $("tr-cards").innerHTML = state.cards.map((c) => {
        const thumb = resolveAssetPath(getCharacterThumbSprite(c.char));
        const statName = STATS.find((s) => s.key === c.stat).name;
        return `<div class="tr-card${c.friend >= 100 ? " is-max" : ""}" title="${c.char.name}">
            <img class="tr-card-img" src="${thumb}" alt="${c.char.name}">
            <span class="tr-card-stat">${statName.slice(0, 3).toUpperCase()}</span>
            <div class="tr-card-bar"><i style="width:${c.friend}%"></i></div>
            <div class="tr-card-pct">${Math.round(c.friend)}%</div>
        </div>`;
    }).join("");
}

function renderTags() {
    $("tr-tags").innerHTML = state.tags.map((t) => `<span class="tr-tag" title="+3% a los puntos">★ ${t}</span>`).join("");
}

function renderActions() {
    const grid = $("tr-train-grid");
    grid.innerHTML = STATS.map((s) => {
        const o = state.offer[s.key];
        const pts = pointsFor(s.key);
        const risk = riskFor(s.key);
        const mates = o.mates.map((i) => `<img src="${resolveAssetPath(getCharacterThumbSprite(state.cards[i].char))}" alt="">`).join("");
        return `<button class="tr-train${o.synergy ? " has-synergy" : ""}" type="button" data-stat="${s.key}" ${state.energy <= 0 || state.busy ? "disabled" : ""}>
            ${o.synergy ? '<span class="tr-spark">¡Sinergia!</span>' : ""}
            <span class="tr-train-mates">${mates}</span>
            ${ICONS[s.key]}
            <span class="tr-train-name">${s.name}</span>
            <span class="tr-train-pts">+${fmt(pts)}</span>
            <span class="tr-train-meta">⚡ −${o.cost}%<br><span class="risk${risk >= 25 ? " hot" : ""}">⚠ ${risk}%</span></span>
        </button>`;
    }).join("");
    $("tr-rest").disabled = state.busy;
    $("tr-motiv").disabled = state.busy;
}

function renderAll() {
    renderHeader();
    renderStats();
    renderCards();
    renderTags();
    renderActions();
}

// ---------------------------------------------------------------
// Efectos
// ---------------------------------------------------------------
function floatText(text, kind) {
    const el = document.createElement("span");
    el.className = `tr-float${kind ? " is-" + kind : ""}`;
    el.textContent = text;
    el.style.marginLeft = `${rand(-40, 40)}px`;
    $("tr-floaters").appendChild(el);
    setTimeout(() => el.remove(), 1250);
}

function shake() {
    const s = $("tr-screen");
    s.classList.remove("is-shaking");
    void s.offsetWidth;
    s.classList.add("is-shaking");
}

function goldFlash() {
    const h = $("tr-hero");
    h.classList.remove("is-gold-flash");
    void h.offsetWidth;
    h.classList.add("is-gold-flash");
}

function toast(text) {
    const t = $("training-toast");
    t.textContent = text;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.hidden = true; }, 1800);
}

// ---------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------
function checkRankUps(before) {
    let gold = false;
    STATS.forEach((s) => {
        if (rankIndex(state.stats[s.key]) > rankIndex(before.stats[s.key])) {
            toast(`${s.name}: rango ${rankOf(state.stats[s.key])}`);
            if (rankIndex(state.stats[s.key]) >= 7) gold = true;
        }
    });
    const nowR = rating();
    if (rankIndex(nowR) > rankIndex(before.rating)) {
        toast(`¡Valoración global ${rankOf(nowR)}!`);
        if (rankIndex(nowR) >= 7) gold = true;
    }
    if (gold) goldFlash();
}

function snapshot() {
    return { stats: { ...state.stats }, rating: rating() };
}

function doTrain(key) {
    if (state.busy || state.energy <= 0) return;
    state.busy = true;
    const before = snapshot();
    const o = state.offer[key];
    const def = STATS.find((s) => s.key === key);
    const risk = riskFor(key);
    const pts = pointsFor(key);
    const failed = chance(risk / 100);

    if (failed) {
        const small = Math.round(pts * 0.2);
        state.stats[key] = clampStat(state.stats[key] + small);
        state.energy = Math.max(0, state.energy - o.cost - 6);
        state.mood = Math.max(0, state.mood - 1);
        shake();
        floatText("¡Fallo!", "bad");
        if (small > 0) setTimeout(() => floatText(`+${fmt(small)} ${def.name}`, "info"), 220);
    } else {
        state.stats[key] = clampStat(state.stats[key] + pts);
        state.energy = Math.max(0, state.energy - o.cost);
        o.mates.forEach((i) => { state.cards[i].friend = Math.min(100, state.cards[i].friend + rand(9, 15)); });
        floatText(`+${fmt(pts)} ${def.name}`);
        if (o.synergy) setTimeout(() => floatText("¡Sinergia!", "info"), 200);
        if (state.mood >= 2 && chance(0.25)) {
            state.mood -= 1;
            setTimeout(() => floatText("Estado mental ▼", "info"), 420);
        }
    }

    renderAll();
    const row = $(`tr-stat-${key}`);
    if (row) row.classList.add("is-up");
    checkRankUps(before);
    setTimeout(endTurn, 850);
}

function doRest() {
    if (state.busy) return;
    state.busy = true;
    const gain = rand(35, 55);
    state.energy = Math.min(100, state.energy + gain);
    floatText(`+${gain}% energía`, "info");
    if (state.mood < 3 && chance(0.35)) {
        state.mood += 1;
        setTimeout(() => floatText("Estado mental ▲", "info"), 300);
    }
    renderAll();
    setTimeout(endTurn, 800);
}

function doMotivate() {
    if (state.busy) return;
    state.busy = true;
    if (state.mood < 3) state.mood += 1;
    state.energy = Math.min(100, state.energy + 15);
    floatText(state.mood === 3 ? "¡FLOW!" : "Estado mental ▲", "info");
    setTimeout(() => floatText("+15% energía", "info"), 250);
    renderAll();
    setTimeout(endTurn, 800);
}

function endTurn() {
    const completed = state.turn;
    if (completed >= TOTAL_TURNS) {
        showFinal();
        return;
    }
    state.turn += 1;
    state.busy = false;
    rollOffer();
    renderAll();
    if (completed % EVENT_EVERY === 0 && state.eventsLeft.length) openEvent();
}

// ---------------------------------------------------------------
// Eventos y final
// ---------------------------------------------------------------
function openEvent() {
    const ev = state.eventsLeft.shift();
    state.busy = true;
    renderActions();
    $("tr-event-title").textContent = ev.title;
    $("tr-event-text").textContent = ev.text;
    const box = $("tr-event-choices");
    box.innerHTML = "";
    [ev.a, ev.b].forEach((opt) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tr-choice";
        btn.innerHTML = `<b>${opt.label}</b><span>${opt.sub}</span>`;
        btn.addEventListener("click", () => applyEventChoice(opt));
        box.appendChild(btn);
    });
    $("tr-event").hidden = false;
}

function applyEventChoice(opt) {
    const before = snapshot();
    $("tr-event").hidden = true;
    if (opt.tag) {
        if (!state.tags.includes(opt.tag)) state.tags.push(opt.tag);
        floatText(`★ ${opt.tag}`, "info");
    } else {
        const list = opt.multi || [[opt.stat, opt.pts]];
        list.forEach(([k, p]) => { state.stats[k] = clampStat(state.stats[k] + p); });
        list.forEach(([k, p], i) => setTimeout(() => floatText(`+${p} ${STATS.find((s) => s.key === k).name}`), i * 200));
    }
    state.busy = false;
    renderAll();
    checkRankUps(before);
}

function showFinal() {
    const r = rating();
    const letter = rankOf(r);
    const medal = $("tr-final-medal");
    medal.textContent = letter;
    medal.className = `tr-final-medal r-${letter}`;
    $("tr-final-rating").textContent = fmt(r);
    $("tr-final-stats").innerHTML = STATS.map((s) => {
        const v = state.stats[s.key];
        const l = rankOf(v);
        return `<div class="tr-final-row"><span>${s.name}</span><span class="v">${fmt(v)}</span><span class="tr-medal r-${l}">${l}</span></div>`;
    }).join("");
    $("tr-final-tags").innerHTML = state.tags.map((t) => `<span class="tr-tag">★ ${t}</span>`).join("");
    $("tr-final").hidden = false;
    if (rankIndex(r) >= 7) goldFlash();
}

// ---------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------
function setHeroImage() {
    const hero = $("tr-hero");
    const img = $("tr-hero-img");
    hero.classList.remove("no-img");
    $("tr-hero-name").textContent = state.hero ? state.hero.name : "Delantero";
    if (state.hero && state.hero.sprite) {
        img.onerror = () => hero.classList.add("no-img");
        img.src = resolveAssetPath(state.hero.sprite);
    } else {
        hero.classList.add("no-img");
    }
}

function startRun() {
    $("tr-final").hidden = true;
    $("tr-event").hidden = true;
    newGame();
    setHeroImage();
    renderAll();
}

document.addEventListener("DOMContentLoaded", () => {
    $("tr-train-grid").addEventListener("click", (e) => {
        const btn = e.target.closest(".tr-train");
        if (btn && !btn.disabled) { doTrain(btn.dataset.stat); }
    });
    $("tr-rest").addEventListener("click", doRest);
    $("tr-motiv").addEventListener("click", doMotivate);
    $("tr-again").addEventListener("click", startRun);

    startRun();
});
