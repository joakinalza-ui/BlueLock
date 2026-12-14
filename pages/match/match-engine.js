// Motor del partido: lógica pura, sin DOM. Cada acción es un duelo entre
// un jugador de cada equipo, con una de sus 6 estadísticas.

const DEFENSE_BONUS_PERCENT = 0.15;
const EARLY_SHOT_PENALTY = 0.5;
const PASS_BONUS = 0.05;
// Quien ataca (cualquiera de los dos) parte con ventaja: así hay goles.
const ATTACK_BONUS = 0.15;
// Cuánto pesa una ventaja: con las mismas estadísticas es 50/50; con un
// 25% más, alrededor de 70/30; con el doble, casi seguro.
const DUEL_SHARPNESS = 4;
// Entrada↔Regate, Interceptación↔Pase, Bloqueo↔Tiro.
const DEFENSE_MATCH = { entrada: "regate", interceptacion: "pase", bloqueo: "tiro" };
// Qué estadística se usa en cada acción.
const DUEL_STATS = {
    regate: "tecnica",
    pase: "inteligencia",
    tiro: "tiro",
    entrada: "fisico",
    interceptacion: "velocidad",
    bloqueo: "resistencia",
    parada: "inteligencia",
};

// --- Zonas de campo: 5 zonas desde tu portería (1) a la rival (5). El
// balón empieza en la 3 (centro).
const FIELD_ZONE_MIN = 1;
const FIELD_ZONE_MAX = 5;
const FIELD_ZONE_START = 3;
const FIELD_ZONE_MINE_GOAL = 1;
const FIELD_ZONE_RIVAL_GOAL = 5;

function clampZone(zone) {
    return Math.max(FIELD_ZONE_MIN, Math.min(FIELD_ZONE_MAX, zone));
}

function getAttackDirection(owner) {
    return owner === "me" ? 1 : -1;
}

// Qué fila de la formación defiende una zona: cada equipo defiende con
// su defensa cerca de su portería, el medio en el centro y la delantera
// presionando arriba.
function getDefendingRole(zone, defendingSide) {
    const ownZone = defendingSide === "me" ? zone : (FIELD_ZONE_MAX + FIELD_ZONE_MIN) - zone;
    if (ownZone <= 2) return "DEF";
    if (ownZone === 3) return "MED";
    return "DEL";
}

const ROLE_OFFENSIVE_RANK = { POR: 0, DEF: 1, MED: 2, DEL: 3 };

// --- Reloj: cada posesión consume un salto aleatorio de minutos.
const MATCH_MINUTES_11V11 = 90;
const MATCH_MINUTES_5V5 = 30;
const MATCH_MINUTE_JUMP_11V11 = { min: 6, max: 10 };
const MATCH_MINUTE_JUMP_5V5 = { min: 2, max: 4 };

function getMatchMinuteLimit(mode) {
    return mode === "11v11" ? MATCH_MINUTES_11V11 : MATCH_MINUTES_5V5;
}

function rollMinuteJump(mode) {
    const range = mode === "11v11" ? MATCH_MINUTE_JUMP_11V11 : MATCH_MINUTE_JUMP_5V5;
    return range.min + Math.random() * (range.max - range.min);
}

function advanceMatchMinute(state) {
    state.currentMinute = Math.min(state.matchMinuteLimit, state.currentMinute + rollMinuteJump(state.mode));
}

const pickRandom = (list) => list[Math.floor(Math.random() * list.length)] || null;

function getPlayersInRole(lineup, role) {
    return lineup.filter((c) => c.role === role);
}

// Quién arranca una posesión nueva: alguien del medio o del ataque.
function pickPressingPlayer(lineup) {
    const candidates = lineup.filter((c) => c.role === "MED" || c.role === "DEL");
    return pickRandom(candidates.length ? candidates : lineup);
}

// A quién llega un pase: siempre a alguien igual o más adelantado; cerca
// del área, a un delantero; si no, al que mejor construye.
function pickNextActivePlayer(lineup, currentId, zone) {
    if (lineup.length <= 1) return lineup[0] || null;
    const current = lineup.find((c) => c.id === currentId);
    const rank = current ? ROLE_OFFENSIVE_RANK[current.role] : 1;
    const others = lineup.filter((c) => c.id !== currentId);
    const forward = others.filter((c) => ROLE_OFFENSIVE_RANK[c.role] >= rank);
    const candidates = forward.length ? forward : others;

    if (zone >= FIELD_ZONE_RIVAL_GOAL - 1) {
        const strikers = getPlayersInRole(candidates, "DEL");
        if (strikers.length) return pickRandom(strikers);
    }

    const build = (c) => {
        const stats = getCharacterStatsAtLevel(c);
        return stats.tecnica + stats.inteligencia;
    };
    const best = Math.max(...candidates.map(build));
    return pickRandom(candidates.filter((c) => build(c) === best));
}

// Quién de un equipo disputa el balón en una zona (o para, si es tiro).
function pickMarker(lineup, zone, side, facingShot) {
    const role = facingShot ? "POR" : getDefendingRole(zone, side);
    const inRole = getPlayersInRole(lineup, role);
    return pickRandom(inRole.length ? inRole : lineup);
}

// Se elige una vez por jugada, para que el cara a cara no cambie solo.
function setUpPlay(state) {
    const shotOnMe = state.zone === FIELD_ZONE_MINE_GOAL;
    const shotOnRival = state.zone === FIELD_ZONE_RIVAL_GOAL;
    state.myDefender = pickMarker(state.lineup, state.zone, "me", shotOnMe);
    state.rivalDefender = pickMarker(state.rivalLineup, state.zone, "rival", false);
    state.rivalKeeper = shotOnRival ? pickMarker(state.rivalLineup, state.zone, "rival", true) : null;
}

function buildMatchState(extra, mode, lineup, rivalLineup, getRivalStats) {
    const state = Object.assign({
        mode,
        lineup,
        rivalLineup,
        getRivalStats,
        matchMinuteLimit: getMatchMinuteLimit(mode),
        currentMinute: 0,
        currentOwner: Math.random() < 0.5 ? "me" : "rival",
        zone: FIELD_ZONE_START,
        score: { me: 0, rival: 0 },
        activePlayer: pickPressingPlayer(lineup),
        rivalActivePlayer: pickPressingPlayer(rivalLineup),
    }, extra);
    setUpPlay(state);
    return state;
}

// Mi alineación para el modo del partido, con la fila de cada uno según
// la formación elegida.
function getMyMatchLineup(mode) {
    return mode === "5v5"
        ? getLineupWithRoles(getQuinteto(), FORMATIONS_5V5[getFormation5v5Key()])
        : getLineupWithRoles(getOnce(), FORMATIONS_11V11[getFormation11v11Key()]);
}

function createMatchState(character, matchNumber) {
    const mode = getTransferMatchMode(matchNumber);
    return buildMatchState(
        { character, matchNumber },
        mode,
        getMyMatchLineup(mode),
        getTransferRivalLineup(character, mode),
        (c) => getTransferRivalStatsAtLevel(c, matchNumber, character.id),
    );
}

// Desafíos: siempre 5v5, con la alineación propia de ese mapa.
function createChallengeMatchState(mapKey, matchNumber) {
    const rival = getChallengeRivalStatsForMatch(mapKey, matchNumber);
    return buildMatchState(
        { mapKey, matchNumber, rivalTeam: rival.rivalTeam },
        "5v5",
        getLineupWithRoles(getChallengeLineup(mapKey), FORMATIONS_5V5[getChallengeFormationKey(mapKey)]),
        rival.lineup,
        (c) => getStatsAtRivalLevel(c, rival.level),
    );
}

function createStoryMatchState(chapterKey, matchNumber) {
    const rival = getStoryRivalStatsForMatch(chapterKey, matchNumber);
    return buildMatchState(
        { chapterKey, matchNumber },
        rival.mode,
        getMyMatchLineup(rival.mode),
        rival.lineup,
        (c) => getStatsAtRivalLevel(c, rival.level),
    );
}

// Resultado esperado de mi lado: mi valor entre el suyo.
function getExpectedMargin({ myStat, rivalStat, bonus, penalty }) {
    return (myStat * (1 + (bonus || 0)) * (penalty || 1)) / rivalStat;
}

// Probabilidad de ganar el duelo.
function getWinChance(params) {
    const power = Math.pow(getExpectedMargin(params), DUEL_SHARPNESS);
    return power / (1 + power);
}

const between = (min, max) => min + Math.random() * (max - min);

// Primero se decide quién gana y después las cifras que se enseñan, que
// siempre cuadran con el resultado.
function resolveDuel(params) {
    const won = Math.random() < getWinChance(params);
    let mine = params.myStat * (1 + (params.bonus || 0)) * (params.penalty || 1) * between(0.9, 1.1);
    const rival = params.rivalStat * between(0.9, 1.1);
    if (won !== mine > rival) mine = rival * (won ? between(1.02, 1.12) : between(0.88, 0.98));
    return { myResult: Math.round(mine), rivalResult: Math.round(rival), won };
}

// Los datos de un duelo de ataque, sin resolverlo.
function getAttackDuel(state, action) {
    const attacker = state.activePlayer;
    const isShot = action === "tiro";
    const onTime = isShot && state.zone === FIELD_ZONE_RIVAL_GOAL;
    // Un tiro desde el área lo para el portero; antes de tiempo, quien
    // marque esa zona.
    const defender = onTime ? state.rivalKeeper : state.rivalDefender;
    const reply = Object.keys(DEFENSE_MATCH).find((key) => DEFENSE_MATCH[key] === action);
    const statKey = DUEL_STATS[action];
    const rivalStatKey = DUEL_STATS[onTime ? "parada" : reply];

    return {
        attacker,
        defender,
        statKey,
        rivalStatKey,
        params: {
            myStat: getCharacterStatsAtLevel(attacker)[statKey],
            rivalStat: state.getRivalStats(defender)[rivalStatKey],
            bonus: ATTACK_BONUS + (action === "pase" ? PASS_BONUS : 0),
            penalty: isShot && !onTime ? EARLY_SHOT_PENALTY : 1,
        },
    };
}

// Los datos de un duelo defensivo. Sin "choice" ni "rivalAction" es la
// vista previa: se enseña la media de lo que puede pasar.
function getDefenseDuel(state, choice, rivalAction) {
    const facingShot = state.zone === FIELD_ZONE_MINE_GOAL;
    const defender = state.myDefender;
    const attacker = state.rivalActivePlayer;
    const myStats = getCharacterStatsAtLevel(defender);
    const rivalStats = state.getRivalStats(attacker);
    const average = (stats, actions) => actions.reduce((sum, a) => sum + stats[DUEL_STATS[a]], 0) / actions.length;

    let statKey = null;
    if (facingShot) statKey = DUEL_STATS.parada;
    else if (choice) statKey = DUEL_STATS[choice];
    let rivalStatKey = null;
    if (facingShot) rivalStatKey = DUEL_STATS.tiro;
    else if (rivalAction) rivalStatKey = DUEL_STATS[rivalAction];

    return {
        facingShot,
        attacker,
        defender,
        statKey,
        rivalStatKey,
        params: {
            myStat: statKey ? myStats[statKey] : average(myStats, ["entrada", "interceptacion"]),
            rivalStat: (rivalStatKey ? rivalStats[rivalStatKey] : average(rivalStats, ["regate", "pase"])) * (1 + ATTACK_BONUS),
        },
    };
}

// Qué hace el rival: regate o pase al azar; tiro si llega a mi área.
function decideRivalAction(state) {
    if (state.zone === FIELD_ZONE_MINE_GOAL) return "tiro";
    return Math.random() < 0.5 ? "regate" : "pase";
}

// action: "regate" | "pase" | "tiro". El reloj solo avanza cuando acaba
// la posesión.
function resolvePlayerChoice(state, action) {
    const duel = getAttackDuel(state, action);
    const result = resolveDuel(duel.params);
    let outcome; // "advance" | "goal" | "turnover" | "miss"

    if (action === "tiro") {
        if (result.won) state.score.me += 1;
        outcome = result.won ? "goal" : "miss";
    } else if (result.won) {
        outcome = "advance";
        if (action === "pase") state.activePlayer = pickNextActivePlayer(state.lineup, state.activePlayer.id, state.zone);
        state.zone = clampZone(state.zone + getAttackDirection("me"));
    } else {
        outcome = "turnover";
    }

    if (outcome !== "advance") {
        advanceMatchMinute(state);
        state.currentOwner = "rival";
        if (outcome === "goal") state.zone = FIELD_ZONE_START;
        state.activePlayer = pickPressingPlayer(state.lineup);
        state.rivalActivePlayer = pickPressingPlayer(state.rivalLineup);
    }
    setUpPlay(state);

    return { action, outcome, result, duel };
}

// choice: "entrada" | "interceptacion" | "bloqueo", elegido sin saber qué
// hará el rival. Acertar da +15%; fallar, -15%.
function resolveDefenseChoice(state, choice) {
    const rivalAction = decideRivalAction(state);
    const predictionCorrect = DEFENSE_MATCH[choice] === rivalAction;
    const duel = getDefenseDuel(state, choice, rivalAction);
    const result = resolveDuel({
        ...duel.params,
        penalty: predictionCorrect ? 1 + DEFENSE_BONUS_PERCENT : 1 - DEFENSE_BONUS_PERCENT,
    });
    let outcome; // "intercepted" | "rivalAdvance" | "blocked" | "rivalGoal"

    if (rivalAction === "tiro") {
        if (!result.won) state.score.rival += 1;
        outcome = result.won ? "blocked" : "rivalGoal";
    } else if (result.won) {
        outcome = "intercepted";
    } else {
        state.zone = clampZone(state.zone + getAttackDirection("rival"));
        outcome = "rivalAdvance";
    }

    if (outcome !== "rivalAdvance") {
        advanceMatchMinute(state);
        state.currentOwner = "me";
        if (outcome === "rivalGoal") state.zone = FIELD_ZONE_START;
        state.activePlayer = pickPressingPlayer(state.lineup);
    }
    setUpPlay(state);

    return { choice, rivalAction, predictionCorrect, outcome, result, duel };
}

// --- Modo AUTO: elige con lo mismo que se ve en pantalla.
function decideAutoAttackAction(state) {
    if (state.zone === FIELD_ZONE_RIVAL_GOAL) return "tiro";
    const margin = (action) => getExpectedMargin(getAttackDuel(state, action).params);
    const nearGoal = state.zone >= FIELD_ZONE_RIVAL_GOAL - 1;
    const strikerAhead = state.activePlayer.role !== "DEL" && getPlayersInRole(state.lineup, "DEL").length;
    if (nearGoal && strikerAhead) return "pase";
    return margin("regate") > margin("pase") ? "regate" : "pase";
}

function decideAutoDefenseChoice(state) {
    // Ante un tiro solo cabe bloquear.
    if (state.zone === FIELD_ZONE_MINE_GOAL) return "bloqueo";
    return pickRandom(Object.keys(DEFENSE_MATCH));
}

function isMatchOver(state) {
    return state.currentMinute >= state.matchMinuteLimit;
}

function getWinner(state) {
    if (state.score.me > state.score.rival) return "me";
    if (state.score.rival > state.score.me) return "rival";
    return "draw";
}
