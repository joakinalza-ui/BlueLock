// ===================================================================
// Sala de Entrenamiento: eliges a un jugador y hasta 4 apoyos de tu
// colección, y tienes 24 turnos para subir sus 6 estadísticas. Hay un
// partido tras los turnos 6, 12 y 18 y tres finales al terminar. Si
// pierdes, el entrenamiento acaba ahí y el jugador se guarda tal como
// está. Cada entrenamiento crea un jugador entrenado NUEVO.
// Cada apoyo tiene sus cartas: en sus prácticas se mejora más (azul) o
// mucho más (dorada).
// ===================================================================

const TOTAL_TURNS = 24;
const INTERIM_TURNS = [6, 12, 18];
const FINAL_MATCHES = 3;
const MAX_SUPPORTS = 4;
const RUN_KEY = "bl_training_run";
const SUPPORTS_KEY = "bl_training_supports";

// Las 5 tarjetas, siempre en este orden. Cada una se llama como su
// estadística y sube las seis: la principal mucho (12), una segunda algo
// (6) y las otras cuatro menos (4). Son los puntos base antes de
// multiplicadores.
const PRACTICE_ORDER = ["fisico", "velocidad", "tecnica", "tiro", "inteligencia"];
const PRACTICES = {
    fisico: { name: "Físico", gains: { fisico: 12, resistencia: 6, velocidad: 4, tecnica: 4, inteligencia: 4, tiro: 4 } },
    velocidad: { name: "Velocidad", gains: { velocidad: 12, resistencia: 6, fisico: 4, tecnica: 4, inteligencia: 4, tiro: 4 } },
    tecnica: { name: "Técnica", gains: { tecnica: 12, velocidad: 6, resistencia: 4, fisico: 4, inteligencia: 4, tiro: 4 } },
    tiro: { name: "Tiro", gains: { tiro: 12, fisico: 6, resistencia: 4, velocidad: 4, tecnica: 4, inteligencia: 4 } },
    inteligencia: { name: "Inteligencia", gains: { inteligencia: 12, tecnica: 6, resistencia: 4, velocidad: 4, fisico: 4, tiro: 4 } },
};

const CONDITIONS = [
    { name: "Extrema", gain: 1.3, match: 1.06 },
    { name: "Genial", gain: 1.15, match: 1.03 },
    { name: "Buena", gain: 1, match: 1 },
    { name: "Regular", gain: 0.75, match: 0.95 },
    { name: "Mala", gain: 0.25, match: 0.9 },
];

// Fuerza de cada rival (3 intermedios y 3 finales): base + por_inicio × la
// media de las estadísticas del jugador al empezar. Así un entrenamiento
// con un equipo de referencia (4 apoyos de su nivel) gana el primer partido
// con un 90% y llega a las finales con un 70%; sin apoyos o con apoyos
// flojos cuesta más, y con apoyos buenos menos.
const RIVAL_BASE = [54, 221, 414, 694, 713, 756];
const RIVAL_PER_START = [1.51, 2.64, 3.29, 4.21, 4.1, 3.89];
// Todo lo que sube en un entrenamiento (prácticas, descanso, partidos,
// FLOW y bonus de campeón) se multiplica por esto, para llegar a la escala
// de 0 a 9999 de las estadísticas: con el mejor equipo posible (un 3★ Nv.100
// con 4 apoyos 3★ Nv.100) se llega a la S y la SS queda casi perfecta.
const POINTS_SCALE = 2.1;
// Cerca del tope cuesta más: a partir de "start" lo que sube una práctica
// va bajando hasta "min" (la fracción que queda) justo en el 9999, así
// que llegar a tener muchas estadísticas al máximo es muy difícil.
const STAT_FALLOFF = { start: 4500, min: 0.1 };
const RARITY_GROWTH = { 1: 0.9, 2: 0.95, 3: 1 };
const RUN_VERSION = 6;
// Repetir una práctica la sube de nivel (cada 3 veces).
const PRACTICE_MAX_LEVEL = 5;
const PRACTICE_USES_PER_LEVEL = 3;
const PRACTICE_LEVEL_BONUS = 0.07;
// Con 3 apoyos o más en la misma práctica hay Unión.
const UNION_MATES = 3;
const UNION_BONUS = 1.25;
// Práctica Reto: rinde más pero cansa seguro (salvo gran éxito).
const CHALLENGE_CHANCE = 0.25;
const CHALLENGE_BONUS = 1.5;
const REDRAWS = 3;
// Descansar casi siempre deja la condición en Extrema.
const REST_EXTREME_CHANCE = 0.95;
// El FLOW se carga entrenando bien y estalla antes de las finales.
const FLOW_THRESHOLDS = [5, 10, 15];
const FLOW_BONUS = [0, 12, 24, 40];

let run = null;
let busy = false;
let pickedHeroId = null;
let pickedSupports = [];
// Práctica marcada: un toque la enseña y el segundo la entrena.
let selected = null;


const $ = (id) => document.getElementById(id);
const statLabel = (key) => TRAINED_STATS.find((s) => s.key === key).label;
const rand = (min, max) => min + Math.random() * (max - min);
const chance = (p) => Math.random() < p;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function getCharacter(id) {
    return CHARACTERS_DATA.find((c) => c.id === id) || null;
}

function thumbOf(character) {
    return resolveAssetPath(character.sprite ? getCharacterThumbSprite(character) : PLAYER_DETAIL_PLACEHOLDER);
}

function getFalloff(value) {
    const { start, min } = STAT_FALLOFF;
    if (value <= start) return 1;
    return Math.max(min, 1 - (1 - min) * (value - start) / (STAT_MAX - start));
}

// Las habilidades de entrenamiento del jugador entrenado valen enteras y
// las de cada apoyo (las que ya tiene abiertas por su nivel) la mitad;
// todas se suman.
const SUPPORT_SKILL_SHARE = 0.5;

function getRunSkillWeights() {
    return [[run.heroId, 1], ...run.supports.map((id) => [id, SUPPORT_SKILL_SHARE])]
        .map(([id, share]) => [getCharacter(id), share])
        .filter(([character]) => character);
}

function getRunSkillGain(statKey, practiceStat) {
    return getRunSkillWeights().reduce((sum, [c, share]) => sum + share * getSkillGainBonus(c, statKey, practiceStat), 0);
}

function getRunSkillTotal(kind) {
    return getRunSkillWeights().reduce((sum, [c, share]) => sum + share * getSkillTotal(c, kind), 0);
}

// El nivel del jugador acelera su mejora (el doble en el nivel 100).
function getLevelFactor(characterId) {
    return 1 + getCharacterLevel(characterId) / LEVEL_MAX;
}

function getPracticeLevel(stat) {
    const uses = (run.uses && run.uses[stat]) || 0;
    return Math.min(PRACTICE_MAX_LEVEL, 1 + Math.floor(uses / PRACTICE_USES_PER_LEVEL));
}

function getFlowLevel(points) {
    return FLOW_THRESHOLDS.filter((need) => points >= need).length;
}

function getOwnedCharacters() {
    return CHARACTERS_DATA.filter(isCharacterUnlocked).sort((a, b) =>
        getCharacterLevel(b.id) - getCharacterLevel(a.id) || b.rarity - a.rarity || a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------
// Selección de jugador y apoyos
// ---------------------------------------------------------------
function showScreen(id) {
    ["tr-pick-hero", "tr-pick-support", "tr-run"].forEach((screen) => {
        $(screen).hidden = screen !== id;
    });
    window.scrollTo(0, 0);
}

function buildPickCard(character) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "tr-pick";
    card.dataset.id = character.id;
    card.innerHTML = `
        <img src="${thumbOf(character)}" alt="" draggable="false">
        ${buildTypeBadge(character, "pick-type")}
        <span class="tr-pick-stars">${"★".repeat(character.rarity)}</span>
        <span class="tr-pick-name">${character.name}</span>
        <span class="tr-pick-info">Nv. ${getCharacterLevel(character.id)}</span>
    `;
    return card;
}

// Los apoyos ya no enseñan cartas ni bono (se borraron para rehacerlos).
function buildSupportPickCard(character) {
    return buildPickCard(character);
}

function getStartBonuses(supportIds) {
    const totals = {};
    supportIds.forEach((id) => {
        const bonus = getSupportStartBonus(getCharacter(id));
        if (bonus.points) totals[bonus.stat] = (totals[bonus.stat] || 0) + bonus.points;
    });
    return totals;
}

function showHeroPicker() {
    const grid = $("tr-hero-grid");
    const owned = getOwnedCharacters();
    grid.innerHTML = owned.length ? "" : '<p class="tr-empty">Todavía no tienes jugadores. Consigue alguno en el Gacha.</p>';
    owned.forEach((character) => {
        const card = buildPickCard(character);
        card.addEventListener("click", () => {
            pickedHeroId = character.id;
            showSupportPicker();
        });
        grid.appendChild(card);
    });
    showScreen("tr-pick-hero");
}

function getSupportOptions() {
    return getOwnedCharacters().filter((c) => c.id !== pickedHeroId);
}

function showSupportPicker() {
    const options = getSupportOptions();
    let last = [];
    try {
        last = JSON.parse(localStorage.getItem(SUPPORTS_KEY)) || [];
    } catch (e) {
        last = [];
    }
    pickedSupports = last.filter((id) => options.some((c) => c.id === id)).slice(0, MAX_SUPPORTS);
    $("tr-support-hero").textContent = getCharacter(pickedHeroId).name;
    showScreen("tr-pick-support");
    renderSupportPicker();
}

function toggleSupport(id) {
    if (pickedSupports.includes(id)) pickedSupports = pickedSupports.filter((x) => x !== id);
    else if (pickedSupports.length < MAX_SUPPORTS) pickedSupports.push(id);
    renderSupportPicker();
}

function renderSupportPicker() {
    const options = getSupportOptions();
    const needed = Math.min(MAX_SUPPORTS, options.length);

    const slots = $("tr-slots");
    slots.innerHTML = "";
    for (let i = 0; i < MAX_SUPPORTS; i++) {
        const id = pickedSupports[i];
        const slot = document.createElement("button");
        slot.type = "button";
        slot.className = "tr-slot" + (id ? " is-full" : "");
        slot.innerHTML = id ? `<img src="${thumbOf(getCharacter(id))}" alt="">` : "+";
        if (id) slot.addEventListener("click", () => toggleSupport(id));
        slots.appendChild(slot);
    }

    const grid = $("tr-support-grid");
    grid.innerHTML = options.length ? "" : '<p class="tr-empty">No tienes más jugadores: entrenarás sin apoyos.</p>';
    options.forEach((character) => {
        const card = buildSupportPickCard(character);
        if (pickedSupports.includes(character.id)) card.classList.add("is-selected");
        card.addEventListener("click", () => toggleSupport(character.id));
        grid.appendChild(card);
    });

    const totals = getStartBonuses(pickedSupports);
    const text = TRAINED_STATS.filter((stat) => totals[stat.key]).map((stat) => `+${totals[stat.key]} ${stat.label}`).join(" · ");
    $("tr-bonus").textContent = text ? `Al empezar: ${text}` : "";
    const start = $("tr-start");
    start.disabled = pickedSupports.length < needed;
    start.textContent = start.disabled ? `Faltan ${needed - pickedSupports.length}` : "Comenzar";
}

// ---------------------------------------------------------------
// La partida
// ---------------------------------------------------------------
function saveRun() {
    localStorage.setItem(RUN_KEY, JSON.stringify(run));
}

function loadRun() {
    try {
        const saved = JSON.parse(localStorage.getItem(RUN_KEY));
        if (!saved || !getCharacter(saved.heroId) || !saved.offer) return null;
        // Un entrenamiento a medias de una versión anterior sigue, con lo
        // nuevo desde el turno actual.
        if (saved.v !== RUN_VERSION) {
            delete saved.skills;
            saved.v = RUN_VERSION;
            saved.uses = saved.uses || {};
            saved.flow = saved.flow || 0;
            if (saved.redraws === undefined) saved.redraws = REDRAWS;
            run = saved;
            saved.offer = rollOffer();
            localStorage.setItem(RUN_KEY, JSON.stringify(saved));
        }
        return saved;
    } catch (e) {
        return null;
    }
}

function startRun() {
    localStorage.setItem(SUPPORTS_KEY, JSON.stringify(pickedSupports));
    const hero = getCharacter(pickedHeroId);
    const six = getBaseStats(hero, getCharacterLevel(hero.id));
    Object.entries(getStartBonuses(pickedSupports)).forEach(([key, points]) => {
        six[key] = Math.min(STAT_MAX, six[key] + points);
    });
    run = { v: RUN_VERSION, heroId: hero.id, supports: pickedSupports.slice(), turn: 1, condition: 1, startAvg: getTrainedAverage(six), six, pendingMatch: null, offer: null, uses: {}, flow: 0, redraws: REDRAWS };
    run.offer = rollOffer();
    saveRun();
    showRun();
}

// Lo que ganaría cada una de las 5 prácticas de este turno.
function rollOffer() {
    const hero = getCharacter(run.heroId);
    const growthRatios = getGrowthRatios(hero);
    const cards = PRACTICE_ORDER.map((key) => ({ stat: key, mates: [], gold: false, gains: {} }));

    // Cada apoyo suele aparecer en una práctica, a veces atraído por las
    // de sus cartas.
    run.supports.forEach((id) => {
        const support = getCharacter(id);
        if (!support || !chance(0.8)) return;
        const own = cards.filter((c) => getSupportCardType(support, c.stat));
        const card = own.length && chance(0.3) ? pick(own) : pick(cards);
        card.mates.push({ id, card: getSupportCardType(support, card.stat) });
    });
    // Si un apoyo o el propio jugador entrenado trae una tarjeta de esta
    // práctica, lo que sube se multiplica (dorada x3, negra x5); con
    // varias vale la mejor.
    cards.forEach((card) => {
        card.multiplier = Math.max(1, CARD_MULTIPLIER[getSupportCardType(hero, card.stat)] || 1, ...card.mates.map((mate) => CARD_MULTIPLIER[mate.card] || 1));
        card.gold = card.multiplier > 1;
    });

    const speed = getLevelFactor(hero.id) * RARITY_GROWTH[hero.rarity] * CONDITIONS[run.condition].gain;
    // Como mucho una práctica Reto por turno.
    const challenge = run.turn > 1 && chance(CHALLENGE_CHANCE) ? pick(cards) : null;
    cards.forEach((card) => {
        card.level = getPracticeLevel(card.stat);
        card.union = card.mates.length >= UNION_MATES;
        card.challenge = card === challenge;
        const boost = (1 + PRACTICE_LEVEL_BONUS * (card.level - 1))
            * (card.union ? UNION_BONUS : 1)
            * (card.challenge ? CHALLENGE_BONUS : 1);
        const help = card.mates.reduce((sum, mate) => {
            const support = getCharacter(mate.id);
            return sum + 0.08 + 0.17 * (getCharacterLevel(mate.id) / LEVEL_MAX) + 0.015 * support.rarity;
        }, 0);

        const points = PRACTICES[card.stat].gains;
        const luck = rand(0.9, 1.1);
        Object.keys(points).forEach((key) => {
            const growth = growthRatios[key] / 100;
            card.gains[key] = Math.round(getFalloff(run.six[key]) * points[key] * POINTS_SCALE * speed * growth * (1 + help) * luck * boost * card.multiplier * (1 + getRunSkillGain(key, card.stat)));
        });
        card.great = Math.min(0.8, 0.05 + 0.14 * card.mates.length + (card.gold ? 0.1 : 0));
    });
    return cards;
}

function showRun() {
    selected = null;
    const hero = getCharacter(run.heroId);
    $("tr-hero-img").src = resolveAssetPath(hero.sprite || PLAYER_DETAIL_PLACEHOLDER);
    $("tr-hero-name").textContent = hero.name;
    showScreen("tr-run");
    renderRun();
    if (run.pendingMatch !== null) openMatch();
}

function renderRun() {
    const hero = getCharacter(run.heroId);
    const profile = getTrainingProfile(hero);
    const card = selected === null ? null : run.offer[selected];
    $("tr-turn").textContent = Math.max(0, TOTAL_TURNS - run.turn + 1);

    const nextMatch = INTERIM_TURNS.find((t) => t >= run.turn) || TOTAL_TURNS;
    const left = nextMatch - run.turn + 1;
    const what = nextMatch === TOTAL_TURNS ? "Finales" : `Partido ${INTERIM_TURNS.indexOf(nextMatch) + 1}`;
    $("tr-next").textContent = run.turn > TOTAL_TURNS ? "Ganar las finales" : `${what} en ${left} ${left === 1 ? "turno" : "turnos"}`;

    const cond = $("tr-cond");
    cond.textContent = CONDITIONS[run.condition].name;
    cond.className = `tr-cond c${run.condition}`;

    const rank = getTrainedRank(getTrainedAverage(run.six));
    const medal = $("tr-medal");
    medal.textContent = rank;
    medal.className = `tr-medal r-${rank}`;

    $("tr-stats").innerHTML = TRAINED_STATS.map((s) => {
        const gain = card && card.gains[s.key];
        return `
        <div class="tr-stat${s.key === profile.main ? " is-main" : ""}${gain ? " is-preview" : ""}" data-stat="${s.key}">
            <span>${STAT_SVG_ICONS[s.key]} ${s.label}</span>
            <b>${run.six[s.key]}</b><i class="rk rk-${getTrainedRank(run.six[s.key])}">${getTrainedRank(run.six[s.key])}</i>
            ${gain ? `<em>+${gain}</em>` : ""}
        </div>`;
    }).join("");

    // Los apoyos que aparecen en la práctica marcada, al lado del jugador.
    $("tr-mates").innerHTML = card ? card.mates.map((mate) => {
        const support = getCharacter(mate.id);
        return `<span class="tr-mate ${mate.card || ""}"><img src="${thumbOf(support)}" alt="${support.name}"></span>`;
    }).join("") : "";

    const flow = getFlowLevel(run.flow);
    const top = FLOW_THRESHOLDS[FLOW_THRESHOLDS.length - 1];
    $("tr-flow").className = `tr-flow lv${flow}`;
    $("tr-flow").innerHTML = `<b>FLOW ${flow ? `Nv.${flow}` : ""}</b><i><em style="width:${Math.min(100, (run.flow / top) * 100)}%"></em></i>`;

    $("tr-hint").innerHTML = card
        ? `<b>${PRACTICES[card.stat].name} Nv.${card.level || 1}</b> · Gran éxito ${Math.round(card.great * 100)}% · Toca otra vez`
        : "Toca una práctica para ver cuánto sube";

    const cards = $("tr-cards");
    cards.innerHTML = "";
    run.offer.forEach((offer, index) => {
        const practice = PRACTICES[offer.stat];
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tr-card" + (offer.multiplier === CARD_MULTIPLIER.black ? " is-black" : offer.gold ? " is-gold" : offer.mates.length ? " has-mates" : "")
            + (offer.union ? " is-union" : "") + (offer.challenge ? " is-challenge" : "")
            + (index === selected ? " is-selected" : "");
        const tag = offer.union ? "¡UNIÓN!" : offer.challenge ? "RETO" : "";
        button.disabled = busy;
        const mates = offer.mates.slice(0, 4).map((mate) => `<img class="${mate.card || ""}" src="${thumbOf(getCharacter(mate.id))}" alt="">`).join("");
        button.innerHTML = `
            ${tag ? `<span class="tr-card-tag">${tag}</span>` : ""}
            ${offer.gold ? `<span class="tr-card-mult">×${offer.multiplier}</span>` : ""}
            <span class="tr-card-mates">${mates}</span>
            <span class="tr-card-icon">${STAT_SVG_ICONS[offer.stat]}</span>
            <span class="tr-card-name">${practice.name}</span>
            <span class="tr-card-go">${index === selected ? "ENTRENAR" : `Nv.${offer.level || 1}`}</span>
        `;
        button.addEventListener("click", () => {
            if (busy) return;
            if (selected === index) {
                train(index);
                return;
            }
            selected = index;
            renderRun();
        });
        cards.appendChild(button);
    });
    $("tr-rest").disabled = busy;
    $("tr-redraw").disabled = busy || !run.redraws;
    $("tr-redraw").querySelector("span").textContent = `Quedan ${run.redraws}`;
}

// Cambia las cartas del turno sin gastarlo.
function redraw() {
    if (busy || !run || run.pendingMatch !== null || !run.redraws) return;
    run.redraws -= 1;
    selected = null;
    run.offer = rollOffer();
    saveRun();
    renderRun();
}

function floatText(text, kind, delay = 0) {
    setTimeout(() => {
        const el = document.createElement("span");
        el.className = "tr-float" + (kind ? ` is-${kind}` : "");
        el.textContent = text;
        $("tr-floaters").appendChild(el);
        setTimeout(() => el.remove(), 1250);
    }, delay);
}

function addPoints(gains) {
    Object.keys(gains).forEach((key) => {
        run.six[key] = Math.min(STAT_MAX, run.six[key] + gains[key]);
    });
}

function addToAll(points) {
    addPoints(Object.fromEntries(TRAINED_STATS.map((s) => [s.key, Math.round(points * getFalloff(run.six[s.key]))])));
}

function markUp(keys) {
    keys.forEach((key) => {
        const box = document.querySelector(`.tr-stat[data-stat="${key}"]`);
        if (box) box.classList.add("is-up");
    });
}

function train(index) {
    if (busy || run.pendingMatch !== null) return;
    busy = true;
    const card = run.offer[index];
    const great = chance(card.great);
    const gains = {};
    Object.keys(card.gains).forEach((key) => {
        gains[key] = Math.round(card.gains[key] * (great ? 1.5 : 1));
    });
    addPoints(gains);

    const levelBefore = getPracticeLevel(card.stat);
    run.uses[card.stat] = (run.uses[card.stat] || 0) + 1;
    const flowBefore = getFlowLevel(run.flow);
    run.flow += (great ? 1 : 0) + (card.gold ? 1 : 0) + (card.union ? 2 : 0);

    // Entrenar cansa; con un gran éxito no. En Extrema cuesta menos que
    // baje, y un Reto la baja seguro.
    const tired = (run.condition === 0 ? 0.2 : 0.4) * (1 - Math.min(0.9, getRunSkillTotal("rest")));
    const worse = !great && run.condition < CONDITIONS.length - 1 && (card.challenge || chance(tired));
    if (worse) run.condition += 1;
    if (getPracticeLevel(card.stat) > levelBefore) floatText(`${PRACTICES[card.stat].name} Nv.${getPracticeLevel(card.stat)}`, "info", 900);
    if (getFlowLevel(run.flow) > flowBefore) floatText(`¡FLOW Nv.${getFlowLevel(run.flow)}!`, "great", 1050);

    if (great) floatText("¡Gran éxito!", "great");
    Object.keys(gains).forEach((key, i) => floatText(`+${gains[key]} ${statLabel(key)}`, "", (great ? 200 : 0) + i * 170));
    if (worse) floatText(`Condición: ${CONDITIONS[run.condition].name}`, "info", 620);
    finishTurn(Object.keys(gains));
}

function rest() {
    if (busy || run.pendingMatch !== null) return;
    busy = true;
    run.condition = chance(Math.min(1, REST_EXTREME_CHANCE + getRunSkillTotal("recover"))) ? 0 : 1;
    floatText(`Condición: ${CONDITIONS[run.condition].name}`, "info");
    let raised = [];
    if (chance(0.25)) {
        const bonus = Math.round(8 * POINTS_SCALE * getLevelFactor(run.heroId));
        raised = TRAINED_STATS.map((s) => s.key);
        addToAll(bonus);
        floatText(`+${bonus} a todo`, "great", 250);
    }
    finishTurn(raised);
}

// El turno se guarda en cuanto se juega (cerrar la app no lo repite) y
// la pantalla se actualiza tras la animación.
function finishTurn(raised) {
    const played = run.turn;
    run.turn += 1;
    selected = null;
    if (INTERIM_TURNS.includes(played)) run.pendingMatch = INTERIM_TURNS.indexOf(played);
    else if (played === TOTAL_TURNS) run.pendingMatch = INTERIM_TURNS.length;
    run.offer = rollOffer();
    saveRun();

    renderRun();
    markUp(raised);
    setTimeout(() => {
        busy = false;
        renderRun();
        if (run.pendingMatch !== null) openMatch();
    }, 900);
}

// ---------------------------------------------------------------
// Partidos
// ---------------------------------------------------------------
function getMyStrength() {
    const levels = run.supports.map((id) => getCharacterLevel(id));
    const help = levels.reduce((sum, level) => sum + level, 0) / (MAX_SUPPORTS * LEVEL_MAX);
    return Math.round(getTrainedAverage(run.six) * CONDITIONS[run.condition].match * (1 + 0.1 * help));
}

function getRivalStrength(index) {
    const hero = getCharacter(run.heroId);
    const start = run.startAvg || getTrainedAverage(getBaseStats(hero, getCharacterLevel(hero.id)));
    return Math.round(RIVAL_BASE[index] + RIVAL_PER_START[index] * start);
}

function getWinChance(mine, rival) {
    return Math.max(0.05, Math.min(0.95, 0.5 + (mine / rival - 1) * 2));
}

function openModal(html) {
    $("tr-modal-box").innerHTML = html;
    $("tr-modal").hidden = false;
}

function closeModal() {
    $("tr-modal").hidden = true;
}

function getMatchName(index) {
    return index < INTERIM_TURNS.length
        ? `Partido ${index + 1} de ${INTERIM_TURNS.length}`
        : `Final ${index - INTERIM_TURNS.length + 1} de ${FINAL_MATCHES}`;
}

// Antes de las finales, el FLOW acumulado estalla (una sola vez).
function showFlow() {
    const level = getFlowLevel(run.flow);
    const bonus = Math.round(FLOW_BONUS[level] * POINTS_SCALE * getLevelFactor(run.heroId));
    run.flowDone = true;
    run.condition = 0;
    if (bonus) addToAll(bonus);
    saveRun();
    renderRun();
    openModal(`
        <p class="tr-kicker">Antes de las finales</p>
        <h2 class="tr-flow-title">${level ? `¡FLOW Nv.${level}!` : "A por las finales"}</h2>
        <p>${bonus ? `+${bonus} a todas las estadísticas. ` : "No has cargado FLOW esta vez. "}Condición Extrema.</p>
        <button class="tr-primary" type="button" id="tr-continue">Continuar</button>
    `);
    $("tr-continue").addEventListener("click", () => {
        closeModal();
        openMatch();
    });
}

function openMatch() {
    const index = run.pendingMatch;
    if (index >= INTERIM_TURNS.length && !run.flowDone) {
        showFlow();
        return;
    }
    const mine = getMyStrength();
    const rival = getRivalStrength(index);
    openModal(`
        <p class="tr-kicker">${getMatchName(index)}</p>
        <h2>¡Hora de jugar!</h2>
        <div class="tr-versus">
            <div><span>Tu fuerza</span><b>${mine}</b></div>
            <strong>VS</strong>
            <div><span>Rival</span><b>${rival}</b></div>
        </div>
        <p>Probabilidad de ganar: <b>${Math.round(getWinChance(mine, rival) * 100)}%</b><br>Si pierdes, el entrenamiento termina aquí.</p>
        <button class="tr-primary" type="button" id="tr-play">Jugar</button>
    `);
    $("tr-play").addEventListener("click", playMatch);
}

function playMatch() {
    if (!run || run.pendingMatch === null) return;
    const index = run.pendingMatch;
    const won = chance(getWinChance(getMyStrength(), getRivalStrength(index)));
    const high = 1 + Math.floor(Math.random() * 3);
    const low = Math.floor(Math.random() * high);
    const score = won ? `${high} - ${low}` : `${low} - ${high}`;

    if (!won) {
        finishRun(false, `Derrota ${score} · ${getMatchName(index)}`);
        return;
    }

    // Ganar un partido sube todas las estadísticas.
    const isFinal = index >= INTERIM_TURNS.length;
    const bonus = Math.round((isFinal ? 27 + 7 * (index - INTERIM_TURNS.length) : 13 + 4 * index) * POINTS_SCALE * getLevelFactor(run.heroId) * (1 + getRunSkillTotal("match")));
    addToAll(bonus);

    if (index === INTERIM_TURNS.length + FINAL_MATCHES - 1) {
        finishRun(true, `Victoria ${score} en la última final`);
        return;
    }
    run.pendingMatch = isFinal ? index + 1 : null;
    saveRun();
    renderRun();
    openModal(`
        <p class="tr-kicker">${getMatchName(index)}</p>
        <h2>¡Victoria!</h2>
        <div class="tr-score">${score}</div>
        <p>+${bonus} a todas las estadísticas</p>
        <button class="tr-primary" type="button" id="tr-continue">Continuar</button>
    `);
    $("tr-continue").addEventListener("click", () => {
        closeModal();
        if (run.pendingMatch !== null) openMatch();
    });
}

function finishRun(champion, message) {
    const hero = getCharacter(run.heroId);
    if (champion) addToAll(Math.round(40 * POINTS_SCALE * getLevelFactor(run.heroId)));
    const entry = addTrainedPlayer(hero, run.six);
    registerTrainingFinished(entry);
    localStorage.removeItem(RUN_KEY);
    run = null;

    const rank = getTrainedRank(getTrainedAverage(entry.six));
    const power = sumStats(entry.six);
    openModal(`
        <p class="tr-kicker">${champion ? "¡Campeón! Entrenamiento completado" : "Fin del entrenamiento"}</p>
        <p>${message}</p>
        <div class="tr-medal tr-final-medal r-${rank}">${rank}</div>
        <h2>${hero.name}</h2>
        <p>Poder: <b>${power}</b></p>
        <div class="tr-final-grid">
            ${TRAINED_STATS.map((s) => `<div class="tr-final-row"><span>${s.label}</span><b>${entry.six[s.key]}</b><i class="rk rk-${getTrainedRank(entry.six[s.key])}">${getTrainedRank(entry.six[s.key])}</i></div>`).join("")}
        </div>
        <p>Guardado en Jugadores → Entrenados.</p>
        <a class="tr-primary" href="../../index.html">Volver al inicio</a>
    `);
}

function confirmQuit() {
    if (busy || !run) return;
    openModal(`
        <h2>¿Abandonar?</h2>
        <p>Se pierde este entrenamiento y no se guarda ningún jugador.</p>
        <button class="tr-secondary" type="button" id="tr-quit-yes">Abandonar</button>
        <button class="tr-primary" type="button" id="tr-quit-no">Seguir entrenando</button>
    `);
    $("tr-quit-yes").addEventListener("click", () => {
        localStorage.removeItem(RUN_KEY);
        run = null;
        closeModal();
        showHeroPicker();
    });
    $("tr-quit-no").addEventListener("click", () => {
        closeModal();
        if (run.pendingMatch !== null) openMatch();
    });
}

document.addEventListener("DOMContentLoaded", () => {
    $("tr-support-back").addEventListener("click", showHeroPicker);
    $("tr-auto").addEventListener("click", () => {
        pickedSupports = getSupportOptions().slice(0, MAX_SUPPORTS).map((c) => c.id);
        renderSupportPicker();
    });
    $("tr-start").addEventListener("click", startRun);
    $("tr-rest").addEventListener("click", rest);
    $("tr-redraw").addEventListener("click", redraw);
    $("tr-quit").addEventListener("click", confirmQuit);

    run = loadRun();
    if (run) showRun();
    else showHeroPicker();
});
