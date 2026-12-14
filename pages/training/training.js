// ===================================================================
// Sala de Entrenamiento: eliges a un jugador y hasta 5 apoyos de tu
// colección, y tienes 24 turnos para subir sus 6 estadísticas. Hay un
// partido tras los turnos 6, 12 y 18 y tres finales al terminar. Si
// pierdes, el entrenamiento acaba ahí y el jugador se guarda tal como
// está. Cada entrenamiento crea un jugador entrenado NUEVO.
// Cada apoyo tiene sus cartas: en sus prácticas se mejora más (azul) o
// mucho más (dorada), y se pueden aprender sus habilidades.
// ===================================================================

const TOTAL_TURNS = 24;
const INTERIM_TURNS = [6, 12, 18];
const FINAL_MATCHES = 3;
const MAX_SUPPORTS = 5;
const RUN_KEY = "bl_training_run";
const SUPPORTS_KEY = "bl_training_supports";

const PRACTICES = {
    tiro: { name: "Tiro a puerta", icon: "⚽", second: "fisico" },
    tecnica: { name: "Conducción", icon: "👟", second: "velocidad" },
    resistencia: { name: "Ida y vuelta", icon: "🔁", second: "velocidad" },
    velocidad: { name: "Sprints", icon: "⚡", second: "resistencia" },
    fisico: { name: "Gimnasio", icon: "💪", second: "resistencia" },
    inteligencia: { name: "Visualiza­ción", icon: "🧠", second: "tecnica" },
};

const CONDITIONS = [
    { name: "Extrema", gain: 1.3, match: 1.06 },
    { name: "Genial", gain: 1.15, match: 1.03 },
    { name: "Buena", gain: 1, match: 1 },
    { name: "Regular", gain: 0.75, match: 0.95 },
    { name: "Mala", gain: 0.25, match: 0.9 },
];

// Fuerza de cada rival (3 intermedios y 3 finales), antes de ajustarla
// al nivel del jugador que entrenas.
const RIVAL_STRENGTH = [165, 260, 360, 420, 480, 540];
const RARITY_GROWTH = { 1: 0.9, 2: 0.95, 3: 1 };
const RUN_VERSION = 3;
// Una carta dorada brilla una de cada tres veces que el apoyo sale en su
// práctica; el resto cuenta como azul.
const GOLD_ACTIVATION = 0.35;
const CARD_HELP = { gold: 0.3, blue: 0.15 };
const LEARN_CHANCE = { gold: 0.3, blue: 0.12 };
// Puntos base de una práctica antes de multiplicadores.
const MAIN_POINTS = 19;
const GOLD_POINTS = 30;
const SECOND_POINTS = 7;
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
// El FLOW se carga entrenando bien y estalla antes de las finales.
const FLOW_THRESHOLDS = [5, 10, 15];
const FLOW_BONUS = [0, 12, 24, 40];

let run = null;
let busy = false;
let pickedHeroId = null;
let pickedSupports = [];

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

// El nivel del jugador acelera su mejora (el doble en el nivel 100).
function getLevelFactor(characterId) {
    return 1 + getCharacterLevel(characterId) / LEVEL_MAX;
}

function getSupportsWith(talent, ids) {
    return ids.filter((id) => getCharacter(id) && getCharacter(id).talent === talent);
}

// Conexiones que se cumplen entre el jugador que entrenas y sus apoyos.
function getTrainingConnections(heroId, supportIds) {
    return getActiveConnections([heroId, ...supportIds]);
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
        <span class="tr-pick-stars">${"★".repeat(character.rarity)}</span>
        <span class="tr-pick-name">${character.name}</span>
        <span class="tr-pick-info">Nv. ${getCharacterLevel(character.id)} · ${statLabel(getTrainingProfile(character).main).slice(0, 3)}</span>
    `;
    return card;
}

// En los apoyos se ven sus 3 cartas y lo que dan al empezar.
function buildSupportPickCard(character) {
    const card = buildPickCard(character);
    const bonus = getSupportStartBonus(character);
    const cards = getSupportCards(character).map((c) =>
        `<i class="${c.gold ? "gold" : "blue"}${c.owned ? "" : " locked"}">${PRACTICES[c.stat].icon}</i>`).join("");
    card.querySelector(".tr-pick-info").innerHTML = `+${bonus.points} ${statLabel(bonus.stat).slice(0, 3)} ${SUPPORT_TALENTS[character.talent].icon}`;
    card.insertAdjacentHTML("beforeend", `<span class="tr-pick-cards">${cards}</span>`);
    const linked = getTrainingConnections(pickedHeroId, pickedSupports.filter((id) => id !== character.id).concat(character.id))
        .some((link) => link.members.includes(character.id));
    if (linked) card.insertAdjacentHTML("beforeend", '<span class="tr-pick-link">🔗</span>');
    card.insertAdjacentHTML("beforeend", '<span class="tr-pick-more" role="button" aria-label="Ver qué aporta">i</span>');
    card.querySelector(".tr-pick-more").addEventListener("click", (event) => {
        event.stopPropagation();
        showSupportDetail(character.id);
    });
    return card;
}

function getStartBonuses(heroId, supportIds) {
    const totals = {};
    supportIds.forEach((id) => {
        const bonus = getSupportStartBonus(getCharacter(id));
        totals[bonus.stat] = (totals[bonus.stat] || 0) + bonus.points;
    });
    getTrainingConnections(heroId, supportIds).forEach((link) => {
        totals[link.stat] = (totals[link.stat] || 0) + CONNECTION_START_POINTS;
    });
    return totals;
}

function describeConnection(link) {
    return `🔗 ${link.name}: +${CONNECTION_START_POINTS} ${statLabel(link.stat)} al empezar y +${Math.round(CONNECTION_GAIN_BONUS * 100)}% en sus prácticas`;
}

// Todo lo que aporta un apoyo, antes de elegirlo.
function showSupportDetail(id) {
    const character = getCharacter(id);
    const bonus = getSupportStartBonus(character);
    const talent = SUPPORT_TALENTS[character.talent];
    const selected = pickedSupports.includes(id);
    const cards = getSupportCards(character).map((card) =>
        `<li class="${card.gold ? "gold" : "blue"}${card.owned ? "" : " locked"}">${card.gold ? "🟡 Dorada" : "🔵 Azul"} · ${PRACTICES[card.stat].name}${card.owned ? "" : " (con su primera copia)"}</li>`).join("");
    const teaches = (character.passives || []).map((passive) => `<li>${passive.situational ? "⚡ " : ""}${getSkillName(passive)}</li>`).join("");
    const links = CONNECTIONS.filter((link) => link.members.includes(id)).map((link) => {
        const others = link.members.filter((m) => m !== id).map((m) => getCharacter(m).name).join(" y ");
        const active = link.members.every((m) => m === id || m === pickedHeroId || pickedSupports.includes(m));
        return `<li class="${active ? "active" : ""}">${describeConnection(link)}<br><small>Con ${others}${active ? " · se cumple" : ""}</small></li>`;
    }).join("");

    openModal(`
        <p class="tr-kicker">Apoyo</p>
        <img class="tr-detail-img" src="${thumbOf(character)}" alt="">
        <h2>${character.name}</h2>
        <div class="tr-detail">
            <h3>Al empezar</h3>
            <ul><li>+${bonus.points} ${statLabel(bonus.stat)}</li></ul>
            <h3>Sus cartas</h3>
            <ul>${cards}</ul>
            <h3>Talento</h3>
            <ul><li>${talent.icon} <b>${talent.name}</b>: ${talent.text}</li></ul>
            <h3>Puede enseñar</h3>
            <ul>${teaches}</ul>
            ${links ? `<h3>Conexiones</h3><ul>${links}</ul>` : ""}
        </div>
        <button class="tr-primary" type="button" id="tr-detail-toggle">${selected ? "Quitar del equipo" : "Añadir como apoyo"}</button>
        <button class="tr-secondary" type="button" id="tr-close">Cerrar</button>
    `);
    $("tr-detail-toggle").addEventListener("click", () => {
        closeModal();
        toggleSupport(id);
    });
    $("tr-close").addEventListener("click", closeModal);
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

    const totals = getStartBonuses(pickedHeroId, pickedSupports);
    const text = TRAINED_STATS.filter((stat) => totals[stat.key]).map((stat) => `+${totals[stat.key]} ${stat.label}`).join(" · ");
    $("tr-bonus").textContent = text ? `Al empezar: ${text}` : "";
    const talents = pickedSupports.map((id) => SUPPORT_TALENTS[getCharacter(id).talent]);
    $("tr-team-info").innerHTML = getTrainingConnections(pickedHeroId, pickedSupports).map((link) => `<span>${describeConnection(link)}</span>`).join("")
        + (talents.length ? `<span>Talentos: ${talents.map((t) => `${t.icon} ${t.name}`).join(" · ")}</span>` : "");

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
            const starting = getStartingSkills(getCharacter(saved.heroId));
            if (!saved.skills) saved.skills = starting;
            else starting.forEach((skill) => {
                if (!saved.skills.some((s) => s.id === skill.id)) saved.skills.push(skill);
            });
            saved.v = RUN_VERSION;
            saved.uses = {};
            saved.flow = 0;
            saved.redraws = REDRAWS;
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
    const profile = getTrainingProfile(hero);
    const base = (120 + 1.6 * getCharacterLevel(hero.id)) * RARITY_GROWTH[hero.rarity];
    const six = {};
    TRAINED_STATS.forEach((s) => {
        six[s.key] = Math.round(base * profile.weights[s.key] * rand(0.95, 1.05));
    });
    Object.entries(getStartBonuses(hero.id, pickedSupports)).forEach(([key, points]) => {
        six[key] += points;
    });
    run = { v: RUN_VERSION, heroId: hero.id, supports: pickedSupports.slice(), skills: getStartingSkills(hero), turn: 1, condition: 2, six, pendingMatch: null, offer: null, uses: {}, flow: 0, redraws: REDRAWS };
    run.offer = rollOffer();
    saveRun();
    showRun();
}

// Lo que ganaría cada una de las 5 prácticas de este turno.
function rollOffer() {
    const hero = getCharacter(run.heroId);
    const profile = getTrainingProfile(hero);
    const keys = shuffle(TRAINED_STATS.map((s) => s.key)).slice(0, 5);
    const cards = TRAINED_STATS.map((s) => s.key)
        .filter((key) => keys.includes(key))
        .map((key) => ({ stat: key, mates: [], gold: false, gains: {} }));

    // Cada apoyo suele aparecer en una práctica, a veces atraído por las
    // de sus cartas.
    run.supports.forEach((id) => {
        const support = getCharacter(id);
        if (!support || !chance(0.8)) return;
        const own = cards.filter((c) => getSupportCardType(support, c.stat));
        const card = own.length && chance(0.3) ? pick(own) : pick(cards);
        let type = getSupportCardType(support, card.stat);
        if (type === "gold" && !chance(GOLD_ACTIVATION)) type = "blue";
        card.mates.push({ id, card: type });
    });
    cards.forEach((card) => {
        card.gold = card.mates.some((mate) => mate.card === "gold");
    });

    const speed = getLevelFactor(hero.id) * RARITY_GROWTH[hero.rarity] * CONDITIONS[run.condition].gain;
    const links = getTrainingConnections(run.heroId, run.supports);
    // Como mucho una práctica Reto por turno.
    const challenge = run.turn > 1 && chance(CHALLENGE_CHANCE) ? pick(cards) : null;
    cards.forEach((card) => {
        card.level = getPracticeLevel(card.stat);
        card.union = card.mates.length >= UNION_MATES;
        card.challenge = card === challenge;
        const mateIds = card.mates.map((mate) => mate.id);
        const boost = (1 + PRACTICE_LEVEL_BONUS * (card.level - 1))
            * (card.union ? UNION_BONUS : 1)
            * (card.challenge ? CHALLENGE_BONUS : 1)
            * (1 + 0.2 * getSupportsWith("bono", mateIds).length)
            * (1 + CONNECTION_GAIN_BONUS * links.filter((link) => link.stat === card.stat).length);
        const help = card.mates.reduce((sum, mate) => {
            const support = getCharacter(mate.id);
            return sum + 0.08 + 0.17 * (getCharacterLevel(mate.id) / LEVEL_MAX) + 0.015 * support.rarity + (CARD_HELP[mate.card] || 0);
        }, 0);

        const second = PRACTICES[card.stat].second;
        const points = { [card.stat]: card.gold ? GOLD_POINTS : MAIN_POINTS, [second]: SECOND_POINTS };
        if (card.gold) {
            const extra = shuffle(TRAINED_STATS.map((s) => s.key).filter((k) => k !== card.stat && k !== second))[0];
            points[extra] = SECOND_POINTS;
        }
        const luck = rand(0.9, 1.1);
        Object.keys(points).forEach((key) => {
            const growth = key === profile.main ? 1.25 : key === profile.second ? 1.12 : 1;
            card.gains[key] = Math.round(points[key] * speed * growth * (1 + help) * luck * boost);
        });
        card.great = Math.min(0.8, 0.05 + 0.14 * card.mates.length + (card.gold ? 0.1 : 0) + 0.15 * getSupportsWith("inspiracion", mateIds).length);
    });
    return cards;
}

// Pasivas de un apoyo que todavía sirve de algo aprender.
function getLearnable(supportId) {
    const max = getMaxLearnedSkills(run.heroId);
    return (getCharacter(supportId).passives || []).filter((passive) => canLearnSkill(run.skills, passive, max));
}

function getMateLearnChance(mate) {
    const teacher = getCharacter(mate.id).talent === "maestro";
    return LEARN_CHANCE[mate.card] + (teacher ? 0.2 : 0);
}

// Probabilidad de aprender al menos una habilidad en esa práctica.
function getLearnChance(card) {
    const none = card.mates.reduce((left, mate) => {
        if (!mate.card || !getLearnable(mate.id).length) return left;
        return left * (1 - getMateLearnChance(mate));
    }, 1);
    return 1 - none;
}

function learnFromCard(card) {
    const learned = [];
    card.mates.forEach((mate) => {
        if (!mate.card || !chance(getMateLearnChance(mate))) return;
        const options = getLearnable(mate.id);
        if (!options.length) return;
        const result = learnSkill(run.skills, pick(options), mate.card === "gold", getMaxLearnedSkills(run.heroId));
        if (result) learned.push(result);
    });
    return learned;
}

function showSkills() {
    if (busy || !run) return;
    openModal(`
        <p class="tr-kicker">Habilidades (aprendidas ${run.skills.filter((s) => s.learned).length} de ${getMaxLearnedSkills(run.heroId)})</p>
        ${buildSkillListMarkup(getCharacter(run.heroId), getCurrentSkills())}
        <button class="tr-primary" type="button" id="tr-close">Cerrar</button>
    `);
    $("tr-close").addEventListener("click", () => {
        closeModal();
        if (run.pendingMatch !== null) openMatch();
    });
}

// La multicolor queda fija con las copias que tengas al terminar.
function getCurrentSkills() {
    return { unique: getUniquePassiveLevel(getCharacterCopies(run.heroId)), list: run.skills, v: 2 };
}

function showRun() {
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
    $("tr-turn").textContent = Math.min(run.turn, TOTAL_TURNS);

    const nextMatch = INTERIM_TURNS.find((t) => t >= run.turn) || TOTAL_TURNS;
    const left = nextMatch - run.turn + 1;
    const what = nextMatch === TOTAL_TURNS ? "Finales" : "Partido";
    $("tr-next").textContent = run.turn > TOTAL_TURNS ? "Finales" : `${what} en ${left} ${left === 1 ? "turno" : "turnos"}`;

    const cond = $("tr-cond");
    cond.textContent = `Condición ${CONDITIONS[run.condition].name}`;
    cond.className = `tr-cond c${run.condition}`;

    const rank = getTrainedRank(getTrainedAverage(run.six));
    const medal = $("tr-medal");
    medal.textContent = rank;
    medal.className = `tr-medal r-${rank}`;

    $("tr-stats").innerHTML = TRAINED_STATS.map((s) => `
        <div class="tr-stat${s.key === profile.main ? " is-main" : ""}" data-stat="${s.key}">
            <span>${s.key === profile.main ? "🛡 " : ""}${s.label}</span>
            <b>${run.six[s.key]}</b><i>${getTrainedRank(run.six[s.key])}</i>
        </div>`).join("");

    $("tr-skills").textContent = `📖 Habilidades ${run.skills.filter((s) => s.learned).length}/${getMaxLearnedSkills(run.heroId)}`;

    const flow = getFlowLevel(run.flow);
    const top = FLOW_THRESHOLDS[FLOW_THRESHOLDS.length - 1];
    $("tr-flow").className = `tr-flow lv${flow}`;
    $("tr-flow").innerHTML = `<b>FLOW ${flow ? `Nv.${flow}` : ""}</b><i><em style="width:${Math.min(100, (run.flow / top) * 100)}%"></em></i>`;

    const cards = $("tr-cards");
    cards.innerHTML = "";
    run.offer.forEach((card, index) => {
        const practice = PRACTICES[card.stat];
        const button = document.createElement("button");
        button.type = "button";
        button.className = "tr-card" + (card.gold ? " is-gold" : card.mates.length ? " has-mates" : "")
            + (card.union ? " is-union" : "") + (card.challenge ? " is-challenge" : "");
        const tag = card.union ? "¡UNIÓN!" : card.challenge ? "RETO" : "";
        button.disabled = busy;
        const mates = card.mates.slice(0, 4).map((mate) => `<img class="${mate.card || ""}" src="${thumbOf(getCharacter(mate.id))}" alt="">`).join("");
        const learn = getLearnChance(card);
        button.innerHTML = `
            ${tag ? `<span class="tr-card-tag">${tag}</span>` : ""}
            <span class="tr-card-mates">${mates}</span>
            <span class="tr-card-icon">${practice.icon}</span>
            <span class="tr-card-name">${practice.name}</span>
            <span class="tr-card-level">Nv.${card.level || 1}</span>
            <span class="tr-card-gain">+${card.gains[card.stat]}</span>
            <span class="tr-card-stat">${statLabel(card.stat)}</span>
            <span class="tr-card-great">★ ${Math.round(card.great * 100)}%</span>
            <span class="tr-card-learn">${learn ? `📖 ${Math.round(learn * 100)}%` : "&nbsp;"}</span>
        `;
        button.addEventListener("click", () => train(index));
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
        run.six[key] += gains[key];
    });
}

function addToAll(points) {
    addPoints(Object.fromEntries(TRAINED_STATS.map((s) => [s.key, points])));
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
    const tired = (run.condition === 0 ? 0.2 : 0.4) * (getSupportsWith("fisio", run.supports).length ? 0.5 : 1);
    const worse = !great && run.condition < CONDITIONS.length - 1 && (card.challenge || chance(tired));
    if (worse) run.condition += 1;
    if (getPracticeLevel(card.stat) > levelBefore) floatText(`${PRACTICES[card.stat].name} Nv.${getPracticeLevel(card.stat)}`, "info", 900);
    if (getFlowLevel(run.flow) > flowBefore) floatText(`¡FLOW Nv.${getFlowLevel(run.flow)}!`, "great", 1050);

    const learned = learnFromCard(card);
    learned.forEach((skill, i) => floatText(skill.upgraded ? `🟡 ${skill.name} ahora es dorada` : `📖 ¡Aprendes ${skill.name}!`, "great", 750 + i * 250));
    if (great) floatText("¡Gran éxito!", "great");
    Object.keys(gains).forEach((key, i) => floatText(`+${gains[key]} ${statLabel(key)}`, "", (great ? 200 : 0) + i * 170));
    if (worse) floatText(`Condición: ${CONDITIONS[run.condition].name}`, "info", 620);
    finishTurn(Object.keys(gains));
}

function rest() {
    if (busy || run.pendingMatch !== null) return;
    busy = true;
    run.condition = chance(0.3) ? 0 : 1;
    floatText(`Condición: ${CONDITIONS[run.condition].name}`, "info");
    let raised = [];
    if (chance(0.25)) {
        const bonus = Math.round(8 * getLevelFactor(run.heroId));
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
    const spirit = getSupportsWith("motivador", run.supports).length ? 1.03 : 1;
    return Math.round(getTrainedAverage(run.six) * CONDITIONS[run.condition].match * (1 + 0.1 * help) * spirit);
}

function getRivalStrength(index) {
    return Math.round(RIVAL_STRENGTH[index] * (0.55 + 0.45 * getLevelFactor(run.heroId)));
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
    const bonus = Math.round(FLOW_BONUS[level] * getLevelFactor(run.heroId));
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
    const spirit = getSupportsWith("motivador", run.supports).length ? 1.25 : 1;
    const bonus = Math.round((isFinal ? 27 + 7 * (index - INTERIM_TURNS.length) : 13 + 4 * index) * getLevelFactor(run.heroId) * spirit);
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
    if (champion) addToAll(Math.round(40 * getLevelFactor(run.heroId)));
    const entry = addTrainedPlayer(hero, run.six, getCurrentSkills());
    localStorage.removeItem(RUN_KEY);
    run = null;

    const rank = getTrainedRank(getTrainedAverage(entry.six));
    const power = Object.values(entry.match).reduce((sum, v) => sum + v, 0);
    openModal(`
        <p class="tr-kicker">${champion ? "¡Campeón! Entrenamiento completado" : "Fin del entrenamiento"}</p>
        <p>${message}</p>
        <div class="tr-medal tr-final-medal r-${rank}">${rank}</div>
        <h2>${hero.name}</h2>
        <p>Poder en partido: <b>${power}</b></p>
        <div class="tr-final-grid">
            ${TRAINED_STATS.map((s) => `<div class="tr-final-row"><span>${s.label}</span><b>${entry.six[s.key]}</b><i>${getTrainedRank(entry.six[s.key])}</i></div>`).join("")}
        </div>
        ${buildSkillListMarkup(hero, entry.skills)}
        <p>Guardado en Jugadores → Entrenados.</p>
        <a class="tr-primary" id="tr-see" href="../team/index.html">Ver mis entrenados</a>
        <button class="tr-secondary" type="button" id="tr-again">Entrenar otro</button>
    `);
    $("tr-see").addEventListener("click", () => sessionStorage.setItem("bl_team_tab", "entrenados"));
    $("tr-again").addEventListener("click", () => {
        closeModal();
        showHeroPicker();
    });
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
    $("tr-skills").addEventListener("click", showSkills);
    $("tr-quit").addEventListener("click", confirmQuit);

    run = loadRun();
    if (run) showRun();
    else showHeroPicker();
});
