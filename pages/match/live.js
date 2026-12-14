// Partido en vivo: marcador, campo reducido a una barra con el balón y un
// cara a cara entre los dos jugadores que se juegan cada acción. Las reglas
// están en match-engine.js; aquí solo se pinta.

const FIELD_ZONE_LABELS = {
    1: "Tu área",
    2: "Tu campo",
    3: "Centro del campo",
    4: "Campo rival",
    5: "Área rival",
};
const ACTION_INFO = {
    regate: { icon: "🌀", label: "Regate", hint: "Avanzas" },
    pase: { icon: "🎯", label: "Pase", hint: "Más seguro" },
    tiro: { icon: "⚽", label: "Tiro", hint: "Lejos: −50%" },
};
const DEFENSE_INFO = {
    entrada: { icon: "🦵", label: "Entrada", hint: "Frena el regate" },
    interceptacion: { icon: "✋", label: "Cortar", hint: "Frena el pase" },
    bloqueo: { icon: "🛡️", label: "Bloqueo", hint: "Frena el tiro" },
};
const RIVAL_ACTION_NAMES = { regate: "un regate", pase: "un pase", tiro: "un disparo" };
const STAT_NAMES = { tiro: "Tiro", tecnica: "Técnica", defensa: "Defensa", parada: "Parada" };
const ELEMENT_COLORS = { Fuego: "#fb923c", Bosque: "#4ade80", "Montaña": "#d6d3d1", Aire: "#7dd3fc" };
const FAST_KEY = "bl_match_fast";

let autoMode = false;
let autoTimer = null;
let fastMode = localStorage.getItem(FAST_KEY) === "1";
let busy = false;
let useDefenseTechnique = false;
let matchInfo = { title: "", rivalName: "Rival" };
let goalLog = [];

const el = (id) => document.getElementById(id);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, fastMode ? ms * 0.45 : ms));

function getPortrait(character) {
    const sprite = character && character.sprite ? getCharacterThumbSprite(character) : PLAYER_DETAIL_PLACEHOLDER;
    return resolveAssetPath(sprite);
}

// En los momentos de acción (gol) se usa la ilustración entera si el
// jugador tiene una; si no, su cara.
function getMomentArt(character) {
    return character && isActionArt(character.sprite) ? resolveAssetPath(character.sprite) : null;
}

function getShortName(character) {
    return character ? character.name.split(" ")[0] : "Rival";
}

// --- Arranque ---

function startLiveMatch(newState, info) {
    state = newState;
    matchInfo = info;
    goalLog = [];
    autoMode = false;
    busy = false;
    useDefenseTechnique = false;
    clearTimeout(autoTimer);

    el("prematch-panel").hidden = true;
    el("live-match-panel").hidden = false;
    document.body.classList.remove("prematch-active");
    document.body.classList.add("live-active");

    el("lm-title").textContent = info.title;
    el("lm-name-rival").textContent = info.rivalName;
    el("lm-auto").onclick = toggleAuto;
    el("lm-fast").onclick = toggleFast;
    paintTools();
    showTurn();
}

function startTransferMatch(character) {
    startLiveMatch(createMatchState(character, MATCH_NUMBER), {
        title: `Fichaje de ${character.name} · Partido ${MATCH_NUMBER}`,
        rivalName: getShortName(character),
    });
}

function startChallengeMatch(mapKey) {
    const newState = createChallengeMatchState(mapKey, MATCH_NUMBER);
    startLiveMatch(newState, {
        title: `${getChallengeMatchupLabel(mapKey, newState.rivalTeam)} · Partido ${MATCH_NUMBER}`,
        rivalName: newState.rivalTeam ? `Equipo ${newState.rivalTeam}` : "Rival",
    });
}

function startStoryMatch(chapterKey) {
    const config = getStoryChapterConfig(chapterKey);
    startLiveMatch(createStoryMatchState(chapterKey, MATCH_NUMBER), {
        title: `${config.title} · Partido ${MATCH_NUMBER}`,
        rivalName: "Rival",
    });
}

// --- Marcador y campo ---

function paintScore() {
    el("lm-score-me").textContent = state.score.me;
    el("lm-score-rival").textContent = state.score.rival;
    const over = isMatchOver(state);
    el("lm-clock").textContent = over ? "Final" : `${Math.round(state.currentMinute)}'`;
    el("lm-time-fill").style.width = `${Math.min(100, (state.currentMinute / state.matchMinuteLimit) * 100)}%`;
}

function paintField() {
    const ball = el("lm-ball");
    ball.style.left = `${(state.zone - 0.5) * 20}%`;
    ball.classList.toggle("is-rival", state.currentOwner === "rival");
    document.querySelectorAll(".lm-zone").forEach((zone, i) => zone.classList.toggle("is-on", i + 1 === state.zone));
    el("lm-zone-name").textContent = state.currentOwner === "me"
        ? `${FIELD_ZONE_LABELS[state.zone]} ▸`
        : `◂ ${FIELD_ZONE_LABELS[state.zone]}`;
}

function paintPe() {
    el("lm-pe-fill").style.width = `${(state.pe / state.peMax) * 100}%`;
    el("lm-pe-text").textContent = `Energía ${state.pe}/${state.peMax}`;
}

// --- Cara a cara ---

function paintCard(side, character, role, statKey, value, extra) {
    const card = el(`lm-card-${side}`);
    card.className = `lm-card is-${side}`;
    card.querySelector(".lm-role").textContent = role;
    card.querySelector("img").src = getPortrait(character);
    card.querySelector("img").classList.toggle("is-action", !!character && isActionArt(character.sprite));
    card.querySelector("img").alt = character ? character.name : "";
    card.querySelector(".lm-player").textContent = character ? character.name : "Equipo rival";
    card.querySelector(".lm-stat-name").textContent = STAT_NAMES[statKey];
    card.querySelector(".lm-stat-value").textContent = Math.round(value);
    const badge = card.querySelector(".lm-badge");
    badge.textContent = extra || "";
    badge.hidden = !extra;
}

function findByPosition(lineup, position) {
    return lineup.find((c) => c.position === position) || null;
}

function getElementBadge(myElement) {
    return doesElementBeat(myElement, state.character.element) ? "▲ Ventaja de elemento" : "";
}

// Pinta los dos protagonistas de la acción que viene. "action" solo cambia
// algo al atacar (Tiro usa otras estadísticas y puede defender el portero).
function paintDuel(action, technique) {
    if (state.currentOwner === "me") {
        const battle = getAttackBattle(state, action, technique);
        paintCard("me", state.activePlayer, "Atacas", battle.statKey, battle.params.myStat, getElementBadge(battle.params.myElement));
        paintCard("rival", findByPosition(state.rivalLineup, battle.defendingPosition), "Defiende", battle.defenseStatKey, battle.params.rivalStat);
    } else {
        const battle = getDefenseBattle(state, technique);
        const defender = findByPosition(state.lineup, battle.defendingPosition) || state.activePlayer;
        paintCard("me", defender, "Defiendes", battle.defenseStatKey, battle.params.myStat, getElementBadge(battle.params.myElement));
        paintCard("rival", state.rivalActivePlayer, "Ataca", battle.statKey, battle.params.rivalStat);
    }
}

function getWinPercent(params) {
    let wins = 0;
    for (let i = 0; i < 400; i++) if (resolveCommandBattle(params).won) wins++;
    if (wins === 0) return 0;
    if (wins === 400) return 100;
    return Math.max(5, Math.min(95, Math.round(wins / 20) * 5));
}

function getOddsClass(percent) {
    return percent >= 65 ? "is-high" : percent >= 35 ? "is-mid" : "is-low";
}

// --- Turno ---

function showTurn() {
    busy = false;
    el("lm-verdict").className = "lm-verdict";
    paintScore();
    paintField();
    paintPe();

    if (isMatchOver(state)) {
        showFinal();
        return;
    }

    const attacking = state.currentOwner === "me";
    paintDuel(attacking && state.zone === FIELD_ZONE_RIVAL_GOAL ? "tiro" : "regate", null);
    el("live-match-panel").classList.toggle("is-defending", !attacking);

    if (attacking) {
        setComment(state.zone === FIELD_ZONE_RIVAL_GOAL
            ? `¡${getShortName(state.activePlayer)} está ante el portero! Es el momento de disparar.`
            : `${getShortName(state.activePlayer)} lleva el balón. ¿Qué haces?`);
        renderAttackActions();
    } else {
        setComment(state.zone === FIELD_ZONE_MINE_GOAL
            ? `¡${getShortName(state.rivalActivePlayer)} va a disparar!`
            : `${getShortName(state.rivalActivePlayer)} avanza. Adivina qué va a hacer.`);
        renderDefenseActions();
    }

    if (autoMode) autoTimer = setTimeout(playAuto, fastMode ? 250 : 650);
}

function setComment(text) {
    const node = el("lm-comment");
    node.textContent = text;
    node.classList.remove("is-new");
    void node.offsetWidth;
    node.classList.add("is-new");
}

function buildButton(className, html, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = className;
    btn.innerHTML = html;
    btn.addEventListener("click", () => { if (!busy) onClick(); });
    return btn;
}

function renderAttackActions() {
    const box = el("lm-actions");
    box.innerHTML = "";
    const ready = state.zone === FIELD_ZONE_RIVAL_GOAL;

    Object.keys(ACTION_INFO).forEach((action) => {
        const info = ACTION_INFO[action];
        const column = document.createElement("div");
        column.className = "lm-column";

        const percent = getWinPercent(getAttackBattle(state, action, null).params);
        const hint = action === "tiro" && ready ? "¡A puerta!" : info.hint;
        const main = buildButton(
            "lm-action" + (action === "tiro" && ready ? " is-chance" : ""),
            `<span class="lm-action-icon">${info.icon}</span>
             <span class="lm-action-label">${info.label}</span>
             <span class="lm-odds ${getOddsClass(percent)}">${percent}%</span>
             <span class="lm-hint">${hint}</span>`,
            () => playAttack(action, false)
        );
        main.dataset.action = action;
        column.appendChild(main);

        const technique = getAvailableTechnique(state, action);
        if (technique) {
            const boosted = getWinPercent(getAttackBattle(state, action, technique).params);
            column.appendChild(buildButton(
                "lm-technique",
                `⚡ ${boosted}% <small>−${technique.cost}</small>`,
                () => playAttack(action, true)
            ));
        } else {
            const empty = document.createElement("span");
            empty.className = "lm-technique is-empty";
            empty.textContent = "⚡ —";
            column.appendChild(empty);
        }
        box.appendChild(column);
    });
}

function renderDefenseActions() {
    const box = el("lm-actions");
    box.innerHTML = "";
    const technique = getDefenseTechnique(state);
    if (!technique) useDefenseTechnique = false;

    Object.keys(DEFENSE_INFO).forEach((choice) => {
        const info = DEFENSE_INFO[choice];
        const column = document.createElement("div");
        column.className = "lm-column";
        const btn = buildButton(
            "lm-action is-defense",
            `<span class="lm-action-icon">${info.icon}</span>
             <span class="lm-action-label">${info.label}</span>
             <span class="lm-hint">${info.hint}</span>`,
            () => playDefense(choice, useDefenseTechnique)
        );
        btn.dataset.action = choice;
        column.appendChild(btn);
        box.appendChild(column);
    });

    if (technique) {
        const toggle = buildButton(
            "lm-technique lm-technique-wide" + (useDefenseTechnique ? " is-on" : ""),
            `⚡ ${technique.name} <small>−${technique.cost}</small> ${useDefenseTechnique ? "· ACTIVADA" : ""}`,
            () => {
                useDefenseTechnique = !useDefenseTechnique;
                renderDefenseActions();
                paintDuel("regate", useDefenseTechnique ? technique : null);
            }
        );
        box.appendChild(toggle);
    }
}

function lockActions(chosen) {
    busy = true;
    clearTimeout(autoTimer);
    el("lm-actions").querySelectorAll("button").forEach((btn) => {
        btn.disabled = true;
        btn.classList.toggle("is-chosen", btn.dataset.action === chosen);
    });
}

function countTo(node, from, to, duration) {
    const start = performance.now();
    const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        node.textContent = Math.round(from + (to - from) * t);
        if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    // Por si la pestaña está en segundo plano y no corre la animación.
    setTimeout(() => { node.textContent = Math.round(to); }, duration + 30);
}

// Sube las dos cifras hasta el resultado y marca quién gana el duelo.
async function showResult(result, verdict, tone) {
    const mine = el("lm-card-me");
    const rival = el("lm-card-rival");
    const myValue = mine.querySelector(".lm-stat-value");
    const rivalValue = rival.querySelector(".lm-stat-value");
    mine.classList.add("is-clash");
    rival.classList.add("is-clash");
    const duration = fastMode ? 220 : 520;
    countTo(myValue, Number(myValue.textContent), result.myResult, duration);
    countTo(rivalValue, Number(rivalValue.textContent), result.rivalResult, duration);
    await wait(600);

    mine.classList.remove("is-clash");
    rival.classList.remove("is-clash");
    mine.classList.add(result.won ? "is-winner" : "is-loser");
    rival.classList.add(result.won ? "is-loser" : "is-winner");
    const stamp = el("lm-verdict");
    stamp.textContent = verdict;
    stamp.className = `lm-verdict is-shown is-${tone}`;
}

async function showTechnique(character, technique) {
    if (!technique || !character) return;
    const banner = el("lm-banner");
    banner.style.setProperty("--tech", ELEMENT_COLORS[technique.element] || "#7fa8ff");
    banner.querySelector("img").src = getPortrait(character);
    banner.querySelector(".lm-banner-name").textContent = technique.name;
    banner.querySelector(".lm-banner-player").textContent = `${PLAYER_DETAIL_ELEMENT_ICONS[technique.element] || "⚡"} ${character.name}`;
    banner.classList.add("is-shown");
    await wait(1000);
    banner.classList.remove("is-shown");
}

async function showGoal(scorer, mine) {
    goalLog.push({ mine, name: scorer ? scorer.name : "Rival", minute: Math.round(state.currentMinute) });
    const overlay = el("lm-goal");
    const art = getMomentArt(scorer);
    overlay.querySelector("img").src = art || getPortrait(scorer);
    overlay.querySelector("img").classList.toggle("is-action", !!art);
    overlay.querySelector(".lm-goal-word").textContent = mine ? "¡GOOOL!" : "GOL RIVAL";
    overlay.querySelector(".lm-goal-name").textContent = scorer ? scorer.name : "";
    overlay.querySelector(".lm-goal-score").textContent = `${state.score.me} - ${state.score.rival}`;
    overlay.classList.toggle("is-bad", !mine);
    overlay.classList.add("is-shown");
    paintScore();
    await wait(1600);
    overlay.classList.remove("is-shown");
}

async function playAttack(action, useTechnique) {
    if (busy) return;
    lockActions(action);
    const attacker = state.activePlayer; // antes de resolver: después cambia
    const technique = useTechnique ? getAvailableTechnique(state, action) : null;
    const shotOnTime = action === "tiro" && state.zone === FIELD_ZONE_RIVAL_GOAL;

    paintDuel(action, technique);
    const defender = el("lm-card-rival").querySelector("img").alt.split(" ")[0] || "la defensa";
    await showTechnique(attacker, technique);
    const { outcome, result } = resolvePlayerChoice(state, action, useTechnique);
    paintPe();

    const name = getShortName(attacker);
    const texts = {
        advance: action === "pase"
            ? ["¡PASE!", "good", `${name} encuentra el hueco y ${getShortName(state.activePlayer)} recibe.`]
            : ["¡REGATE!", "good", `${name} se va de ${defender} y gana metros.`],
        goal: ["¡GOL!", "good", `¡Golazo de ${name}!`],
        turnover: ["¡ROBADO!", "bad", `${defender} le quita el balón a ${name}.`],
        miss: shotOnTime
            ? ["¡PARADO!", "bad", `${defender} detiene el disparo de ${name}.`]
            : ["¡FUERA!", "bad", `${name} dispara desde muy lejos y no entra.`],
    }[outcome];

    await showResult(result, texts[0], texts[1]);
    setComment(texts[2]);
    paintField();
    await wait(850);
    if (outcome === "goal") await showGoal(attacker, true);
    showTurn();
}

async function playDefense(choice, useTechnique) {
    if (busy) return;
    lockActions(choice);
    const attacker = state.rivalActivePlayer;
    const technique = useTechnique ? getDefenseTechnique(state) : null;
    paintDuel("regate", technique);
    const defenderName = el("lm-card-me").querySelector("img").alt;
    const defender = state.lineup.find((c) => c.name === defenderName) || null;

    await showTechnique(defender, technique);
    const { outcome, result, rivalAction, predictionCorrect } = resolveDefenseChoice(state, choice, useTechnique);
    useDefenseTechnique = false;
    paintPe();

    const read = predictionCorrect ? "¡Lo adivinaste!" : "No lo esperabas.";
    const texts = {
        intercepted: ["¡CORTADO!", "good", `Era ${RIVAL_ACTION_NAMES[rivalAction]}. ${read} Recuperas el balón.`],
        blocked: ["¡PARADÓN!", "good", `${read} ${getShortName(defender)} evita el gol.`],
        rivalAdvance: ["SE ESCAPA", "warn", `Era ${RIVAL_ACTION_NAMES[rivalAction]}. ${read} ${getShortName(attacker)} sigue avanzando.`],
        rivalGoal: ["GOL RIVAL", "bad", `${read} ${getShortName(attacker)} marca.`],
    }[outcome];

    await showResult(result, texts[0], texts[1]);
    setComment(texts[2]);
    paintField();
    await wait(850);
    if (outcome === "rivalGoal") await showGoal(attacker, false);
    showTurn();
}

// --- AUTO y velocidad ---

function paintTools() {
    el("lm-auto").classList.toggle("is-on", autoMode);
    el("lm-auto").textContent = autoMode ? "AUTO: SÍ" : "AUTO";
    el("lm-fast").classList.toggle("is-on", fastMode);
    el("lm-fast").textContent = fastMode ? "Rápido: SÍ" : "Rápido";
}

function toggleAuto() {
    autoMode = !autoMode;
    paintTools();
    clearTimeout(autoTimer);
    if (autoMode && !busy && !isMatchOver(state)) autoTimer = setTimeout(playAuto, 200);
}

function toggleFast() {
    fastMode = !fastMode;
    localStorage.setItem(FAST_KEY, fastMode ? "1" : "0");
    paintTools();
}

function playAuto() {
    if (!autoMode || busy || isMatchOver(state)) return;
    if (state.currentOwner === "rival") {
        playDefense(decideAutoDefenseChoice(), decideAutoUseDefenseTechnique(state));
    } else {
        const action = decideAutoAttackAction(state);
        playAttack(action, decideAutoUseTechnique(state, action));
    }
}

// --- Final ---

// Reparte las recompensas y devuelve las líneas a mostrar y la salida.
function claimRewards(winner) {
    setMissionProgress("playMatch", 1);
    incrementLifetimeMatchesPlayed();
    addLifetimeGoalsScored(state.score.me);

    const rewards = [];
    const coins = (n) => `<img class="lm-coin" src="${resolveAssetPath("assets/icons/coin.svg")}" alt=""> +${n.toLocaleString("es-ES")} monedas`;

    if (state.mapKey) {
        const win = winner === "me" && applyChallengeMatchWin(state.mapKey, state.matchNumber);
        if (win) {
            rewards.push(`💎 +${win.diamondsGained} diamantes`, `🎫 +${win.ticketsGained} Ticket de Gacha`, coins(win.coinsGained));
            if (win.mapCompleted) rewards.push("🏆 Mapa de Desafíos completado");
        }
        const next = state.matchNumber < CHALLENGE_MATCHES_PER_MAP && isChallengeMatchUnlocked(state.mapKey, state.matchNumber + 1);
        return {
            rewards,
            nextNumber: next ? state.matchNumber + 1 : null,
            backLabel: "Mapa de Desafíos",
            backHref: `pages/challenges/map.html?map=${encodeURIComponent(state.mapKey)}`,
        };
    }

    if (state.chapterKey) {
        const config = getStoryChapterConfig(state.chapterKey);
        const win = winner === "me" && applyStoryMatchWin(state.chapterKey, state.matchNumber);
        if (win) {
            rewards.push(`💎 +${win.diamondsGained} diamantes`, coins(win.egoFuelGained));
            if (win.chapterCompleted) rewards.push(`🏁 ${config ? config.title : "Capítulo"} completado`);
        }
        const next = config && state.matchNumber < config.totalMatches && isStoryMatchUnlocked(state.chapterKey, state.matchNumber + 1);
        return {
            rewards,
            nextNumber: next ? state.matchNumber + 1 : null,
            backLabel: "Historia",
            backHref: `pages/story/chapter.html?chapter=${encodeURIComponent(state.chapterKey)}`,
        };
    }

    let nextNumber = null;
    if (winner === "me" && TRANSFER_NODES.includes(state.character.id)) {
        const win = applyTransferMatchWin(state.character.id);
        if (win) {
            if (win.unlocked) rewards.push(`🔓 ${state.character.name} se une a tu colección`);
            if (win.copyGained) rewards.push(`⬆️ Nueva copia de ${state.character.name}`);
            rewards.push(coins(win.coinsGained), `💎 +${win.diamondsGained} diamantes`);
            if (win.nodeCompleted) rewards.push("🏁 Fichaje completado: siguiente desbloqueado");
            if (!win.nodeCompleted) nextNumber = state.matchNumber + 1;
        }
    }
    return { rewards, nextNumber, backLabel: "Mapa de Fichajes", backHref: "pages/transfers/index.html" };
}

function showFinal() {
    clearTimeout(autoTimer);
    const winner = getWinner(state);
    const { rewards, nextNumber, backLabel, backHref } = claimRewards(winner);
    const overlay = el("lm-final");
    overlay.className = `lm-final is-shown is-${winner}`;
    el("lm-final-title").textContent = winner === "me" ? "¡VICTORIA!" : winner === "rival" ? "DERROTA" : "EMPATE";
    el("lm-final-score").textContent = `${state.score.me} - ${state.score.rival}`;
    el("lm-final-goals").innerHTML = goalLog.length
        ? goalLog.map((g) => `<li class="${g.mine ? "is-me" : "is-rival"}">⚽ ${g.minute}' ${g.name}</li>`).join("")
        : "<li>Sin goles</li>";
    el("lm-final-rewards").innerHTML = rewards.map((r, i) => `<div style="animation-delay:${0.25 + i * 0.15}s">${r}</div>`).join("");

    const buttons = el("lm-final-buttons");
    buttons.innerHTML = "";
    const addButton = (label, primary, onClick) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "lm-final-btn" + (primary ? " is-primary" : "");
        btn.textContent = label;
        btn.addEventListener("click", onClick);
        buttons.appendChild(btn);
    };
    if (winner === "me" && nextNumber) {
        addButton("Siguiente partido ▶", true, () => {
            const query = new URLSearchParams(window.location.search);
            query.set("matchNumber", nextNumber);
            window.location.search = query.toString();
        });
    } else if (winner !== "me") {
        addButton("Revancha ↻", true, () => window.location.reload());
    }
    addButton(backLabel, buttons.children.length === 0, () => { window.location.href = resolveAssetPath(backHref); });
}
