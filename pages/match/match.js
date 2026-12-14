const params = new URLSearchParams(window.location.search);
const CHARACTER_ID = params.get("characterId");
const CHALLENGE_MAP = params.get("challengeMap");
const STORY_CHAPTER = params.get("storyChapter");
const MATCH_NUMBER = parseInt(params.get("matchNumber"), 10) || 1;

let state = null;
// Mi alineación de cara al partido, para el lado "Tu equipo" del visor
// — el mismo cálculo de poder que ya usan F5/F11 (suma de
// getCharacterPower de cada titular con su nivel/Equipamiento
// reales).
function getMyPrematchPower(lineup) {
    return lineup.reduce((sum, character) => sum + getCharacterPower(character), 0);
}

// ids (con huecos null) -> personajes reales, descartando huecos vacíos
// y cualquier id que ya no exista en el roster.
function resolveLineupFromIds(ids) {
    return getLineupMembers(ids);
}

// Mis ids (con huecos) para el modo de este partido: el Quinteto
// Principal en 5v5, el Once Principal en 11v11 — misma fuente que ya
// usa getMyLineupCharacters() en match-engine.js, pero sin filtrar los
// huecos vacíos (los necesitamos para poder editarlos aquí mismo).
function getMyLineupIds(mode) {
    return mode === "5v5" ? getQuinteto() : getOnce();
}

// Visor de alineaciones: en vez de mostrar las dos plantillas apiladas
// a la vez, se ve una sola cada vez (más grande, sprites legibles) con
// su poder total arriba y flechas a los lados para alternar entre "Tu
// equipo" y "Rival". Solo "Tu equipo" es editable (editConfig presente
// en sus options) — el rival nunca se puede tocar.
let prematchTeams = [];
let prematchTeamIndex = 0;

function setPrematchTeams(myIds, rivalLineup, rivalPower, rivalOptions, editConfig) {
    const myLineup = resolveLineupFromIds(myIds);
    prematchTeams = [
        { label: "Tu equipo", lineup: myLineup, power: getMyPrematchPower(myLineup), options: { editConfig } },
        { label: "Rival", lineup: rivalLineup, power: rivalPower, options: rivalOptions || {} },
    ];
    prematchTeamIndex = 0;
    renderPrematchSquadViewer();
}

function renderPrematchSquadViewer() {
    const team = prematchTeams[prematchTeamIndex];
    if (!team) return;

    const editConfig = team.options.editConfig;
    // "Tu equipo" se recalcula siempre al vuelo desde el editConfig (en
    // vez de usar team.lineup/team.power, que quedarían desfasados en
    // cuanto se cambia algún puesto desde este mismo visor).
    const ids = editConfig ? editConfig.getIds() : null;
    const lineup = editConfig ? resolveLineupFromIds(ids) : team.lineup;
    const power = editConfig ? getMyPrematchPower(lineup) : team.power;

    document.getElementById("prematch-squad-viewer-label").textContent = team.label;
    document.getElementById("prematch-squad-viewer-power").textContent = Math.round(power).toLocaleString("es-ES");
    updatePrematchFormationRow(editConfig);
    renderPrematchPitch(lineup, ids, team.options);
    fitPrematchPitchCardSize();
    updatePrematchStartAvailability();
}

// Selector de formación — se muestra viendo "Tu equipo" en cualquier
// flujo con formación propia (Fichajes/Historia en 5v5 y 11v11 usan
// las mismas de F5/F11; Desafíos tiene la suya propia por mapa). Las
// opciones se reconstruyen en cada render porque la tabla de
// formaciones puede cambiar entre 5v5 y 11v11 según el modo del
// partido (editConfig.formationsTable).
function updatePrematchFormationRow(editConfig) {
    const row = document.getElementById("prematch-formation-row");
    const select = document.getElementById("prematch-formation-select");
    if (!row || !select) return;

    if (!editConfig || !editConfig.getFormation) {
        row.hidden = true;
        return;
    }

    const formationsTable = editConfig.formationsTable;
    select.innerHTML = "";
    Object.keys(formationsTable).forEach((key) => {
        const option = document.createElement("option");
        option.value = key;
        option.textContent = formationsTable[key].label;
        select.appendChild(option);
    });
    select.value = editConfig.getFormation();
    select.onchange = () => {
        editConfig.setFormation(select.value);
        renderPrematchSquadViewer();
    };
    row.hidden = false;
}

// "Comenzar partido" se deshabilita si el flujo actual exige un mínimo
// de titulares (editConfig.minSize — solo Desafíos, CHALLENGE_LINEUP_SIZE)
// y "Tu equipo" todavía no lo alcanza, con un aviso de cuántos faltan.
// Fichajes/Historia no tienen mínimo: se puede jugar con la alineación
// incompleta, igual que siempre.
function updatePrematchStartAvailability() {
    const myTeam = prematchTeams[0];
    const btn = document.getElementById("prematch-start-btn");
    const warningEl = document.getElementById("prematch-lineup-warning");
    if (!btn) return;

    const editConfig = myTeam && myTeam.options.editConfig;
    // Sin mínimo propio (Fichajes/Historia) basta con un entrenado.
    const minSize = (editConfig && editConfig.minSize) || 0;
    const filled = editConfig ? getLineupMembers(editConfig.getIds()).length : 0;
    if (!minSize) {
        const empty = !!editConfig && filled === 0;
        btn.disabled = empty;
        if (warningEl) {
            warningEl.hidden = !empty;
            warningEl.textContent = "Pon al menos un jugador entrenado en tu alineación para poder jugar.";
        }
        return;
    }

    const complete = filled >= minSize;
    btn.disabled = !complete;
    if (warningEl) {
        warningEl.hidden = complete;
        warningEl.textContent = `Completa tu alineación de ${minSize} para poder jugar (llevas ${filled} / ${minSize}).`;
    }
}

function initPrematchSquadViewer() {
    document.getElementById("prematch-squad-prev").addEventListener("click", () => {
        prematchTeamIndex = (prematchTeamIndex - 1 + prematchTeams.length) % prematchTeams.length;
        renderPrematchSquadViewer();
    });
    document.getElementById("prematch-squad-next").addEventListener("click", () => {
        prematchTeamIndex = (prematchTeamIndex + 1) % prematchTeams.length;
        renderPrematchSquadViewer();
    });
    window.addEventListener("resize", schedulePrematchFit);
}

// Calcula el mayor ancho de carta que cabe en el campo SIN que la
// pantalla tenga que deslizarse, midiendo el espacio real disponible
// (el mismo enfoque que ya usa fitPitchCardSize() en formation.js/
// formation11.js para F5/F11). Las 4 filas (DEL/MED/DEF/POR) siempre
// cuentan para el cálculo de alto, esté cada una ocupada o no —así
// nunca se pasa del alto disponible aunque a un equipo le falte gente
// en algún puesto—; el ancho se calcula por la fila con más jugadores.
function fitPrematchPitchCardSize() {
    const field = document.querySelector(".prematch-pitch-field");
    if (!field) return;
    const allRows = Array.from(document.querySelectorAll(".prematch-pitch-row"));
    const nonEmptyRows = allRows.filter((row) => row.children.length > 0);
    if (!nonEmptyRows.length) return;

    const sampleCard = field.querySelector(".player-card");
    const maxCardsInRow = Math.max(...nonEmptyRows.map((row) => row.children.length));

    // Espacio lateral entre cartas de la misma fila: esta pantalla
    // sirve tanto al modo 5v5 (como mucho 2 por fila, igual que F5) como
    // al 11v11 (hasta 5, igual que F11) según el partido — así que en
    // vez de un gap fijo, se calcula con el mismo criterio de densidad
    // que ya usan esas dos pantallas (mucho más aire cuantas menos
    // cartas comparten fila) en vez de dejar siempre el mismo hueco
    // ajustado pensado para el caso más apretado (11v11).
    const columnGap = maxCardsInRow <= 2 ? 30 : maxCardsInRow === 3 ? 18 : maxCardsInRow === 4 ? 12 : 8;
    document.documentElement.style.setProperty("--prematch-column-gap", columnGap + "px");

    const fieldStyle = getComputedStyle(field);
    const fieldRect = field.getBoundingClientRect();
    const paddingTop = parseFloat(fieldStyle.paddingTop) || 0;
    const paddingBottom = parseFloat(fieldStyle.paddingBottom) || 0;
    const paddingLeft = parseFloat(fieldStyle.paddingLeft) || 0;
    const paddingRight = parseFloat(fieldStyle.paddingRight) || 0;
    const rowGap = parseFloat(fieldStyle.rowGap || fieldStyle.gap) || 10;

    // "Chroma" de texto de la carta: alto real menos el ancho actual
    // (el retrato es 1:1, así que el resto del alto es texto/badges).
    let chrome = 41;
    if (sampleCard) {
        const cardRect = sampleCard.getBoundingClientRect();
        if (cardRect.width > 0) chrome = cardRect.height - cardRect.width;
    }

    const availableHeight = fieldRect.height - paddingTop - paddingBottom - (allRows.length - 1) * rowGap;
    const maxWidthByHeight = availableHeight / allRows.length - chrome;

    const availableWidth = fieldRect.width - paddingLeft - paddingRight;
    const maxWidthByWidth = (availableWidth - (maxCardsInRow - 1) * columnGap) / maxCardsInRow;

    const cardWidth = Math.max(48, Math.floor(Math.min(maxWidthByHeight, maxWidthByWidth)));
    document.documentElement.style.setProperty("--prematch-card-width", cardWidth + "px");
}

let prematchFitResizeTimer = null;
function schedulePrematchFit() {
    clearTimeout(prematchFitResizeTimer);
    prematchFitResizeTimer = setTimeout(fitPrematchPitchCardSize, 100);
}

// Pantalla previa (Mapa de Fichajes): muestra la alineación rival REAL
// de ese nodo/modo (el objetivo del nodo + compañeros de su mismo
// equipoOriginal) y el poder total de esa alineación (suma de todos,
// mismo nivel fijo del nodo), junto a MI propia alineación
// para ese modo, antes de arrancar el partido de verdad.
// Editar "Tu equipo" desde aquí modifica DIRECTAMENTE el Quinteto/Once
// Principal (los mismos bl_quinteto/bl_once_principal que F5/F11) —
// sin restricción de personaje, igual que esas pantallas. La formación
// (y su selector) también es la MISMA que se ve en F5/F11: cambiarla
// aquí cambia lo que se ve allí, y viceversa.
function buildMyLineupEditConfig(mode) {
    const is5v5 = mode === "5v5";
    return {
        getIds: () => getMyLineupIds(mode),
        setSlot: (slotIndex, characterId) => {
            if (is5v5) setQuintetoSlot(slotIndex, characterId);
            else setOnceSlot(slotIndex, characterId);
        },
        getEligible: () => getAllTrainedMembers(),
        getFormation: () => is5v5 ? getFormation5v5Key() : getFormation11v11Key(),
        setFormation: (formationKey) => {
            if (is5v5) setFormation5v5Key(formationKey);
            else setFormation11v11Key(formationKey);
        },
        formationsTable: is5v5 ? FORMATIONS_5V5 : FORMATIONS_11V11,
        formationDefault: is5v5 ? FORMATION_5V5_DEFAULT : FORMATION_11V11_DEFAULT,
    };
}

function renderTransferPreMatch(character) {
    const mode = getTransferMatchMode(MATCH_NUMBER);
    const lineup = getTransferRivalLineup(character, mode);
    const rivalPower = getTransferRivalTeamPower(character, MATCH_NUMBER, mode);
    const rivalLevel = getTransferRivalLevel(character.id, MATCH_NUMBER);

    document.getElementById("prematch-matchup").textContent = `${getPlayerName()} vs ${character.name}`;
    document.getElementById("prematch-mode").textContent = `Modo: ${mode}`;

    const rivalCopies = getTransferRivalCopies(character.id);
    setPrematchTeams(getMyLineupIds(mode), lineup, rivalPower, { captainId: character.id, fixedLevel: rivalLevel, fixedCopies: rivalCopies }, buildMyLineupEditConfig(mode));
}

// "Equipo Z vs Equipo V" en mapas de equipo; "Desafío ★1 vs Rival
// genérico" en mapas de rareza (rivalTeam viene null — no hay equipo
// rival identificable, ver getChallengeRivalStatsForMatch).
function getChallengeMatchupLabel(mapKey, rivalTeam) {
    const config = getChallengeMapConfig(mapKey);
    const myLabel = config ? config.label : mapKey;
    const rivalLabel = rivalTeam ? `Equipo ${rivalTeam}` : "Rival genérico";
    return `${myLabel} vs ${rivalLabel}`;
}

// Pantalla previa (Desafíos): muestra la alineación rival de ESE
// partido concreto (equipo completo del rival de ese bloque, al
// nivel que le toca) y su "Poder del rival" como SUMA de
// todo el equipo (rival.teamPower) — igual que el Mapa de Fichajes.
// "Tu equipo" aquí es la alineación restringida de ese mapa
// (getChallengeLineup), no el Quinteto/Once normal.
function renderChallengePreMatch(mapKey) {
    const rival = getChallengeRivalStatsForMatch(mapKey, MATCH_NUMBER);

    document.getElementById("prematch-matchup").textContent = getChallengeMatchupLabel(mapKey, rival.rivalTeam);
    document.getElementById("prematch-mode").textContent = `Partido ${MATCH_NUMBER} / ${CHALLENGE_MATCHES_PER_MAP} — Nivel rival ${rival.level}`;

    // Editar "Tu equipo" aquí modifica la alineación restringida de ESE
    // mapa (bl_challenge_lineup) — solo personajes desbloqueados que
    // cumplan la restricción del mapa (equipo o rareza). Único flujo
    // con formación propia (mismas 3 que F5, una por mapa) y con un
    // mínimo obligatorio de titulares para poder jugar — la edición ya
    // no se hace en pages/challenges/map.html, esta es la única
    // pantalla para tocar la alineación.
    const editConfig = {
        getIds: () => getChallengeLineup(mapKey),
        setSlot: (slotIndex, characterId) => setChallengeLineupSlot(mapKey, slotIndex, characterId),
        getEligible: () => getChallengeEligibleCharacters(mapKey),
        getFormation: () => getChallengeFormationKey(mapKey),
        setFormation: (formationKey) => setChallengeFormationKey(mapKey, formationKey),
        formationsTable: FORMATIONS_5V5,
        formationDefault: FORMATION_5V5_DEFAULT,
        minSize: CHALLENGE_LINEUP_SIZE,
    };

    setPrematchTeams(getChallengeLineup(mapKey), rival.lineup, rival.teamPower, { fixedLevel: rival.level, fixedCopies: rival.copies }, editConfig);
}

// Pantalla previa (Historia): rival genérico escalable de ese
// capítulo/partido (sin equipo identificable), más el breve texto
// narrativo de ese partido concreto. "Tu equipo" aquí es el
// Quinteto/Once normal (sin restricción), igual que en Fichajes.
function renderStoryPreMatch(chapterKey) {
    const config = getStoryChapterConfig(chapterKey);
    const rival = getStoryRivalStatsForMatch(chapterKey, MATCH_NUMBER);

    document.getElementById("prematch-matchup").textContent = `${getPlayerName()} vs Rival genérico`;
    document.getElementById("prematch-mode").textContent = `${config.title} — Partido ${MATCH_NUMBER} / ${config.totalMatches} — Modo: ${rival.mode} — Nivel rival ${rival.level}`;

    const narrativeEl = document.getElementById("prematch-narrative");
    narrativeEl.textContent = getStoryMatchNarrative(chapterKey, MATCH_NUMBER);
    narrativeEl.hidden = false;

    setPrematchTeams(getMyLineupIds(rival.mode), rival.lineup, rival.teamPower, { fixedLevel: rival.level, fixedCopies: rival.copies }, buildMyLineupEditConfig(rival.mode));
}

// Tarjeta de personaje compartida con Jugadores/F5/F11 (foto grande,
// badge de puesto, estrellas de rareza, nombre, nivel). fixedLevel se
// usa para las alineaciones rivales (todo el equipo comparte el mismo
// nivel de ese partido); sin ella se muestra el nivel real
// del personaje (mi propia alineación). slotPosition sobreescribe el
// badge cuando la tarjeta ocupa un puesto de formación que no coincide
// con la posición real del personaje (ver renderPrematchPitchWithFormation
// más abajo) — sin ella se muestra siempre la posición real, que es lo
// correcto en cualquier otro contexto (rival, selector de sustitución).
// fixedCopies: las copias fijas del rival de ESE partido concreto
// (viene de options.fixedCopies — TRANSFER_RIVAL_DATA/challenge/
// story, ver renderPrematchPitchReadOnly) — nunca el que el jugador
// tenga guardado para ese personaje si también lo tiene en su propio
// roster. Sin ella (undefined, "Tu equipo") se usan las copias reales.
function buildPrematchCardMarkup(character, fixedLevel, fixedCopies, slotPosition) {
    const subtitle = fixedLevel !== undefined ? `Nv. ${fixedLevel}` : getMemberSubtitle(character);
    const hasRealSprite = !!character.sprite;
    const spritePath = hasRealSprite ? getCharacterThumbSprite(character) : PLAYER_DETAIL_PLACEHOLDER;
    const position = slotPosition || character.position;
    return `
        <span class="player-card-thumb">
            <img src="${resolveAssetPath(spritePath)}" alt="${character.name}" data-real-sprite="${hasRealSprite}" draggable="false">
            ${buildCopyBadgeMarkup(character.id, fixedCopies)}
            <span class="player-card-position" data-position="${position}">${position}</span>
        </span>
        <span class="player-card-stars">${"★".repeat(character.rarity)}</span>
        <span class="player-card-name">${character.name}</span>
        <span class="player-card-level">${subtitle}</span>
    `;
}

// Orden visual de filas (de arriba a abajo), igual que el campo de
// F5/F11: delanteros, mediocentros, defensas, portero.
const PREMATCH_POSITION_ORDER = ["DEL", "MED", "DEF", "POR"];

// slotPosition es el puesto de LA FILA donde se coloca la tarjeta —
// normalmente coincide con la posición real del personaje, salvo en el
// modo con formación (Desafíos) cuando un puesto se rellena de
// respaldo con alguien de otra posición: ahí slotPosition también fija
// el filtro con el que se abre el selector de sustitución (tiene más
// sentido buscar directamente por el puesto que falta cubrir) y el
// badge que se muestra (el del puesto, no el del personaje — ver
// buildPrematchCardMarkup).
function buildEditablePlayerCard(character, slotIndex, slotPosition, editConfig) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "player-card is-editable";
    card.innerHTML = buildPrematchCardMarkup(character, undefined, undefined, slotPosition) + '<span class="edit-pencil">✎</span>';
    attachLongPressPreview(card, character);
    card.addEventListener("click", () => openPrematchSlotPicker(slotIndex, slotPosition, editConfig));
    return card;
}

function buildEditableEmptySlot(slotIndex, defaultPosition, editConfig) {
    const empty = document.createElement("button");
    empty.type = "button";
    empty.className = "prematch-pitch-empty";
    empty.innerHTML = `<span class="prematch-pitch-empty-label">+</span>`;
    empty.addEventListener("click", () => openPrematchSlotPicker(slotIndex, defaultPosition, editConfig));
    return empty;
}

// Rival: siempre de solo lectura, sin huecos "+" ni conteos fijos por
// formación — cada fila muestra a quien de verdad ocupe ese puesto en
// su equipo.
function renderPrematchPitchReadOnly(lineup, options) {
    PREMATCH_POSITION_ORDER.forEach((position) => {
        const row = document.getElementById(`prematch-row-${position}`);
        lineup.filter((member) => member.position === position).forEach((member) => {
            const isCaptain = options.captainId && member.id === options.captainId;
            const card = document.createElement("div");
            card.className = "player-card" + (isCaptain ? " is-captain" : "");
            card.innerHTML = buildPrematchCardMarkup(member, options.fixedLevel, options.fixedCopies);
            row.appendChild(card);
        });
    });
}

// Qué índice del array de ids ocupa cada puesto visual de cada fila,
// una vez calculado (buildPrematchFormationLayout) — se reutiliza en
// cada renderPrematchPitchWithFormation() mientras la formación
// elegida no cambie, igual que en F5/F11 (ver formationLayout en
// formation.js/formation11.js): así tocar/vaciar un puesto concreto
// solo afecta a ESE puesto y no desplaza a nadie más de su fila. Solo
// se recalcula cuando cambia la formación (updatePrematchFormationRow),
// que es cuando SÍ queremos redistribuir. Alternar entre "Tu equipo" y
// "Rival" no toca la formación, así que no invalida esta caché.
let prematchFormationLayout = null;
let prematchFormationLayoutKey = null;

function buildPrematchFormationLayout(ids, formation) {
    const consumed = new Array(ids.length).fill(false);

    const findMatchingIndex = (position) => {
        for (let i = 0; i < ids.length; i++) {
            if (consumed[i] || !ids[i]) continue;
            const character = getTrainedMember(ids[i]);
            if (character && character.position === position) return i;
        }
        return -1;
    };
    const findFallbackIndex = () => {
        for (let i = 0; i < ids.length; i++) {
            if (!consumed[i] && !ids[i]) return i;
        }
        for (let i = 0; i < ids.length; i++) {
            if (!consumed[i]) return i;
        }
        return -1;
    };

    const layout = {};
    PREMATCH_POSITION_ORDER.forEach((position) => {
        const count = position === "POR" ? 1 : formation[position];
        const indexes = [];
        for (let i = 0; i < count; i++) {
            let index = findMatchingIndex(position);
            if (index === -1) index = findFallbackIndex();
            if (index === -1) continue;
            consumed[index] = true;
            indexes.push(index);
        }
        layout[position] = indexes;
    });
    return layout;
}

// "Tu equipo" editable — mismo algoritmo que F5/F11: cada fila tiene un
// número FIJO de huecos según la formación elegida (editConfig.
// formationsTable/formationDefault — F5/F11 o Desafíos, según el
// flujo). El cálculo de qué índice va en cada puesto
// (buildPrematchFormationLayout) se hace una sola vez por formación y
// se reutiliza (ver prematchFormationLayout arriba); aquí solo se
// recorre ese resultado y se pinta.
function renderPrematchPitchWithFormation(ids, editConfig) {
    const formationsTable = editConfig.formationsTable;
    const formationKey = editConfig.getFormation();
    const formation = formationsTable[formationKey] || formationsTable[editConfig.formationDefault];

    if (!prematchFormationLayout || prematchFormationLayoutKey !== formationKey) {
        prematchFormationLayout = buildPrematchFormationLayout(ids, formation);
        prematchFormationLayoutKey = formationKey;
    }

    PREMATCH_POSITION_ORDER.forEach((position) => {
        const row = document.getElementById(`prematch-row-${position}`);
        prematchFormationLayout[position].forEach((index) => {
            const characterId = ids[index];
            const character = getTrainedMember(characterId);
            row.appendChild(character
                ? buildEditablePlayerCard(character, index, position, editConfig)
                : buildEditableEmptySlot(index, position, editConfig));
        });
    });
}

// Coloca la alineación que se esté viendo sobre el campo, una fila por
// puesto — de solo lectura para el Rival, con formación propia editable
// para "Tu equipo" (ver arriba).
function renderPrematchPitch(lineup, ids, options = {}) {
    const editConfig = options.editConfig;

    PREMATCH_POSITION_ORDER.forEach((position) => {
        document.getElementById(`prematch-row-${position}`).innerHTML = "";
    });

    if (editConfig && ids) {
        renderPrematchPitchWithFormation(ids, editConfig);
    } else {
        renderPrematchPitchReadOnly(lineup, options);
    }

}

// Selector de sustitución de "Tu equipo" — mismo patrón (paginado de 6
// en 6, filtro por posición, opción "Vacío") que ya usan F5/F11, con el
// editConfig del flujo actual (Fichajes/Historia editan el Quinteto/
// Once compartido; Desafíos edita la alineación restringida de ese
// mapa) decidiendo de dónde salen los candidatos y qué se guarda.
const PREMATCH_SLOT_PICKER_PER_PAGE = 8;
let prematchSlotPickerActiveIndex = null;
let prematchSlotPickerEditConfig = null;
let prematchSlotPickerPage = 0;

function openPrematchSlotPicker(slotIndex, defaultPosition, editConfig) {
    const overlay = document.getElementById("slot-picker-overlay");
    const filterSelect = document.getElementById("slot-picker-position-filter");
    if (!overlay || !filterSelect) return;

    prematchSlotPickerActiveIndex = slotIndex;
    prematchSlotPickerEditConfig = editConfig;
    prematchSlotPickerPage = 0;
    filterSelect.value = defaultPosition;
    filterSelect.onchange = () => {
        prematchSlotPickerPage = 0;
        renderPrematchSlotPickerList();
    };

    renderPrematchSlotPickerList();
    overlay.hidden = false;
}

function renderPrematchSlotPickerList() {
    const listContainer = document.getElementById("slot-picker-list");
    const filterSelect = document.getElementById("slot-picker-position-filter");
    const overlay = document.getElementById("slot-picker-overlay");
    const prevBtn = document.getElementById("slot-picker-page-prev");
    const nextBtn = document.getElementById("slot-picker-page-next");
    const indicator = document.getElementById("slot-picker-page-indicator");
    if (!listContainer) return;

    const editConfig = prematchSlotPickerEditConfig;
    const slotIndex = prematchSlotPickerActiveIndex;
    const ids = editConfig.getIds();
    // Solo un entrenado de cada personaje por alineación.
    const takenElsewhere = getLineupMembers(ids.filter((id, i) => i !== slotIndex)).map((c) => c.id);
    const positionFilter = filterSelect.value;

    const options = editConfig.getEligible()
        .filter((c) => !takenElsewhere.includes(c.id))
        .filter((c) => positionFilter === "all" || c.position === positionFilter);

    const totalPages = Math.max(1, Math.ceil(options.length / PREMATCH_SLOT_PICKER_PER_PAGE));
    prematchSlotPickerPage = Math.min(Math.max(0, prematchSlotPickerPage), totalPages - 1);
    const start = prematchSlotPickerPage * PREMATCH_SLOT_PICKER_PER_PAGE;
    const pageItems = options.slice(start, start + PREMATCH_SLOT_PICKER_PER_PAGE);

    listContainer.innerHTML = "";

    const emptyCard = document.createElement("button");
    emptyCard.type = "button";
    emptyCard.className = "picker-slot-empty";
    emptyCard.innerHTML = `<span class="picker-slot-empty-label">Vacío (sin jugador)</span>`;
    emptyCard.addEventListener("click", () => {
        editConfig.setSlot(slotIndex, null);
        overlay.hidden = true;
        renderPrematchSquadViewer();
    });
    listContainer.appendChild(emptyCard);

    if (!options.length) {
        const empty = document.createElement("p");
        empty.className = "picker-empty-message";
        empty.textContent = "No tienes jugadores entrenados que coincidan. Entrena uno en la Sala de Entrenamiento (💪).";
        listContainer.appendChild(empty);
    }

    pageItems.forEach((character) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "player-card";
        card.innerHTML = buildPrematchCardMarkup(character);
        attachLongPressPreview(card, character);
        card.addEventListener("click", () => {
            editConfig.setSlot(slotIndex, character.trained.uid);
            overlay.hidden = true;
            renderPrematchSquadViewer();
        });
        listContainer.appendChild(card);
    });

    if (indicator) indicator.textContent = `Página ${prematchSlotPickerPage + 1} de ${totalPages}`;
    if (prevBtn) prevBtn.disabled = prematchSlotPickerPage <= 0;
    if (nextBtn) nextBtn.disabled = prematchSlotPickerPage >= totalPages - 1;
}

function initPrematchSlotPicker() {
    const overlay = document.getElementById("slot-picker-overlay");
    const cancelBtn = document.getElementById("slot-picker-cancel");
    const prevBtn = document.getElementById("slot-picker-page-prev");
    const nextBtn = document.getElementById("slot-picker-page-next");
    if (!overlay || !cancelBtn) return;
    cancelBtn.addEventListener("click", () => {
        overlay.hidden = true;
    });
    if (prevBtn) prevBtn.addEventListener("click", () => {
        prematchSlotPickerPage--;
        renderPrematchSlotPickerList();
    });
    if (nextBtn) nextBtn.addEventListener("click", () => {
        prematchSlotPickerPage++;
        renderPrematchSlotPickerList();
    });
}

document.addEventListener("DOMContentLoaded", () => {
    initPrematchSquadViewer();
    initPrematchSlotPicker();

    if (CHALLENGE_MAP) {
        if (!getChallengeMapConfig(CHALLENGE_MAP)) {
            window.location.href = resolveAssetPath("pages/challenges/index.html");
            return;
        }
        document.getElementById("prematch-back").href = resolveAssetPath(`pages/challenges/map.html?map=${encodeURIComponent(CHALLENGE_MAP)}`);
        renderChallengePreMatch(CHALLENGE_MAP);
        document.getElementById("prematch-start-btn").addEventListener("click", () => startChallengeMatch(CHALLENGE_MAP));
        return;
    }

    if (STORY_CHAPTER) {
        const config = getStoryChapterConfig(STORY_CHAPTER);
        if (!config || config.kind !== "matches" || !isStoryMatchUnlocked(STORY_CHAPTER, MATCH_NUMBER)) {
            window.location.href = resolveAssetPath("pages/story/index.html");
            return;
        }
        document.getElementById("prematch-back").href = resolveAssetPath(`pages/story/chapter.html?chapter=${encodeURIComponent(STORY_CHAPTER)}`);
        renderStoryPreMatch(STORY_CHAPTER);
        document.getElementById("prematch-start-btn").addEventListener("click", () => startStoryMatch(STORY_CHAPTER));
        return;
    }

    const character = CHARACTERS_DATA.find((c) => c.id === CHARACTER_ID);
    if (!character) {
        window.location.href = resolveAssetPath("pages/transfers/index.html");
        return;
    }

    renderTransferPreMatch(character);
    document.getElementById("prematch-start-btn").addEventListener("click", () => startTransferMatch(character));
});
