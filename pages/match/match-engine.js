// Motor de Command Battles: lógica pura, sin DOM. Usa funciones ya
// compartidas de main.js (getQuinteto, getOnce, getCharacterPower,
// getCharacterStatsAtLevel, getEquippedTechniqueId, findTechniqueById)
// para no duplicar cómo se leen el Quinteto/Once o las stats de un
// personaje.

const MATCH_PE_START = 100;
const TECHNIQUE_BONUS_PERCENT = 0.25;
const EARLY_SHOT_PENALTY = 0.5;
// Predicción defensiva: acertar la acción real del rival da +15% a mi
// resultado defensivo, fallarla da -15%.
const DEFENSE_BONUS_PERCENT = 0.15;
const DUEL_VARIANCE = 0.22;
// Entrada↔Regate, Interceptación↔Pase, Bloqueo↔Tiro.
const DEFENSE_MATCH = { entrada: "regate", interceptacion: "pase", bloqueo: "tiro" };
// Cada elemento gana al siguiente de la lista, cíclicamente
// (Aire > Montaña > Fuego > Bosque > Aire).
const ELEMENT_CYCLE = ["Aire", "Montaña", "Fuego", "Bosque"];

function doesElementBeat(attacker, defender) {
    const i = ELEMENT_CYCLE.indexOf(attacker);
    if (i === -1) return false;
    const beats = ELEMENT_CYCLE[(i + 1) % ELEMENT_CYCLE.length];
    return beats === defender;
}

// --- Zonas de campo: 5 zonas desde tu portería (1) a la rival (5). El
// balón empieza siempre en la 3 (Centro). Sustituye por completo al
// antiguo sistema de "pasos necesarios según diferencia de poder".
const FIELD_ZONE_MIN = 1;
const FIELD_ZONE_MAX = 5;
const FIELD_ZONE_START = 3;
const FIELD_ZONE_MINE_GOAL = 1;
const FIELD_ZONE_RIVAL_GOAL = 5;

function clampZone(zone) {
    return Math.max(FIELD_ZONE_MIN, Math.min(FIELD_ZONE_MAX, zone));
}

// +1 si el equipo con posesión ataca hacia la zona 5 (soy yo), -1 si
// ataca hacia la zona 1 (el rival).
function getAttackDirection(owner) {
    return owner === "me" ? 1 : -1;
}

// Puesto que defiende una zona ABSOLUTA (1 = junto a mi portería, 5 =
// junto a la rival) para el equipo defendingSide ("me" o "rival"):
// cada equipo defiende con su DEF cerca de SU PROPIA portería, su DEL
// presionando cerca de la portería contraria, y su MED en el centro —
// simétrico para los dos lados, solo mirado desde la portería de cada
// uno (por eso para "rival" se invierte la zona antes de mirar la
// tabla: su portería está en la zona 5 absoluta, no en la 1).
function getDefendingPositionForZone(zone, defendingSide) {
    const ownZone = defendingSide === "me" ? zone : (FIELD_ZONE_MAX + FIELD_ZONE_MIN) - zone;
    if (ownZone <= 2) return "DEF";
    if (ownZone === 3) return "MED";
    return "DEL";
}

// Media de una stat concreta entre los jugadores de lineup que ocupan
// EXACTAMENTE ese puesto (getStatsFn calcula las stats de cada uno, ya
// con su nivel correspondiente); si la
// alineación no tiene ningún jugador de ese puesto, cae a
// fallbackStats (la media de todo el equipo) para no romper el
// partido. Se usa tanto para resolver la Command Battle de verdad como
// para la estimación del modo AUTO — misma cifra en los dos sitios, a
// propósito.
// passiveBonus (opcional): cuánto suman las Pasivas de equipo (Sinergia,
// Mejora individual) a ESE stat en concreto -- ver computePassiveBonusMap
// más abajo. Sin esto, un defensor/portero de un puesto real en la
// alineación se queda con su stat en bruto (getStatsFn = getCharacterStatsAtLevel
// o el equivalente del rival) sin pasar nunca por las pasivas del
// equipo, aunque esas mismas pasivas SÍ suban su stat de ataque
// (fallbackStats, la media ya calculada con pasivas incluidas, solo se
// usa si no hay nadie de ese puesto en la alineación). Por eso antes
// atacar "sacaba mucho" y defender "sacaba poco": el ataque siempre
// pasaba por las pasivas, la defensa nunca.
// individualBonus (opcional): mapa por id de personaje con el bonus de
// SU PROPIA Pasiva Única de tipo "self" (p.ej. Envergadura Superior de
// Aryu) — a diferencia de passiveBonus (plano, igual para todo el
// equipo), este solo suma la stat del candidato concreto que lleva esa
// pasiva, no de los demás. Sin esto, las Pasivas Únicas "self" de los
// defensores nunca se notarían al defender (solo se aplican al puesto
// de campo del jugador ACTIVO al atacar, y un defensor casi nunca lo
// es — ver pickPressingPlayer).
function getPositionalDefenseStat(lineup, position, statKey, getStatsFn, fallbackStats, passiveBonus, individualBonus) {
    const candidates = lineup.filter((c) => c.position === position);
    if (!candidates.length) return fallbackStats[statKey];
    const total = candidates.reduce((sum, c) => {
        const own = (individualBonus && individualBonus[c.id] && individualBonus[c.id][statKey]) || 0;
        return sum + getStatsFn(c)[statKey] + own;
    }, 0);
    const bonus = (passiveBonus && passiveBonus[statKey]) || 0;
    return (total / candidates.length) + bonus;
}

// Diferencia, stat por stat, entre las stats de un equipo ANTES y
// DESPUÉS de aplicarle applyMatchStartPassiveEffects -- el bonus PURO
// que aporta el equipo (Sinergia, Mejora individual), para poder
// sumárselo también a la stat defensiva concreta de un puesto (ver
// getPositionalDefenseStat arriba), que si no se calcula en bruto y
// nunca pasa por las pasivas.
function computePassiveBonusMap(baseStats, boostedStats) {
    const bonus = {};
    Object.keys(boostedStats).forEach((key) => {
        bonus[key] = boostedStats[key] - (baseStats[key] || 0);
    });
    return bonus;
}

// Técnica Básica defensiva ("bloqueo" o "parada", según defienda un
// Tiro a puerta o no — ver resolveDefenseChoice) del primer jugador de
// ESE puesto en la alineación, si le llega el PE disponible. A
// diferencia de getAvailableTechnique (mi jugador activo al atacar,
// incluye el hueco equipado desde otro personaje), aquí solo se miran
// las 2 Técnicas Básicas FIJAS del defensor posicional — no hay
// "jugador activo" único al defender (getPositionalDefenseStat ya
// promedia entre varios si hay más de uno en ese puesto).
function getPositionalDefenseTechnique(lineup, position, actionType, peAvailable) {
    const candidate = lineup.find((c) => c.position === position);
    if (!candidate) return null;
    const technique = (candidate.techniques || []).find((t) => t.type === actionType);
    if (!technique) return null;
    if (technique.cost > peAvailable) return null;
    return technique;
}

// Orden ofensivo de puestos, usado por el PASE para decidir si el
// balón avanza (más ofensivo) o retrocede (más defensivo) una zona.
const POSITION_OFFENSIVE_RANK = { POR: 0, DEF: 1, MED: 2, DEL: 3 };

// --- Duración del partido en minutos, no en número fijo de posesiones:
// cada Command Battle sucede en un minuto concreto, que avanza un
// salto aleatorio independiente respecto al anterior. El partido
// termina en cuanto el minuto acumulado alcanza o supera el límite (90
// en 11v11, 30 en 5v5) — el último salto se recorta exactamente a ese
// límite en vez de pasarse.
const MATCH_MINUTES_11V11 = 90;
const MATCH_MINUTES_5V5 = 30;
const MATCH_MINUTE_JUMP_11V11 = { min: 10, max: 25 };
const MATCH_MINUTE_JUMP_5V5 = { min: 4, max: 10 };

function getMatchMinuteLimit(mode) {
    return mode === "11v11" ? MATCH_MINUTES_11V11 : MATCH_MINUTES_5V5;
}

function rollMinuteJump(mode) {
    const range = mode === "11v11" ? MATCH_MINUTE_JUMP_11V11 : MATCH_MINUTE_JUMP_5V5;
    return range.min + Math.random() * (range.max - range.min);
}

// Avanza el reloj antes de resolver la siguiente Command Battle,
// recortando al límite exacto si el salto se pasaría de él.
function advanceMatchMinute(state) {
    state.currentMinute = Math.min(state.matchMinuteLimit, state.currentMinute + rollMinuteJump(state.mode));
}

// Mi alineación activa para el modo del partido: el Quinteto Principal
// para 5v5, o el Once Principal (compartido entre todas las
// formaciones 11v11) para 11v11. Los huecos vacíos se descartan.
function getMyLineupCharacters(mode) {
    const ids = mode === "5v5" ? getQuinteto() : getOnce();
    return getLineupMembers(ids);
}

// El jugador "activo" (empieza siendo el primero de la alineación)
// aporta el elemento y las técnicas equipadas que determinan qué
// Command Battles pueden llevar bonus de Ego — sin él (alineación
// vacía) no hay ni elemento ni técnicas disponibles. Cambia de manos
// cada vez que se gana un PASE (ver resolvePlayerChoice).
function getInitialActivePlayer(lineup) {
    return lineup.length ? lineup[0] : null;
}

// A quién le pasa el balón el jugador activo tras ganar un PASE: el
// pase SIEMPRE va hacia adelante o al mismo rango, nunca hacia atrás
// (un MED no le pasa a un DEF, un DEL solo le pasa a otro DEL —
// POSITION_OFFENSIVE_RANK: POR<DEF<MED<DEL). Entre esos compañeros
// "hacia adelante" hay dos criterios, por orden:
//  1. Cerca de portería rival (zone >= la zona justo antes de
//     FIELD_ZONE_RIVAL_GOAL): si hay algún delantero entre los
//     candidatos, la prioridad es que LE llegue el balón a él (no
//     importa cuál de ellos si hay varios) para que sea quien remate en
//     cuanto llegue a esa zona.
//  2. Si no, se prioriza al de más Técnica (el que mejor construye
//     juego) — antes se elegía al azar entre los de rango más cercano,
//     lo que dejaba el balón "pegado" a quien fuera sin ningún
//     criterio futbolístico.
// Si nadie de la alineación tiene rango igual o mayor (alineación
// anómala, p. ej. solo porteros aparte de él), se cae a cualquier
// compañero para no romper el partido. Si solo hay uno en la
// alineación, se queda con el balón.
function pickNextActivePlayer(lineup, currentId, zone) {
    if (lineup.length <= 1) return lineup[0] || null;
    const currentPlayer = lineup.find((c) => c.id === currentId);
    const currentRank = currentPlayer ? (POSITION_OFFENSIVE_RANK[currentPlayer.position] ?? 1) : 1;

    const others = lineup.filter((c) => c.id !== currentId);
    const forwardCandidates = others.filter((c) => (POSITION_OFFENSIVE_RANK[c.position] ?? 1) >= currentRank);
    const candidates = forwardCandidates.length ? forwardCandidates : others;

    if (zone >= FIELD_ZONE_RIVAL_GOAL - 1) {
        const strikers = candidates.filter((c) => c.position === "DEL");
        if (strikers.length) return strikers[Math.floor(Math.random() * strikers.length)];
    }

    const tecnicaOf = (c) => getCharacterStatsAtLevel(c).tecnica;
    const bestTecnica = Math.max(...candidates.map(tecnicaOf));
    const bestCandidates = candidates.filter((c) => tecnicaOf(c) === bestTecnica);

    return bestCandidates[Math.floor(Math.random() * bestCandidates.length)];
}

// Quién arranca la siguiente posesión (jugador "activo" nuevo) cada vez
// que el balón cambia de manos por un motivo que NO es un Pase
// completado dentro de la misma posesión -- gol (a favor o en contra),
// pérdida de balón, robo, bloqueo. Sin esto, el mismo jugador que
// acababa de marcar o perder el balón se quedaba como activo para
// SIEMPRE hasta el siguiente Pase con éxito, así que solía ser
// justo él quien "participaba" (por elemento/stats) en la jugada
// siguiente, tuviera sentido o no. Al azar entre medios y delanteros
// (los que más lógicamente presionan/reciben al arrancar una jugada
// nueva), o cualquiera si la alineación no tiene ninguno de los dos.
function pickPressingPlayer(lineup) {
    if (!lineup.length) return null;
    const candidates = lineup.filter((c) => c.position === "MED" || c.position === "DEL");
    const pool = candidates.length ? candidates : lineup;
    return pool[Math.floor(Math.random() * pool.length)];
}

// Media de las 4 stats de la alineación activa — se sigue usando para
// el lado que ATACA (mi Regate/Pase/Tiro, o el Regate/Pase/Tiro del
// rival cuando me toca defender). Con la alineación vacía se usa una
// base mínima para que el partido no se rompa, aunque no debería
// llegarse a esa situación en el uso normal.
function getMyAverageStats(lineup) {
    if (!lineup.length) return { tiro: 1, tecnica: 1, defensa: 1, parada: 1 };
    const totals = { tiro: 0, tecnica: 0, defensa: 0, parada: 0 };
    lineup.forEach((character) => {
        const stats = getCharacterStatsAtLevel(character);
        totals.tiro += stats.tiro || 0;
        totals.tecnica += stats.tecnica || 0;
        totals.defensa += stats.defensa || 0;
        totals.parada += stats.parada || 0;
    });
    return {
        tiro: totals.tiro / lineup.length,
        tecnica: totals.tecnica / lineup.length,
        defensa: totals.defensa / lineup.length,
        parada: totals.parada / lineup.length,
    };
}

// Aplica un bloque de effects (matchStart) de UNA pasiva a la media del
// equipo (myStats) — ABSOLUTO sobre la media, no por-jugador, porque
// las Command Battles siempre comparan medias de equipo, nunca stats
// individuales sueltas. requiresTeammateId (p. ej. "Hermanos Wanima")
// solo se activa si ese compañero concreto también está en la
// alineación; requiresTeamCount (Sinergia de Equipo) solo si hay al
// menos ese número de compañeros con ese equipoOriginal — el bonus
// vale para TODA la alineación, no solo para los de ese equipo, por
// eso sigue sumando sobre la misma myStats compartida. El guard
// `!effect.stats` ignora limpiamente cualquier efecto de otro tipo sin
// stats definidos, por si acaso.
function applyPassiveEffectList(myStats, lineup, effects, multiplier) {
    effects.forEach((effect) => {
        if (effect.trigger !== "matchStart") return;
        if (!effect.stats) return;
        // "duoBond" (p.ej. Vínculo con Isagi de Bachira), "duoBondMirror"
        // (la misma pasiva reflejada en la Ficha del otro miembro del
        // vínculo, p.ej. Isagi o Nagi -- puramente decorativa, NO se
        // vuelve a calcular aquí para no duplicar el bonus que ya aporta
        // el portador original), "self" (p.ej. Monstruo Físico de
        // Tokimitsu) y "selfComeback" (p.ej. El Héroe de Kunigami) NO
        // suman a la media compartida del equipo como el resto -- ver
        // computeIndividualBonus/getComebackBonus/resolvePlayerChoice.
        if (effect.kind === "duoBond" || effect.kind === "duoBondMirror" || effect.kind === "self" || effect.kind === "selfComeback") return;
        if (effect.requiresTeammateId && !lineup.some((c) => c.id === effect.requiresTeammateId)) return;
        if (effect.requiresTeamCount) {
            const count = lineup.filter((c) => c.equipoOriginal === effect.requiresTeamCount.equipoOriginal).length;
            if (count < effect.requiresTeamCount.min) return;
        }
        const amount = effect.baseAmount * multiplier;
        effect.stats.forEach((statKey) => {
            myStats[statKey] = (myStats[statKey] || 0) + amount;
        });
    });
}

// Aplica los efectos "al empezar el partido" de TODAS las pasivas de
// cada titular de una alineación — la MÍA o la del RIVAL (Mapa de
// Fichajes/Desafíos/Historia también tienen pasivas reales, ver los
// createXMatchState más abajo), por eso el nivel de cada
// personaje no se leen aquí con getCharacterLevel/getCharacterCopies
// directamente sino a través de getLevel/getUniqueLevel — para mi
// alineación son esas mismas funciones (mi progreso real), para la
// rival son su nivel fijo de ese nodo/mapa/capítulo (nunca mi
// progreso). Dos fuentes, con reglas distintas:
//  - character.passives (pasivas normales propias, tipo "Mejora de
//    Tiro"): bloqueada del todo hasta que el NIVEL del personaje
//    alcanza su unlockLevel (getGenericAbilityLevel, mismo cálculo por
//    índice que usa la ficha para pintarlas — ver main.js), y desde
//    ahí escala un +20% de su bonus base por cada nivel adicional
//    (getOwnPassiveLevelMultiplier).
//  - character.uniquePassive: su nivel (1 a 5) sube con las copias
//    repetidas y cada nivel suma +22,5% de su bonus base (ver
//    getUniquePassiveMultiplier).
function applyMatchStartPassiveEffects(teamStats, lineup, getLevel, getUniqueLevel) {
    lineup.forEach((character) => {
        const skills = character.trained && character.trained.skills;
        if (skills) {
            // Entrenado: sus habilidades fijas, propias y aprendidas.
            skills.list.forEach((skill) => {
                const passive = findPassiveById(skill.id);
                if (passive) applyPassiveEffectList(teamStats, lineup, passive.effects, getSkillMultiplier(skill));
            });
        } else {
            // Rivales: sus pasivas según el nivel de ese partido.
            const characterLevel = getLevel(character);
            (character.passives || []).forEach((passive, index) => {
                const level = getGenericAbilityLevel(characterLevel, index);
                if (level < 1) return;
                applyPassiveEffectList(teamStats, lineup, passive.effects, getOwnPassiveLevelMultiplier(level));
            });
        }

        const uniqueEffects = character.uniquePassive && character.uniquePassive.effects;
        if (!uniqueEffects) return;
        applyPassiveEffectList(teamStats, lineup, uniqueEffects, getUniquePassiveMultiplier(getMemberUniqueLevel(character, getUniqueLevel)));
    });
}

// Pasivas Únicas que benefician a UNO o DOS personajes concretos, nunca
// a todo el equipo -- por eso se calculan aparte, como un mapa por id
// de personaje, en vez de mutar teamStats directamente (ver
// applyPassiveEffectList, que las ignora explícitamente). Dos tipos:
//  - "duoBond" (p.ej. Vínculo con Isagi de Bachira, Genios Novatos de
//    Reo): requiere que el compañero (effect.partnerId) esté también en
//    la alineación, igual que requiresTeammateId; si se cumple, el
//    bonus se apunta tanto al portador de la pasiva como a su compañero
//    (el vínculo es mutuo). "duoBondMirror" (la misma pasiva reflejada
//    en la Ficha del otro miembro del vínculo, p.ej. Isagi o Nagi) NO
//    se vuelve a calcular aquí -- solo existe para que su propia Ficha
//    muestre el texto, el bonus real ya lo aporta el "duoBond" original.
//  - "self" (p.ej. Monstruo Físico de Tokimitsu, El Rey de Barou): sin
//    condición, solo para el propio portador.
// Solo se usa cuando el personaje ACTÚA (jugador activo al atacar, o
// defensor de su puesto al defender -- ver resolvePlayerChoice y
// getPositionalDefenseStat), nunca como bonus de equipo. Mismo escalado
// por copias que el resto de Pasivas Únicas.
function computeIndividualBonus(lineup, getUniqueLevel) {
    const bonus = {};
    const addTo = (id, statKey, amount) => {
        if (!bonus[id]) bonus[id] = {};
        bonus[id][statKey] = (bonus[id][statKey] || 0) + amount;
    };

    lineup.forEach((character) => {
        const uniqueEffects = character.uniquePassive && character.uniquePassive.effects;
        if (!uniqueEffects) return;
        const multiplier = getUniquePassiveMultiplier(getMemberUniqueLevel(character, getUniqueLevel));

        uniqueEffects.forEach((effect) => {
            if (effect.kind === "duoBond") {
                if (!lineup.some((c) => c.id === effect.partnerId)) return;
                const amount = Math.round(effect.baseAmount * multiplier);
                effect.stats.forEach((statKey) => {
                    addTo(character.id, statKey, amount);
                    addTo(effect.partnerId, statKey, amount);
                });
                return;
            }
            if (effect.kind === "self") {
                const amount = Math.round(effect.baseAmount * multiplier);
                effect.stats.forEach((statKey) => addTo(character.id, statKey, amount));
            }
        });
    });
    return bonus;
}

// Vínculo por marcador (p.ej. El Héroe de Kunigami): a diferencia de
// computeIndividualBonus (calculado UNA vez al crear el partido), este
// depende del marcador EN VIVO, así que se recalcula en cada resolución
// -- solo aplica mientras EL EQUIPO DEL PORTADOR va empatado o
// perdiendo, y solo para el jugador ACTIVO en ese momento (nunca todo
// el equipo). ownScore/opponentScore (no siempre state.score.me/.rival
// directamente) permiten reutilizar la misma función tanto para MI lado
// (ownScore=state.score.me) como para el RIVAL (ownScore=state.score.rival,
// ver resolveDefenseChoice) -- el marcador "a favor" es distinto según
// de quién se mire. getUniqueLevel también se recibe como parámetro: para
// mí es mi progreso real (sus copias), para el rival es su
// nivel fijo de ese nodo/mapa/capítulo (nunca mi progreso).
function getComebackBonus(character, ownScore, opponentScore, getUniqueLevel) {
    if (!character) return {};
    const uniqueEffects = character.uniquePassive && character.uniquePassive.effects;
    if (!uniqueEffects) return {};
    if (ownScore > opponentScore) return {};
    const multiplier = getUniquePassiveMultiplier(getMemberUniqueLevel(character, getUniqueLevel));
    const bonus = {};
    uniqueEffects.forEach((effect) => {
        if (effect.kind !== "selfComeback") return;
        const amount = Math.round(effect.baseAmount * multiplier);
        effect.stats.forEach((statKey) => {
            bonus[statKey] = (bonus[statKey] || 0) + amount;
        });
    });
    return bonus;
}

function smallVariance(range) {
    return (Math.random() * 2 - 1) * range;
}

// Resuelve una Command Battle. myStat/rivalStat ya son el valor base
// (Técnica, Tiro, Defensa o Parada según corresponda). techniqueBonus
// es el % ya decidido por quien llama (0 si no se usa técnica).
// penaltyMultiplier es 0.5 solo para el Tiro intentado antes de tiempo.
function resolveCommandBattle({ myStat, rivalStat, myElement, rivalElement, techniqueBonus, penaltyMultiplier, reliabilityBonus }) {
    const elementalMultiplier = doesElementBeat(myElement, rivalElement) ? 1.15 : 1;
    const reliabilityMultiplier = 1 + (reliabilityBonus || 0);
    let myResult = myStat * (1 + (techniqueBonus || 0)) * elementalMultiplier * reliabilityMultiplier;
    myResult *= penaltyMultiplier || 1;
    // Cada lado puede rendir hasta un 22% más o menos: así una ventaja o
    // una habilidad suben la probabilidad poco a poco, sin decidirlo todo.
    myResult += smallVariance(myResult * DUEL_VARIANCE);

    const rivalResult = rivalStat + smallVariance(rivalStat * DUEL_VARIANCE);

    return { myResult: Math.round(myResult), rivalResult: Math.round(rivalResult), won: myResult > rivalResult };
}

// Qué intenta el rival en esta Command Battle de su posesión: Regate o
// Pase (al azar) mientras el balón no esté en su zona de tiro (junto a
// MI portería, zona 1), Tiro en cuanto llega ahí — nunca se revela
// antes de que el jugador elija su predicción defensiva.
function decideRivalAction(state) {
    if (state.zone === FIELD_ZONE_MINE_GOAL) return "tiro";
    return Math.random() < 0.5 ? "regate" : "pase";
}

function createMatchState(character, matchNumber) {
    const mode = getTransferMatchMode(matchNumber);
    const lineup = getMyLineupCharacters(mode);
    const myStats = getMyAverageStats(lineup);
    const myBaseStats = { ...myStats };
    applyMatchStartPassiveEffects(myStats, lineup, (c) => getCharacterLevel(c.id), (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));
    const myPassiveBonus = computePassiveBonusMap(myBaseStats, myStats);
    const individualBonus = computeIndividualBonus(lineup, (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));
    const activePlayer = getInitialActivePlayer(lineup);
    // El rival del Mapa de Fichajes tiene nivel FIJOS por
    // nodo y partido (ver TRANSFER_RIVAL_DATA en main.js) — nunca la
    // media/nivel de mi propio equipo. rivalLineup (todo su equipo,
    // real, no solo el objetivo del nodo) es lo que permite elegir un
    // defensor por puesto según la zona del balón, y también lo que
    // cuentan sus propias pasivas (Sinergia de Equipo) — con el MISMO
    // nivel fijo del nodo para todos, nunca mi progreso real
    // de esos personajes.
    const rivalStats = getTransferRivalStatsAtLevel(character, matchNumber);
    const rivalBaseStats = { ...rivalStats };
    const rivalLineup = getTransferRivalLineup(character, mode);
    const getRivalLevel = () => getTransferRivalLevel(character.id, matchNumber);
    const getRivalUniqueLevel = () => getUniquePassiveLevel(getTransferRivalCopies(character.id));
    applyMatchStartPassiveEffects(rivalStats, rivalLineup, getRivalLevel, getRivalUniqueLevel);
    const rivalPassiveBonus = computePassiveBonusMap(rivalBaseStats, rivalStats);
    const rivalIndividualBonus = computeIndividualBonus(rivalLineup, getRivalUniqueLevel);
    const rivalActivePlayer = getInitialActivePlayer(rivalLineup);

    return addMatchExtras({
        character,
        matchNumber,
        mode,
        lineup,
        rivalLineup,
        // Stats de un compañero cualquiera del equipo rival, al mismo
        // nivel fijo del nodo (igual que rivalStats arriba).
        getRivalCharacterStats: (c) => getTransferRivalStatsAtLevel(c, matchNumber, character.id),
        getRivalUniqueLevel,
        matchMinuteLimit: getMatchMinuteLimit(mode),
        currentMinute: 0,
        currentOwner: Math.random() < 0.5 ? "me" : "rival",
        zone: FIELD_ZONE_START,
        score: { me: 0, rival: 0 },
        pe: MATCH_PE_START,
        peMax: MATCH_PE_START,
        myStats,
        myPassiveBonus,
        individualBonus,
        rivalStats,
        rivalPassiveBonus,
        rivalIndividualBonus,
        activePlayer,
        rivalActivePlayer,
        isOver: false,
    });
}

// Partido de Desafíos: siempre 5v5, mi alineación es la restringida al
// mapa (getChallengeLineup — por equipoOriginal o por rareza según el
// mapa), el rival es un equipo completo (no un personaje único)
// resuelto por getChallengeRivalStatsForMatch — sus stats agregadas ya
// vienen medias entre su alineación de hasta 5, y rivalLineup permite
// elegir un defensor concreto por puesto según la zona del balón (ver
// getPositionalDefenseStat). "state.character" (usado por
// resolveCommandBattle/resolveDefenseChoice solo para leer .element
// del rival) se fija al primer miembro de esa alineación rival, igual
// de simplificado que en el Mapa de Fichajes (el rival no rota de
// elemento a media Command Battle, es fijo todo el partido).
function createChallengeMatchState(mapKey, matchNumber) {
    const lineup = getLineupMembers(getChallengeLineup(mapKey));
    const myStats = getMyAverageStats(lineup);
    const myBaseStats = { ...myStats };
    applyMatchStartPassiveEffects(myStats, lineup, (c) => getCharacterLevel(c.id), (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));
    const myPassiveBonus = computePassiveBonusMap(myBaseStats, myStats);
    const individualBonus = computeIndividualBonus(lineup, (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));
    const activePlayer = getInitialActivePlayer(lineup);

    const rival = getChallengeRivalStatsForMatch(mapKey, matchNumber);
    const rivalStats = rival.stats;
    const rivalBaseStats = { ...rivalStats };
    const getRivalLevel = () => rival.level;
    const getRivalUniqueLevel = () => getUniquePassiveLevel(rival.copies);
    applyMatchStartPassiveEffects(rivalStats, rival.lineup, getRivalLevel, getRivalUniqueLevel);
    const rivalPassiveBonus = computePassiveBonusMap(rivalBaseStats, rivalStats);
    const rivalIndividualBonus = computeIndividualBonus(rival.lineup, getRivalUniqueLevel);
    const rivalActivePlayer = getInitialActivePlayer(rival.lineup);

    return addMatchExtras({
        mapKey,
        rivalTeam: rival.rivalTeam,
        rivalLineup: rival.lineup,
        getRivalCharacterStats: (c) => getStatsAtRivalLevel(c, rival.level),
        getRivalUniqueLevel,
        character: rival.lineup[0] || { element: null },
        matchNumber,
        mode: "5v5",
        lineup,
        matchMinuteLimit: getMatchMinuteLimit("5v5"),
        currentMinute: 0,
        currentOwner: Math.random() < 0.5 ? "me" : "rival",
        zone: FIELD_ZONE_START,
        score: { me: 0, rival: 0 },
        pe: MATCH_PE_START,
        peMax: MATCH_PE_START,
        myStats,
        myPassiveBonus,
        individualBonus,
        rivalStats,
        rivalPassiveBonus,
        rivalIndividualBonus,
        activePlayer,
        rivalActivePlayer,
        isOver: false,
    });
}

// Partido de Historia: mi alineación es la normal (Quinteto/Once, según
// el modo que le toque a ese partido — igual que en el Mapa de
// Fichajes, no la restringida de Desafíos), el rival es un equipo
// genérico escalable (getStoryRivalStatsForMatch, sin equipoOriginal
// concreto) al nivel fijos de ese capítulo/partido.
// "state.character" se fija al primer miembro de esa alineación rival,
// igual de simplificado que en Desafíos.
function createStoryMatchState(chapterKey, matchNumber) {
    const rival = getStoryRivalStatsForMatch(chapterKey, matchNumber);
    const lineup = getMyLineupCharacters(rival.mode);
    const myStats = getMyAverageStats(lineup);
    const myBaseStats = { ...myStats };
    applyMatchStartPassiveEffects(myStats, lineup, (c) => getCharacterLevel(c.id), (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));
    const myPassiveBonus = computePassiveBonusMap(myBaseStats, myStats);
    const individualBonus = computeIndividualBonus(lineup, (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));
    const activePlayer = getInitialActivePlayer(lineup);

    const rivalStats = rival.stats;
    const rivalBaseStats = { ...rivalStats };
    const getRivalLevel = () => rival.level;
    const getRivalUniqueLevel = () => getUniquePassiveLevel(rival.copies);
    applyMatchStartPassiveEffects(rivalStats, rival.lineup, getRivalLevel, getRivalUniqueLevel);
    const rivalPassiveBonus = computePassiveBonusMap(rivalBaseStats, rivalStats);
    const rivalIndividualBonus = computeIndividualBonus(rival.lineup, getRivalUniqueLevel);
    const rivalActivePlayer = getInitialActivePlayer(rival.lineup);

    return addMatchExtras({
        chapterKey,
        rivalLineup: rival.lineup,
        getRivalCharacterStats: (c) => getStatsAtRivalLevel(c, rival.level),
        getRivalUniqueLevel,
        character: rival.lineup[0] || { element: null },
        matchNumber,
        mode: rival.mode,
        lineup,
        matchMinuteLimit: getMatchMinuteLimit(rival.mode),
        currentMinute: 0,
        currentOwner: Math.random() < 0.5 ? "me" : "rival",
        zone: FIELD_ZONE_START,
        score: { me: 0, rival: 0 },
        pe: MATCH_PE_START,
        peMax: MATCH_PE_START,
        myStats,
        myPassiveBonus,
        individualBonus,
        rivalStats,
        rivalPassiveBonus,
        rivalIndividualBonus,
        activePlayer,
        rivalActivePlayer,
        isOver: false,
    });
}

// Técnica del jugador activo que corresponde a una acción concreta
// (regate, pase o tiro), si tiene una equipada de ese tipo y le llega
// el PE.
function getAvailableTechnique(state, actionType) {
    if (!state.activePlayer) return null;
    const equippedId = getEquippedTechniqueId(state.activePlayer.id);
    const candidates = [...state.activePlayer.techniques];
    if (equippedId) {
        const found = findTechniqueById(equippedId);
        if (found) candidates.push(found.technique);
    }
    const match = candidates.find((t) => t.type === actionType);
    if (!match) return null;
    if (match.cost > state.pe) return null;
    return match;
}

// action: "regate" | "pase" | "tiro". useTechnique: true para gastar
// PE y aplicar el bonus de la técnica disponible para esa acción. El
// reloj NO avanza mientras se encadenan Regate/Pase exitosos dentro de
// la misma posesión — solo salta (ver advanceMatchMinute) cuando esta
// termina (gol o pérdida de balón), justo antes de que empiece la
// posesión del rival.
// --- Habilidades de jugada, jugadas especiales y conexiones (datos en
// skills-data.js). "side" es "me" o "rival". Las habilidades se activan
// solas cuando se cumple su condición y les quedan usos.
function addMatchExtras(state) {
    state.skillUses = {};
    state.scorers = {};
    state.flags = { me: {}, rival: {} };
    state.connections = {
        me: getActiveConnections(state.lineup.map((c) => c.id)),
        rival: getActiveConnections(state.rivalLineup.map((c) => c.id)),
    };
    return state;
}

function getSituationalSkills(member) {
    if (!member) return [];
    const list = member.trained && member.trained.skills
        ? member.trained.skills.list
        : (member.passives || []).map((passive) => ({ id: passive.id, gold: false }));
    return list
        .map((entry) => {
            const key = String(entry.id).replace(/^sk-/, "");
            return SITUATIONAL_SKILLS[key] && String(entry.id).startsWith("sk-")
                ? { key, skill: SITUATIONAL_SKILLS[key], gold: !!entry.gold }
                : null;
        })
        .filter(Boolean);
}

function getUsesKey(side, member, key) {
    return `${side}:${member.id}:${key}`;
}

function getSkillContext(state, side, member, extra) {
    const mine = side === "me";
    const progress = state.currentMinute / state.matchMinuteLimit;
    const flags = state.flags[side];
    return Object.assign({
        zone: mine ? state.zone : (FIELD_ZONE_MAX + FIELD_ZONE_MIN) - state.zone,
        diff: mine ? state.score.me - state.score.rival : state.score.rival - state.score.me,
        progress,
        // El rival no gasta energía: se le va acabando con el partido.
        energy: mine ? state.pe : Math.round(100 * (1 - progress)),
        received: !!member && flags.received === member.id,
        recovered: !!flags.recovered,
        scored: !!member && !!state.scorers[`${side}:${member.id}`],
    }, extra);
}

function getActiveSkills(state, side, member, phase, extra) {
    if (!member) return [];
    const context = getSkillContext(state, side, member, extra);
    return getSituationalSkills(member)
        .filter(({ key, skill, gold }) => skill.side === phase
            && (state.skillUses[getUsesKey(side, member, key)] || 0) < skill.uses + (gold ? 1 : 0)
            && skill.test(context))
        .map(({ key, skill, gold }) => ({
            key,
            member,
            side,
            gold,
            name: skill.name,
            bonus: (skill.bonus || 0) * (gold ? SKILL_GOLD_FACTOR : 1),
            relief: skill.relief ? (gold ? 0.9 : skill.relief) : 0,
            energy: Math.round((skill.energy || 0) * (gold ? SKILL_GOLD_FACTOR : 1)),
        }));
}

function spendSkills(state, skills) {
    skills.forEach((skill) => {
        const key = getUsesKey(skill.side, skill.member, skill.key);
        state.skillUses[key] = (state.skillUses[key] || 0) + 1;
    });
}

// La jugada especial (multicolor) de un jugador, si le quedan usos.
function getSpecialMove(state, side, member) {
    if (!member || !member.special) return null;
    let max = SPECIAL_USES[member.rarity];
    let unique = 1;
    if (side === "me") {
        unique = getMemberUniqueLevel(member, (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));
        if (getCharacterLevel(member.id) >= LEVEL_MAX) max += 1;
    } else if (state.getRivalUniqueLevel) {
        unique = state.getRivalUniqueLevel(member);
    }
    const left = max - (state.skillUses[getUsesKey(side, member, "special")] || 0);
    if (left <= 0) return null;
    return {
        member,
        side,
        key: "special",
        name: member.special.name,
        action: member.special.action,
        bonus: SPECIAL_POWER[member.rarity] + 0.03 * (unique - 1),
        left,
    };
}

function getConnectionFor(state, side, member) {
    if (!member) return null;
    return state.connections[side].find((c) => c.members.includes(member.id)) || null;
}

function sumBonus(skills) {
    return skills.reduce((total, skill) => total + skill.bonus, 0);
}

// El jugador de mi equipo que defiende ahora.
function getMyDefender(state) {
    const facingShot = state.zone === FIELD_ZONE_MINE_GOAL;
    const position = facingShot ? "POR" : getDefendingPositionForZone(state.zone, "me");
    return state.lineup.find((c) => c.position === position) || state.activePlayer;
}

// La jugada especial que puede usar ahora quien defiende: parada ante un
// tiro, defensa en el resto.
function getDefenseSpecial(state) {
    const special = getSpecialMove(state, "me", getMyDefender(state));
    const needed = state.zone === FIELD_ZONE_MINE_GOAL ? "parada" : "defensa";
    return special && special.action === needed ? special : null;
}

// La jugada especial de ataque del jugador que lleva el balón.
function getAttackSpecial(state) {
    const special = getSpecialMove(state, "me", state.activePlayer);
    return special && ["tiro", "regate", "pase"].includes(special.action) ? special : null;
}

// Resultado esperado de mi lado, sin el margen aleatorio.
function getExpectedMargin(params) {
    const elemental = doesElementBeat(params.myElement, params.rivalElement) ? 1.15 : 1;
    return params.myStat * (1 + (params.techniqueBonus || 0)) * elemental * (1 + (params.reliabilityBonus || 0))
        * (params.penaltyMultiplier || 1) / params.rivalStat;
}

// Los datos de un duelo de ataque, sin resolverlo: quién defiende y con
// qué valores. Lo usan resolvePlayerChoice y la pantalla del partido
// (para enseñar el cara a cara y la probabilidad).
function getAttackBattle(state, action, technique, special) {
    // Cada Técnica tiene su PROPIO elemento (characters-data.js), que no
    // tiene por qué coincidir con el del jugador que la lleva: si se usa,
    // manda el de la Técnica.
    const activeElement = technique ? technique.element : (state.activePlayer ? state.activePlayer.element : null);
    // Bonus individuales (duoBond/self): solo si actúa su portador. El de
    // marcador (selfComeback) depende del resultado en vivo.
    const individualBonus = (state.individualBonus && state.activePlayer && state.individualBonus[state.activePlayer.id]) || {};
    const comebackBonus = getComebackBonus(state.activePlayer, state.score.me, state.score.rival, (c) => getUniquePassiveLevel(getCharacterCopies(c.id)));

    const isShot = action === "tiro";
    // Regate/Pase los defiende el puesto de la zona (nunca el portero). Un
    // Tiro desde la zona 5 lo para el portero; antes de tiempo, el puesto
    // de esa zona con su Defensa y con penalización.
    const onTime = isShot && state.zone === FIELD_ZONE_RIVAL_GOAL;
    const defendingPosition = onTime ? "POR" : getDefendingPositionForZone(state.zone, "rival");
    const defenseStatKey = onTime ? "parada" : "defensa";
    const statKey = isShot ? "tiro" : "tecnica";

    const attacker = state.activePlayer;
    const skills = getActiveSkills(state, "me", attacker, "attack", { action });
    const link = getConnectionFor(state, "me", attacker);
    const myBoost = sumBonus(skills) + (link ? CONNECTION_MATCH_BONUS : 0) + (special ? special.bonus : 0);

    // Quien me defiende también tiene sus habilidades.
    const defender = state.rivalLineup.find((c) => c.position === defendingPosition) || null;
    const rivalChoice = Object.keys(DEFENSE_MATCH).find((key) => DEFENSE_MATCH[key] === action);
    const rivalSkills = getActiveSkills(state, "rival", defender, "defense", { choice: rivalChoice, correct: false, shot: onTime });
    const rivalLink = getConnectionFor(state, "rival", defender);
    let rivalSpecial = null;
    // Los porteros rivales de 2★ o más guardan su parada especial para
    // un tiro a puerta.
    if (onTime && defender && defender.rarity >= 2) {
        const move = getSpecialMove(state, "rival", defender);
        if (move && move.action === "parada") rivalSpecial = move;
    }
    let rivalBoost = sumBonus(rivalSkills) + (rivalLink ? CONNECTION_MATCH_BONUS : 0) + (rivalSpecial ? rivalSpecial.bonus : 0);
    if (special && special.action === "tiro") rivalBoost -= 0.1;

    let penalty = isShot && !onTime ? EARLY_SHOT_PENALTY : 1;
    if (penalty < 1) {
        skills.forEach((skill) => { penalty = Math.max(penalty, skill.relief || 0); });
        if (special && special.action === "tiro") penalty = 1;
    }

    const rivalStat = getPositionalDefenseStat(state.rivalLineup, defendingPosition, defenseStatKey, state.getRivalCharacterStats, state.rivalStats, state.rivalPassiveBonus, state.rivalIndividualBonus);

    return {
        defendingPosition,
        statKey,
        defenseStatKey,
        skills,
        rivalSkills,
        special: special || null,
        rivalSpecial,
        link,
        params: {
            myStat: (state.myStats[statKey] + (individualBonus[statKey] || 0) + (comebackBonus[statKey] || 0)) * (1 + myBoost),
            rivalStat: rivalStat * (1 + rivalBoost),
            myElement: activeElement,
            rivalElement: state.character.element,
            techniqueBonus: technique ? TECHNIQUE_BONUS_PERCENT : 0,
            penaltyMultiplier: penalty,
            reliabilityBonus: action === "pase" ? 0.05 : 0,
        },
    };
}

// Tras un duelo: habilidades de energía y la voz de mando.
function applyAfterSkills(state, player, won, goal, events) {
    const used = [];
    getActiveSkills(state, "me", player, "after", { won, goal: false }).forEach((skill) => used.push(skill));
    if (goal) {
        state.lineup.forEach((member) => {
            getActiveSkills(state, "me", member, "after", { won: false, goal: true }).forEach((skill) => used.push(skill));
        });
    }
    spendSkills(state, used);
    used.forEach((skill) => {
        state.pe = Math.min(state.peMax, state.pe + skill.energy);
        events.push(`${skill.name}: +${skill.energy} de energía`);
    });
}

function resolvePlayerChoice(state, action, useTechnique, useSpecial) {
    const special = useSpecial ? getAttackSpecial(state) : null;
    if (special) action = special.action;
    let technique = null;
    if (useTechnique && !special) {
        technique = getAvailableTechnique(state, action === "tiro" ? "tiro" : action);
        if (technique) state.pe -= technique.cost;
    }

    const attacker = state.activePlayer;
    const battle = getAttackBattle(state, action, technique, special);
    spendSkills(state, battle.skills.concat(battle.rivalSkills));
    if (special) spendSkills(state, [special]);
    if (battle.rivalSpecial) spendSkills(state, [battle.rivalSpecial]);
    state.flags.me = {};

    const result = resolveCommandBattle(battle.params);
    let outcome; // "advance" | "goal" | "turnover" | "miss"
    const events = [];

    if (action === "regate" || action === "pase") {
        if (result.won) {
            outcome = "advance";
            const direction = getAttackDirection(state.currentOwner); // "me" siempre aquí, pero se deja explícito
            // Con la jugada especial el balón avanza 2 zonas.
            const steps = special ? 2 : 1;
            if (action === "pase" && state.activePlayer) {
                // Pase exitoso: el balón pasa a otro jugador (siempre
                // hacia adelante o al mismo rango, ver
                // pickNextActivePlayer).
                state.activePlayer = pickNextActivePlayer(state.lineup, state.activePlayer.id, state.zone);
                if (state.activePlayer) state.flags.me.received = state.activePlayer.id;
            }
            state.zone = clampZone(state.zone + direction * steps);
        } else {
            outcome = "turnover";
        }
    } else if (result.won) {
        state.score.me += 1;
        if (attacker) state.scorers[`me:${attacker.id}`] = true;
        outcome = "goal";
    } else {
        outcome = "miss";
    }

    applyAfterSkills(state, attacker, result.won, outcome === "goal", events);

    const possessionEnded = outcome !== "advance";
    if (possessionEnded) {
        advanceMatchMinute(state);
        state.currentOwner = "rival";
        state.flags.rival = { recovered: outcome !== "goal" };
        // Al perder la posesión (turnover/miss) el balón se queda en la
        // misma zona — el rival ataca en dirección contraria desde ahí.
        // Tras un gol, kickoff: el balón vuelve al centro.
        if (outcome === "goal") state.zone = FIELD_ZONE_START;
        // Nueva posesión (la del rival) -> nuevo jugador activo al azar,
        // ver pickPressingPlayer. Se queda fijo durante TODA esa posesión
        // rival (a diferencia de mi lado, el rival no "pasa" el balón
        // entre jugadores concretos dentro de una misma posesión — su
        // ataque siempre es la cifra agregada de equipo, ver
        // resolveDefenseChoice), solo cambia al empezar la siguiente.
        state.activePlayer = pickPressingPlayer(state.lineup);
        state.rivalActivePlayer = pickPressingPlayer(state.rivalLineup);
    }

    return { action, technique, outcome, result, possessionEnded, battle, events };
}

// defenseChoice: "entrada" | "interceptacion" | "bloqueo", elegido SIN
// conocer la acción real del rival (se decide aquí mismo, al resolver).
// Acertar el emparejamiento (ver DEFENSE_MATCH) da +15% a mi resultado
// defensivo; fallarlo da -15%. Reutiliza resolveCommandBattle poniendo
// mi lado defensivo en "myStat" (así "won" ya significa "defendí
// bien") y el bonus/penalización de predicción como penaltyMultiplier.
// useTechnique: true para gastar PE en la Técnica Básica defensiva
// ("Bloqueo" o "Parada", según el puesto que le toque a esta zona) del
// jugador de ese puesto, si tiene una y me llega el PE — mismo +25% que
// ya daba usar una Técnica al atacar (antes esto nunca pasaba: defender
// siempre iba sin bonus de Técnica, aunque el personaje tuviera una).
// El reloj NO avanza mientras el rival encadena Regate/Pase exitosos
// dentro de la misma posesión — solo salta (ver advanceMatchMinute)
// cuando esta termina (gol rival, interceptado o bloqueado), justo
// antes de que empiece mi posesión.
// Los datos de un duelo defensivo, sin la predicción: quién defiende de
// mi equipo y con qué valores. El rival solo tira desde la zona 1, así
// que se sabe de antemano si es un tiro a puerta.
// options: { choice, rivalAction, special } — sin ellas es la vista
// previa (todavía no se sabe qué hará el rival).
function getDefenseBattle(state, technique, options = {}) {
    const facingShot = state.zone === FIELD_ZONE_MINE_GOAL;
    const defendingPosition = facingShot ? "POR" : getDefendingPositionForZone(state.zone, "me");
    const defenseStatKey = facingShot ? "parada" : "defensa";
    const statKey = facingShot ? "tiro" : "tecnica";

    // Bonus individuales del rival, vistos desde su jugador activo, con su
    // marcador y su nivel de Pasiva Única fijo.
    const individual = (state.rivalIndividualBonus && state.rivalActivePlayer && state.rivalIndividualBonus[state.rivalActivePlayer.id]) || {};
    const comeback = state.getRivalUniqueLevel
        ? getComebackBonus(state.rivalActivePlayer, state.score.rival, state.score.me, state.getRivalUniqueLevel)
        : {};

    const special = options.special || null;
    const defender = getMyDefender(state);
    const correct = !!options.rivalAction && DEFENSE_MATCH[options.choice] === options.rivalAction;
    const skills = getActiveSkills(state, "me", defender, "defense", { choice: options.choice, correct, shot: facingShot });
    const link = getConnectionFor(state, "me", defender);
    const myBoost = sumBonus(skills) + (link ? CONNECTION_MATCH_BONUS : 0) + (special ? special.bonus : 0);

    const attacker = state.rivalActivePlayer;
    const rivalAction = facingShot ? "tiro" : options.rivalAction;
    const rivalSkills = getActiveSkills(state, "rival", attacker, "attack", { action: rivalAction });
    const rivalLink = getConnectionFor(state, "rival", attacker);
    let rivalSpecial = null;
    // Los rivales de 3★ guardan su tiro especial para cuando disparan.
    if (facingShot && attacker && attacker.rarity >= 3) {
        const move = getSpecialMove(state, "rival", attacker);
        if (move && move.action === "tiro") rivalSpecial = move;
    }
    const rivalBoost = sumBonus(rivalSkills) + (rivalLink ? CONNECTION_MATCH_BONUS : 0) + (rivalSpecial ? rivalSpecial.bonus : 0);

    return {
        facingShot,
        defendingPosition,
        statKey,
        defenseStatKey,
        skills,
        rivalSkills,
        special,
        rivalSpecial,
        link,
        params: {
            myStat: getPositionalDefenseStat(state.lineup, defendingPosition, defenseStatKey, getCharacterStatsAtLevel, state.myStats, state.myPassiveBonus, state.individualBonus) * (1 + myBoost),
            rivalStat: (state.rivalStats[statKey] + (individual[statKey] || 0) + (comeback[statKey] || 0)) * (1 + rivalBoost),
            myElement: state.activePlayer ? state.activePlayer.element : null,
            rivalElement: state.character.element,
            techniqueBonus: technique ? TECHNIQUE_BONUS_PERCENT : 0,
        },
    };
}

function getDefenseTechnique(state) {
    const facingShot = state.zone === FIELD_ZONE_MINE_GOAL;
    const position = facingShot ? "POR" : getDefendingPositionForZone(state.zone, "me");
    return getPositionalDefenseTechnique(state.lineup, position, facingShot ? "parada" : "bloqueo", state.pe);
}

function resolveDefenseChoice(state, defenseChoice, useTechnique, useSpecial) {
    const rivalAction = decideRivalAction(state);
    const predictionCorrect = DEFENSE_MATCH[defenseChoice] === rivalAction;

    let technique = null;
    if (useTechnique) {
        technique = getDefenseTechnique(state);
        if (technique) state.pe -= technique.cost;
    }

    const special = useSpecial ? getDefenseSpecial(state) : null;
    const defender = getMyDefender(state);
    const attacker = state.rivalActivePlayer;
    const battle = getDefenseBattle(state, technique, { choice: defenseChoice, rivalAction, special });
    spendSkills(state, battle.skills.concat(battle.rivalSkills));
    if (special) spendSkills(state, [special]);
    if (battle.rivalSpecial) spendSkills(state, [battle.rivalSpecial]);
    state.flags.rival = {};

    const result = resolveCommandBattle({
        ...battle.params,
        penaltyMultiplier: predictionCorrect ? 1 + DEFENSE_BONUS_PERCENT : 1 - DEFENSE_BONUS_PERCENT,
    });

    const defended = result.won;
    let outcome; // "intercepted" | "rivalAdvance" | "blocked" | "rivalGoal"
    const events = [];

    if (rivalAction === "tiro") {
        if (defended) {
            outcome = "blocked";
        } else {
            state.score.rival += 1;
            if (attacker) state.scorers[`rival:${attacker.id}`] = true;
            outcome = "rivalGoal";
        }
    } else {
        if (defended) {
            outcome = "intercepted";
        } else {
            // El rival no tiene jugadores individuales rastreados (su
            // lado es agregado), así que su avance —por Regate o por
            // Pase— siempre mueve 1 zona hacia mi portería; no hay
            // forma de aplicar la regla de "más/menos ofensivo" del
            // Pase sin un jugador rival concreto al que comparar.
            state.zone = clampZone(state.zone + getAttackDirection("rival"));
            outcome = "rivalAdvance";
        }
    }

    // Robar o parar con la jugada especial recupera energía.
    if (special && defended) {
        state.pe = Math.min(state.peMax, state.pe + 20);
        events.push(`${special.name}: +20 de energía`);
    }
    applyAfterSkills(state, defender, defended, false, events);

    const possessionEnded = outcome !== "rivalAdvance";
    if (possessionEnded) {
        advanceMatchMinute(state);
        state.currentOwner = "me";
        state.flags.me = { recovered: outcome !== "rivalGoal" };
        if (outcome === "rivalGoal") state.zone = FIELD_ZONE_START;
        // En bloqueo/interceptado, el balón se queda en la misma zona
        // — ahora ataco yo en dirección contraria desde ahí.
        // Nueva posesión (la mía) -> nuevo jugador activo al azar, ver
        // pickPressingPlayer.
        state.activePlayer = pickPressingPlayer(state.lineup);
    }

    return { defenseChoice, rivalAction, predictionCorrect, technique, outcome, result, possessionEnded, battle, events };
}

// --- Modo AUTO: decide por el jugador con la misma lógica de zonas
// que ya usa la UI manual (recomendar Tiro solo con el balón en la
// zona de tiro), sin ninguna ventaja de información extra.

// Regate/Pase mientras el balón no está en zona de tiro, Tiro en
// cuanto llega a la zona 5. Ya no es un simple 50/50: si el jugador
// activo no es el más adecuado para la fase actual del ataque y hay
// alguien mejor en el equipo, se prioriza el Pase para que el balón le
// llegue (ver pickNextActivePlayer, que es quien decide A QUIÉN) —
// medio campista en construcción (más Técnica), delantero al acercarse
// a portería rival. Si el jugador activo YA es el adecuado (o no hay
// nadie mejor en la alineación), Regate normal. Solo cuando ninguno de
// los dos casos aplica se cae al azar de antes.
function decideAutoAttackAction(state) {
    if (state.zone === FIELD_ZONE_RIVAL_GOAL) return "tiro";

    const activePlayer = state.activePlayer;
    if (activePlayer) {
        const nearGoal = state.zone >= FIELD_ZONE_RIVAL_GOAL - 1;
        if (nearGoal && activePlayer.position !== "DEL" && state.lineup.some((c) => c.position === "DEL")) {
            return "pase";
        }
        if (!nearGoal && activePlayer.position !== "MED" && state.lineup.some((c) => c.position === "MED")) {
            return "pase";
        }
    }

    return Math.random() < 0.5 ? "regate" : "pase";
}

// Si mi lado gana el duelo "sobre el papel" sin gastar nada — no es una
// trampa porque no mira el azar, solo las cifras que se ven en pantalla.
function wouldWinWithoutTechnique(state, action) {
    return getExpectedMargin(getAttackBattle(state, action, null).params) >= 1;
}

// La jugada especial: al rematar en el área, o cuando el regate o el
// pase normal se quedarían cortos.
function decideAutoAttackSpecial(state) {
    const special = getAttackSpecial(state);
    if (!special) return false;
    if (special.action === "tiro") return state.zone === FIELD_ZONE_RIVAL_GOAL;
    return state.zone < FIELD_ZONE_RIVAL_GOAL && getExpectedMargin(getAttackBattle(state, special.action, null).params) < 1.05;
}

// Solo gasta PE en técnica si sin ella se perdería el duelo (y hay
// técnica disponible con PE suficiente — getAvailableTechnique ya lo
// comprueba).
function decideAutoUseTechnique(state, action) {
    if (wouldWinWithoutTechnique(state, action)) return false;
    return !!getAvailableTechnique(state, action);
}

// Predicción defensiva a ciegas: al azar entre las 3 opciones, sin
// conocer la acción real del rival (decideRivalAction se decide más
// tarde, dentro de resolveDefenseChoice, exactamente igual que en el
// modo manual).
function decideAutoDefenseChoice() {
    const options = ["entrada", "interceptacion", "bloqueo"];
    return options[Math.floor(Math.random() * options.length)];
}

// Igual que wouldWinWithoutTechnique pero para mi lado defensivo.
function wouldDefendWithoutTechnique(state) {
    return getExpectedMargin(getDefenseBattle(state, null).params) >= 1;
}

function decideAutoDefenseSpecial(state) {
    return !!getDefenseSpecial(state) && !wouldDefendWithoutTechnique(state);
}

// Solo gasta PE en Técnica defensiva si sin ella se perdería el duelo
// (mismo criterio que decideAutoUseTechnique para atacar).
function decideAutoUseDefenseTechnique(state) {
    if (wouldDefendWithoutTechnique(state)) return false;
    const facingShot = state.zone === FIELD_ZONE_MINE_GOAL;
    const myDefendingPosition = facingShot ? "POR" : getDefendingPositionForZone(state.zone, "me");
    return !!getPositionalDefenseTechnique(state.lineup, myDefendingPosition, facingShot ? "parada" : "bloqueo", state.pe);
}

function isMatchOver(state) {
    return state.currentMinute >= state.matchMinuteLimit;
}

// Empate incluido a propósito: si el marcador queda igualado al
// terminar las posesiones, se acepta como resultado final, sin
// desempate.
function getWinner(state) {
    if (state.score.me > state.score.rival) return "me";
    if (state.score.rival > state.score.me) return "rival";
    return "draw";
}
