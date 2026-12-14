// Bloqueo de orientación: manifest.json ya pide "orientation":"portrait",
// pero iOS Safari (incluida la app instalada en pantalla de inicio) NUNCA
// ha implementado ese bloqueo del manifest -- a diferencia de Android,
// girar el móvil giraba también toda la interfaz. Como no hay forma real
// de IMPEDIR la rotación en iOS, se tapa la pantalla entera con un aviso
// en cuanto el viewport queda en horizontal y se pide volver a vertical
// -- así el usuario nunca ve el layout normal deformado en horizontal.
// max-height:550px es lo que distingue un móvil de verdad tumbado (alto
// corto, ~375-430px en la mayoría) de una ventana de escritorio normal
// (también "landscape" según el navegador, pero bastante más alta).
function ensureOrientationLockOverlay() {
    if (document.getElementById("orientation-lock-overlay")) return;

    const style = document.createElement("style");
    style.textContent = `
        #orientation-lock-overlay{
            display:none;
            position:fixed;
            inset:0;
            z-index:999999;
            background:#070b14;
            color:#fff;
            flex-direction:column;
            align-items:center;
            justify-content:center;
            gap:16px;
            text-align:center;
            padding:24px;
            font-family:sans-serif;
        }
        #orientation-lock-overlay .orientation-lock-icon{
            font-size:48px;
        }
        #orientation-lock-overlay p{
            font-size:15px;
            color:#c3cbe0;
            max-width:280px;
            margin:0;
        }
        @media (orientation:landscape) and (max-height:550px){
            #orientation-lock-overlay{ display:flex; }
        }
    `;
    document.head.appendChild(style);

    const overlay = document.createElement("div");
    overlay.id = "orientation-lock-overlay";
    overlay.innerHTML = `
        <span class="orientation-lock-icon">📱</span>
        <p>Gira el móvil para volver a la posición vertical — Blue Lock Coach solo funciona así.</p>
    `;
    document.body.appendChild(overlay);
}
ensureOrientationLockOverlay();

const PLAYER_NAME_KEY = "bl_player_name";
const PLAYER_NAME_DEFAULT = "Entrenador";
const PLAYER_NAME_MAX_LENGTH = 8;

function getPlayerName() {
    const stored = localStorage.getItem(PLAYER_NAME_KEY);
    return stored && stored.trim() ? stored : PLAYER_NAME_DEFAULT;
}

function setPlayerName(rawName) {
    const clean = rawName.trim().slice(0, PLAYER_NAME_MAX_LENGTH);
    const finalName = clean || PLAYER_NAME_DEFAULT;
    localStorage.setItem(PLAYER_NAME_KEY, finalName);
    return finalName;
}

const HOME_CHARACTER_KEY = "bl_home_character";
const HOME_CHARACTER_DEFAULT = "isagi";

// Encuadre por defecto del sprite grande de la Home (object-position):
// prioriza la cabeza/parte superior del personaje, recortando el resto
// según haga falta. Cada entrada de CHARACTER_ROSTER puede sobrescribirlo
// con su propio "homeImagePosition" si un sprite concreto queda mal así.
const HOME_IMAGE_POSITION_DEFAULT = "top center";

// Escalado sutil del sprite grande de la Home según la altura real del
// personaje (alturaCm, characters-data.js): 180cm es la referencia
// "neutra" (escala 1x), y el resultado se limita a [0.9x, 1.1x] para
// que la diferencia se note sin desproporcionar el layout ni desbordar
// el marco fijo del sprite.
const HOME_SPRITE_HEIGHT_REFERENCE_CM = 180;
const HOME_SPRITE_HEIGHT_SCALE_MIN = 0.9;
const HOME_SPRITE_HEIGHT_SCALE_MAX = 1.1;
const HOME_SPRITE_HEIGHT_DEFAULT_CM = 175;

// Roster único de personajes desbloqueados. Se usa tanto para elegir el
// protagonista de la Home (Menú > Personaje de la Home) como para la
// pantalla de Equipo (Jugadores/Colección). Solo incluye personajes con
// arte real ya generado — se añaden más entradas aquí a medida que haya
// arte nuevo, no huecos "bloqueados" de relleno.
const CHARACTER_ROSTER = [
    {
        id: "isagi",
        name: "Isagi Yoichi",
        sprite: "assets/characters/sprites/Z/isagi-accion.webp",
        // Hacia la izquierda para que no se le corte la bota.
        homeShift: "-7%",
        position: "DEL",
        rarity: 5,
    },
    {
        id: "bachira",
        name: "Bachira Meguru",
        sprite: "assets/characters/sprites/Z/bachira-accion.webp",
        position: "DEL",
        rarity: 5,
    },
    {
        id: "kuon",
        name: "Wataru Kuon",
        sprite: "assets/characters/sprites/Z/kuon-accion.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "imamura",
        name: "Yudai Imamura",
        sprite: "assets/characters/sprites/Z/imamura-accion.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "kunigami",
        name: "Kunigami Rensuke",
        sprite: "assets/characters/sprites/Z/kunigami-accion.webp",
        position: "DEL",
        rarity: 3,
    },
    {
        id: "iemon",
        name: "Iemon Naoyuki",
        sprite: "assets/characters/sprites/Z/iemon-accion.webp",
        position: "POR",
        rarity: 2,
    },
    {
        id: "naruhaya",
        name: "Asahi Naruhaya",
        sprite: "assets/characters/sprites/Z/naruhaya-accion.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "raichi",
        name: "Jingo Raichi",
        sprite: "assets/characters/sprites/Z/raichi-accion.webp",
        position: "DEF",
        rarity: 2,
    },
    {
        id: "igaguri",
        name: "Gurimu Igarashi",
        sprite: "assets/characters/sprites/Z/igaguri-accion.webp",
        position: "DEF",
        rarity: 2,
    },
    {
        id: "hijikata",
        name: "Kisaburo Hijikata",
        sprite: "assets/characters/sprites/V/hijikata-sprite.webp",
        position: "POR",
        rarity: 1,
    },
    {
        id: "shishiya",
        name: "Kei Shishiya",
        sprite: "assets/characters/sprites/W/shisiya-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "eiyu",
        name: "Tsukoteru Eiyu",
        sprite: "assets/characters/sprites/X/eiyu-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "atatame",
        name: "Masumi Atatame",
        sprite: "assets/characters/sprites/V/atatame-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "amazora",
        name: "Yusei Amazora",
        sprite: "assets/characters/sprites/W/amazora-sprite.webp",
        position: "DEL",
        rarity: 1,
    },
    {
        id: "barou",
        name: "Shoei Barou",
        sprite: "assets/characters/sprites/X/barou-accion.webp",
        position: "DEL",
        rarity: 3,
    },
    {
        id: "tokimitsu",
        name: "Aoshi Tokimitsu",
        sprite: "assets/characters/sprites/sin-equipo/tokimitsu-accion.webp",
        position: "MED",
        rarity: 3,
    },
    {
        id: "sanga",
        name: "Rian Sanga",
        sprite: "assets/characters/sprites/X/sanga-sprite.webp",
        position: "DEL",
        rarity: 1,
    },
    {
        id: "meiji",
        name: "Haato Meiji",
        sprite: "assets/characters/sprites/X/meji-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "nerima",
        name: "Retsu Nerima",
        sprite: "assets/characters/sprites/V/nerima-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "kira",
        name: "Kira Ryosuke",
        sprite: "assets/characters/sprites/sin-equipo/kira-accion.webp",
        position: "DEL",
        rarity: 2,
    },
    {
        id: "okawa",
        name: "Hibiki Ookawa",
        sprite: "assets/characters/sprites/Y/okawa-accion.webp",
        position: "DEL",
        rarity: 2,
    },
    {
        id: "reo",
        name: "Reo Mikage",
        sprite: "assets/characters/sprites/V/reo-accion.webp",
        position: "MED",
        rarity: 3,
    },
    {
        id: "rin",
        name: "Rin Itoshi",
        sprite: "assets/characters/sprites/sin-equipo/rin-accion.webp",
        position: "DEL",
        rarity: 3,
    },
    {
        id: "zantetsu",
        name: "Zantetsu Tsurugi",
        sprite: "assets/characters/sprites/V/zantetsu-accion.webp",
        position: "DEF",
        rarity: 3,
    },
    {
        id: "niko",
        name: "Ikki Niko",
        sprite: "assets/characters/sprites/Y/niko-accion.webp",
        position: "MED",
        rarity: 3,
    },
    {
        id: "keisuke",
        name: "Keisuke Wanima",
        sprite: "assets/characters/sprites/W/keisuke-accion.webp",
        position: "DEL",
        rarity: 2,
    },
    {
        id: "junichi",
        name: "Junichi Wanima",
        sprite: "assets/characters/sprites/W/junichi-accion.webp",
        position: "DEL",
        rarity: 2,
    },
    {
        id: "chigiri",
        name: "Chigiri Hyoma",
        sprite: "assets/characters/sprites/Z/chigiri-accion.webp",
        position: "DEF",
        rarity: 3,
    },
    {
        id: "nagi",
        name: "Nagi Seishiro",
        sprite: "assets/characters/sprites/V/nagi-accion.webp",
        // El balón queda pegado al borde izquierdo del dibujo.
        homeShift: "11%",
        position: "DEL",
        rarity: 3,
    },
    {
        id: "aryu",
        name: "Aryu Jyubei",
        sprite: "assets/characters/sprites/sin-equipo/aryu-accion.webp",
        position: "DEF",
        rarity: 3,
    },
    {
        id: "ebina",
        name: "Shuhei Ebina",
        sprite: "assets/characters/sprites/V/ebina-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "nemoto",
        name: "Sota Nemoto",
        sprite: "assets/characters/sprites/V/nemoto-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "daido",
        name: "Burai Daido",
        sprite: "assets/characters/sprites/X/daido-sprite.webp",
        position: "DEL",
        rarity: 1,
    },
    {
        id: "gagamaru",
        name: "Gagamaru Gin",
        sprite: "assets/characters/sprites/Z/gagamaru-accion.webp",
        position: "DEL",
        rarity: 2,
    },
    {
        id: "midorikawa",
        name: "Hirakazu Midorikawa",
        sprite: "assets/characters/sprites/V/Midorikawa-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "torikai",
        name: "Kanji Torikai",
        sprite: "assets/characters/sprites/V/torikai-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "hohai",
        name: "Rikiya Hohai",
        sprite: "assets/characters/sprites/V/hohai-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "fuwa",
        name: "Raito Fuwa",
        sprite: "assets/characters/sprites/W/fuwa-sprite.webp",
        position: "POR",
        rarity: 1,
    },
    {
        id: "mera",
        name: "Koki Mera",
        sprite: "assets/characters/sprites/W/mera-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "tokita",
        name: "Kai Tokita",
        sprite: "assets/characters/sprites/W/tokita-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "koshinaka",
        name: "Yujin Koshinaka",
        sprite: "assets/characters/sprites/W/koshinaka-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "isezaki",
        name: "Takuma Isezaki",
        sprite: "assets/characters/sprites/W/isezaki-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "jigen",
        name: "Noboru Jigen",
        sprite: "assets/characters/sprites/W/jigen-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "munakata",
        name: "Hiromu Munakata",
        sprite: "assets/characters/sprites/W/munakata-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "dokomo",
        name: "Yuza Dokomo",
        sprite: "assets/characters/sprites/X/dokomo-sprite.webp",
        position: "POR",
        rarity: 1,
    },
    {
        id: "banku",
        name: "Yawara Banku",
        sprite: "assets/characters/sprites/X/banku-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "morinaga",
        name: "Daiya Morinaga",
        sprite: "assets/characters/sprites/X/morinaga-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "ezaki",
        name: "Chihiro Ezaki",
        sprite: "assets/characters/sprites/X/ezaki-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "otsuka",
        name: "Kosei Otsuka",
        sprite: "assets/characters/sprites/X/otsuka-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "kora",
        name: "Buruto Kora",
        sprite: "assets/characters/sprites/X/kora-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "ito",
        name: "Juraki Ito",
        sprite: "assets/characters/sprites/Y/ito-sprite.webp",
        position: "POR",
        rarity: 1,
    },
    {
        id: "suzuki",
        name: "Ashime Suzuki",
        sprite: "assets/characters/sprites/Y/zuzuki-sprite.webp",
        position: "DEL",
        rarity: 1,
    },
    {
        id: "madoka",
        name: "Tobio Madoka",
        sprite: "assets/characters/sprites/Y/madoka-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "konan",
        name: "Shinichi Konan",
        sprite: "assets/characters/sprites/Y/shinichi-sprite.webp",
        position: "DEF",
        rarity: 1,
    },
    {
        id: "sato",
        name: "Iori Sato",
        sprite: "assets/characters/sprites/Y/sato-sprite.webp",
        position: "POR",
        rarity: 1,
    },
    {
        id: "kagura",
        name: "Soshi Kagura",
        sprite: "assets/characters/sprites/Y/kagura-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "rokkaku",
        name: "Fuma Rokkaku",
        sprite: "assets/characters/sprites/Y/rokaku-sprite.webp",
        position: "MED",
        rarity: 1,
    },
    {
        id: "takeyama",
        name: "Mareto Takeyama",
        sprite: "assets/characters/sprites/Y/takeyama-sprite.webp",
        position: "DEL",
        rarity: 1,
    },
    {
        id: "koshiba",
        name: "Hyuga Koshiba",
        sprite: "assets/characters/sprites/Y/koshiba-sprite.webp",
        position: "DEL",
        rarity: 1,
    },
];

// Quinteto Principal: hasta 5 ids de personaje, guardados en orden fijo
// de slot (null = hueco vacío). Empieza vacío: nadie entra al Quinteto
// hasta que se elige explícitamente desde la Colección.
const QUINTETO_KEY = "bl_quinteto";
const QUINTETO_SIZE = 5;

function getQuinteto() {
    let stored;
    try {
        stored = JSON.parse(localStorage.getItem(QUINTETO_KEY));
    } catch (e) {
        stored = null;
    }
    if (!Array.isArray(stored)) {
        stored = [];
    }
    const normalized = stored
        .slice(0, QUINTETO_SIZE)
        .map((id) => (typeof id === "string" && id ? id : null));
    while (normalized.length < QUINTETO_SIZE) normalized.push(null);
    return normalized;
}

function setQuintetoSlot(slotIndex, characterId) {
    const quinteto = getQuinteto();
    quinteto[slotIndex] = characterId;
    localStorage.setItem(QUINTETO_KEY, JSON.stringify(quinteto));
}

// ¿Hay algún entrenado de este personaje en el Quinteto?
function isInQuinteto(characterId) {
    return getLineupMembers(getQuinteto()).some((c) => c.id === characterId);
}

// Cada jugador tiene su PROPIO nivel (como en Blue Lock PWC): sube con
// Monedas, hasta LEVEL_MAX, y lo conserva juegue o no.
const CHARACTER_LEVELS_KEY = "bl_character_levels";

function getCharacterLevels() {
    try {
        const parsed = JSON.parse(localStorage.getItem(CHARACTER_LEVELS_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getCharacterLevel(characterId) {
    return getCharacterLevels()[characterId] || 1;
}

function setCharacterLevel(characterId, level) {
    const levels = getCharacterLevels();
    const previousLevel = levels[characterId] || 1;
    levels[characterId] = level;
    localStorage.setItem(CHARACTER_LEVELS_KEY, JSON.stringify(levels));
    // Misión diaria "Sube de nivel a 1 jugador".
    if (level > previousLevel) {
        setMissionProgress("levelUp", 1);
    }
}

// -------------------------------------------------------------------
// Migraciones de partidas guardadas (cada una se hace una sola vez).
// v2: del nivel por PUESTO del Quinteto y las "Esencias" al nivel por
//     jugador y las "Piezas".
// v3: fuera Despertar, Piezas y Equipamiento; ahora cada copia repetida
//     sube el tope de nivel y el nivel máximo pasa de 200 a 100.
// -------------------------------------------------------------------
const QUINTETO_SLOT_LEVELS_KEY = "bl_quinteto_slot_levels";
const COLLECTION_V2_KEY = "bl_collection_v2";
const COLLECTION_V3_KEY = "bl_collection_v3";

function readStoredObject(key) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getQuintetoSlotLevels() {
    let stored;
    try {
        stored = JSON.parse(localStorage.getItem(QUINTETO_SLOT_LEVELS_KEY));
    } catch (e) {
        stored = null;
    }
    if (!Array.isArray(stored)) {
        stored = [];
    }
    const normalized = stored
        .slice(0, QUINTETO_SIZE)
        .map((v) => (typeof v === "number" && v > 0 ? v : 1));
    while (normalized.length < QUINTETO_SIZE) normalized.push(1);
    return normalized;
}

function migrateToCharacterLevels() {
    if (localStorage.getItem(COLLECTION_V2_KEY)) return;

    const quinteto = getQuinteto();
    const slotLevels = getQuintetoSlotLevels();
    const baseLevel = Math.min(...slotLevels);
    const levels = getCharacterLevels();
    CHARACTERS_DATA.forEach((character) => {
        if (!isCharacterUnlocked(character)) return;
        const slot = quinteto.indexOf(character.id);
        const level = slot !== -1 ? slotLevels[slot] : baseLevel;
        if (level > 1) levels[character.id] = level;
    });
    localStorage.setItem(CHARACTER_LEVELS_KEY, JSON.stringify(levels));

    const oldTotal = { 1: 66, 2: 58, 3: 12 };
    const newTotal = { 1: 94, 2: 184, 3: 300 };
    const pieces = readStoredObject("bl_essences");
    Object.keys(pieces).forEach((id) => {
        const character = CHARACTERS_DATA.find((c) => c.id === id);
        if (!character) return;
        pieces[id] = Math.ceil((pieces[id] * newTotal[character.rarity]) / oldTotal[character.rarity]);
    });
    localStorage.setItem("bl_essences", JSON.stringify(pieces));
    const wildcards = getWildcards();
    if (wildcards) localStorage.setItem(WILDCARDS_KEY, String(wildcards * 3));

    localStorage.setItem(COLLECTION_V2_KEY, "1");
}

// Cada Despertar hecho cuenta como una copia, y las piezas sin gastar
// también (★3 25 = una copia, ★2 2, ★1 1). Lo que pase de 4 copias se
// convierte en comodines, y los niveles por encima de 100 se devuelven
// en Monedas.
function migrateToCopies() {
    if (localStorage.getItem(COLLECTION_V3_KEY)) return;

    const awakenings = readStoredObject("bl_character_awakening");
    const pieces = readStoredObject("bl_essences");
    const copies = getAllCharacterCopies();
    const levels = getCharacterLevels();
    let wildcards = 0;
    let refund = 0;

    CHARACTERS_DATA.forEach((character) => {
        const id = character.id;
        const value = WILDCARD_VALUE_BY_RARITY[character.rarity];
        const awakening = awakenings[id] || 0;
        let total;
        if (TRANSFER_NODES.includes(id)) {
            // Los fichajes del mapa dan sus copias según las victorias.
            const wins = getTransferProgress(id);
            total = Math.max(Math.min(COPIES_MAX, awakening), TRANSFER_COPY_WINS.filter((w) => wins >= w).length);
        } else {
            const left = pieces[id] || 0;
            total = awakening + Math.floor(left / value);
            wildcards += left % value;
        }
        if (total > COPIES_MAX) wildcards += (total - COPIES_MAX) * value;
        if (total > 0) copies[id] = Math.min(COPIES_MAX, total);

        for (let level = LEVEL_MAX; level < (levels[id] || 1); level++) refund += getLevelUpCost(level);
        if (levels[id] > LEVEL_MAX) levels[id] = LEVEL_MAX;
    });

    localStorage.setItem(CHARACTER_COPIES_KEY, JSON.stringify(copies));
    localStorage.setItem(CHARACTER_LEVELS_KEY, JSON.stringify(levels));
    if (wildcards) addWildcards(wildcards);
    if (refund) setEgoFuel(getEgoFuel() + refund);

    localStorage.setItem(COLLECTION_V3_KEY, "1");
}

// ===================================================================
// JUGADORES ENTRENADOS
// Solo los entrenados juegan en F5 y F11. Cada entrenamiento crea uno
// NUEVO (foto fija con sus 6 estadísticas), así que puede haber varios
// del mismo personaje, pero solo uno de ellos en cada alineación. Las
// alineaciones guardan el "uid" del entrenado, no el id del personaje.
// ===================================================================
const TRAINED_KEY = "bl_trained";
const TRAINED_MIGRATION_KEY = "bl_trained_v1";

const TRAINED_STATS = [
    { key: "resistencia", label: "Resistencia" },
    { key: "velocidad", label: "Velocidad" },
    { key: "fisico", label: "Físico" },
    { key: "tecnica", label: "Técnica" },
    { key: "inteligencia", label: "Inteligencia" },
    { key: "tiro", label: "Tiro" },
];

const TRAINED_RANKS = [["G", 0], ["F", 200], ["E", 350], ["D", 500], ["C", 650], ["B", 800], ["A", 1000], ["S", 1200], ["SS", 1500]];

function getTrainedRank(value) {
    let letter = TRAINED_RANKS[0][0];
    TRAINED_RANKS.forEach(([l, min]) => {
        if (value >= min) letter = l;
    });
    return letter;
}

function getTrainedAverage(six) {
    return Math.round(TRAINED_STATS.reduce((sum, s) => sum + (six[s.key] || 0), 0) / TRAINED_STATS.length);
}

// Estadística principal y secundaria de cada personaje (la principal es
// la del "escudo"): sale de su punto más fuerte y de su puesto, salvo en
// los conocidos, que la tienen puesta a mano.
const TRAINING_PROFILE_OVERRIDES = {
    "chigiri-hyoma": ["velocidad", "tecnica"],
    "nagi-seishiro": ["tecnica", "tiro"],
    "isagi-yoichi": ["inteligencia", "tiro"],
    "shoei-barou": ["tiro", "fisico"],
    "kunigami-rensuke": ["fisico", "tiro"],
    "bachira-meguru": ["tecnica", "velocidad"],
};
function getTrainingProfile(character) {
    const source = { tiro: "tiro", tecnica: "tecnica", defensa: "fisico", parada: "inteligencia" };
    const top = Object.keys(character.statsLevel100).sort((a, b) => character.statsLevel100[b] - character.statsLevel100[a])[0];
    const override = TRAINING_PROFILE_OVERRIDES[character.id];
    const main = override ? override[0] : source[top];
    const byPosition = { DEL: "velocidad", MED: "inteligencia", DEF: "resistencia", POR: "fisico" };
    let second = byPosition[character.position] || "tecnica";
    if (second === main) second = "tecnica";
    if (override) second = override[1];
    const weights = {};
    TRAINED_STATS.forEach((s) => {
        weights[s.key] = s.key === main ? 1.25 : s.key === second ? 1.12 : 0.92;
    });
    return { main, second, weights };
}

// Los partidos siguen usando 4 estadísticas: cada una sale sobre todo de
// estas de las 6 (y en parte de la media, para que ninguna sea inútil),
// repartida según cómo es el personaje.
const MATCH_STAT_SOURCES = {
    tiro: { tiro: 0.7, fisico: 0.3 },
    tecnica: { tecnica: 0.6, inteligencia: 0.25, velocidad: 0.15 },
    defensa: { fisico: 0.35, resistencia: 0.35, velocidad: 0.3 },
    parada: { inteligencia: 0.4, fisico: 0.3, velocidad: 0.3 },
};
const MATCH_POWER_EXPONENT = 1.75;
const MATCH_AVERAGE_WEIGHT = 0.3;
// Una media de 450 en las 6 equivale a unos 450 de poder en partido (y
// una de 1.400, a unos 3.300).
const MATCH_POWER_FACTOR = 450 / Math.pow(450, MATCH_POWER_EXPONENT);

function computeMatchStats(character, six) {
    const total = Object.values(character.statsLevel100).reduce((sum, v) => sum + v, 0);
    const stats = {};
    Object.keys(MATCH_STAT_SOURCES).forEach((key) => {
        const sources = MATCH_STAT_SOURCES[key];
        const own = Object.keys(sources).reduce((sum, k) => sum + (six[k] || 0) * sources[k], 0);
        const value = own * (1 - MATCH_AVERAGE_WEIGHT) + getTrainedAverage(six) * MATCH_AVERAGE_WEIGHT;
        const share = character.statsLevel100[key] / total;
        stats[key] = Math.round(share * MATCH_POWER_FACTOR * Math.pow(value, MATCH_POWER_EXPONENT));
    });
    return stats;
}

// Las 6 estadísticas que corresponden a un jugador que ya tenía fuerza
// en partido (solo para convertir el equipo que había antes).
function estimateSixStats(character, match) {
    const power = Object.values(match).reduce((sum, v) => sum + v, 0);
    const average = Math.pow(power / MATCH_POWER_FACTOR, 1 / MATCH_POWER_EXPONENT);
    const profile = getTrainingProfile(character);
    const six = {};
    TRAINED_STATS.forEach((s) => {
        six[s.key] = Math.round(average * profile.weights[s.key]);
    });
    return six;
}

function getTrainedPlayers() {
    try {
        const parsed = JSON.parse(localStorage.getItem(TRAINED_KEY));
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function saveTrainedPlayers(list) {
    localStorage.setItem(TRAINED_KEY, JSON.stringify(list));
}

function createTrainedEntry(character, six, match, skills) {
    return {
        uid: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        characterId: character.id,
        six,
        match: match || computeMatchStats(character, six),
        skills,
        date: Date.now(),
    };
}

function addTrainedPlayer(character, six, skills) {
    const list = getTrainedPlayers();
    const entry = createTrainedEntry(character, six, null, skills);
    list.push(entry);
    saveTrainedPlayers(list);
    return entry;
}

// Un entrenado "listo para jugar": el personaje de siempre más su foto
// en .trained, que getCharacterStatsAtLevel usa en lugar del nivel.
function toTrainedMember(entry) {
    const character = CHARACTERS_DATA.find((c) => c.id === entry.characterId);
    return character ? Object.assign({}, character, { trained: entry }) : null;
}

function getTrainedMember(uid) {
    if (!uid) return null;
    const entry = getTrainedPlayers().find((e) => e.uid === uid);
    return entry ? toTrainedMember(entry) : null;
}

// Todos los entrenados, del más fuerte al más flojo.
function getAllTrainedMembers() {
    return getTrainedPlayers()
        .map(toTrainedMember)
        .filter(Boolean)
        .sort((a, b) => getCharacterPower(b) - getCharacterPower(a));
}

function getLineupMembers(ids) {
    return ids.map(getTrainedMember).filter(Boolean);
}

// Línea bajo el nombre en las cartas: rango y poder si es un entrenado,
// nivel si no.
function getMemberSubtitle(character) {
    if (!character.trained) return `Nv. ${getCharacterLevel(character.id)}`;
    return `${getTrainedRank(getTrainedAverage(character.trained.six))} · ${getCharacterPower(character)}`;
}

function deleteTrainedPlayer(uid) {
    getQuinteto().forEach((id, i) => {
        if (id === uid) setQuintetoSlot(i, null);
    });
    getOnce().forEach((id, i) => {
        if (id === uid) setOnceSlot(i, null);
    });
    const challenges = getAllChallengeLineups();
    Object.keys(challenges).forEach((mapKey) => {
        getChallengeLineup(mapKey).forEach((id, i) => {
            if (id === uid) setChallengeLineupSlot(mapKey, i, null);
        });
    });
    saveTrainedPlayers(getTrainedPlayers().filter((e) => e.uid !== uid));
}

// Los jugadores que ya estaban en F5 y F11 pasan a ser entrenados con
// la fuerza que tenían, para no perder el equipo (una sola vez).
function migrateToTrained() {
    if (localStorage.getItem(TRAINED_MIGRATION_KEY)) return;

    const list = getTrainedPlayers();
    const uidByCharacter = {};
    const convert = (characterId) => {
        const character = CHARACTERS_DATA.find((c) => c.id === characterId);
        if (!character) return null;
        if (!uidByCharacter[characterId]) {
            const match = getStatsAtRivalLevel(character, getCharacterLevel(characterId));
            const entry = createTrainedEntry(character, estimateSixStats(character, match), match);
            list.push(entry);
            uidByCharacter[characterId] = entry.uid;
        }
        return uidByCharacter[characterId];
    };

    const quinteto = getQuinteto().map(convert);
    const once = getOnce().map(convert);
    saveTrainedPlayers(list);
    quinteto.forEach((uid, i) => setQuintetoSlot(i, uid));
    once.forEach((uid, i) => setOnceSlot(i, uid));

    Object.keys(getAllChallengeLineups()).forEach((mapKey) => {
        getChallengeLineup(mapKey).forEach((id, i) => {
            setChallengeLineupSlot(mapKey, i, uidByCharacter[id] || null);
        });
    });

    localStorage.setItem(TRAINED_MIGRATION_KEY, "1");
}

// Ficha emergente de un entrenado (tocar en Entrenados, o mantener
// pulsada su carta en una alineación). Lleva su propio CSS para no
// repetirlo en cada página.
function openTrainedPreview(uid, options = {}) {
    const member = getTrainedMember(uid);
    if (!member) return;

    if (!document.getElementById("tp-styles")) {
        const style = document.createElement("style");
        style.id = "tp-styles";
        style.textContent = `
            .tp-overlay{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,5,12,0.82);}
            .tp-box{width:100%;max-width:340px;max-height:92vh;overflow-y:auto;background:linear-gradient(180deg,#0f1b36,#080f20);border:1px solid #2f8bff;border-radius:16px;padding:14px;color:#fff;font-family:"Segoe UI",system-ui,sans-serif;text-align:center;}
            .tp-head{display:flex;align-items:center;gap:12px;text-align:left;}
            .tp-head img{width:72px;height:72px;object-fit:cover;border-radius:12px;background:#050b18;}
            .tp-name{font-size:17px;font-weight:800;}
            .tp-sub{font-size:12px;color:#9fb4d9;margin-top:2px;}
            .tp-rank{margin-left:auto;font-size:30px;font-weight:900;color:#ffd66b;}
            .tp-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:12px;}
            .tp-stat{display:flex;justify-content:space-between;align-items:center;gap:6px;background:#050b18;border:1px solid #1d3763;border-radius:9px;padding:6px 8px;font-size:12px;}
            .tp-stat b{margin-left:auto;font-size:14px;}
            .tp-stat i{font-style:normal;font-weight:900;color:#ffd66b;min-width:18px;text-align:right;}
            .tp-skills{margin-top:10px;}
            .tp-match{margin-top:10px;font-size:11.5px;color:#9fb4d9;line-height:1.6;}
            .tp-btn{display:block;width:100%;margin-top:10px;padding:11px;border-radius:11px;border:1px solid #2f8bff;background:#12294d;color:#fff;font-weight:800;font-size:14px;cursor:pointer;}
            .tp-btn.is-danger{border-color:#a14455;background:#3a1b24;color:#ffc2cc;}
        `;
        document.head.appendChild(style);
    }

    const { six, match, date } = member.trained;
    const sprite = member.sprite ? getCharacterThumbSprite(member) : PLAYER_DETAIL_PLACEHOLDER;
    const overlay = document.createElement("div");
    overlay.className = "tp-overlay";
    overlay.innerHTML = `
        <div class="tp-box">
            <div class="tp-head">
                <img src="${resolveAssetPath(sprite)}" alt="">
                <div>
                    <div class="tp-name">${member.name}</div>
                    <div class="tp-sub">${member.position} · ${"★".repeat(member.rarity)} · ${new Date(date).toLocaleDateString("es-ES")}</div>
                    <div class="tp-sub">Poder <b>${getCharacterPower(member)}</b></div>
                </div>
                <span class="tp-rank">${getTrainedRank(getTrainedAverage(six))}</span>
            </div>
            <div class="tp-grid">
                ${TRAINED_STATS.map((s) => `<div class="tp-stat"><span>${s.label}</span><b>${six[s.key]}</b><i>${getTrainedRank(six[s.key])}</i></div>`).join("")}
            </div>
            <div class="tp-match">En partido: ${Object.keys(PLAYER_DETAIL_STAT_LABELS).map((k) => `${PLAYER_DETAIL_STAT_LABELS[k]} ${match[k]}`).join(" · ")}</div>
            <div class="tp-skills">${buildSkillListMarkup(member, member.trained.skills || { unique: 1, list: [] })}</div>
            ${options.onDelete ? '<button type="button" class="tp-btn is-danger" data-tp="delete">Eliminar</button>' : ""}
            <button type="button" class="tp-btn" data-tp="close">Cerrar</button>
        </div>
    `;

    // El toque que abre la ficha (pulsación larga) no debe accionar nada
    // de lo que aparece debajo del dedo.
    const openedAt = Date.now();
    let confirmingDelete = false;
    overlay.addEventListener("click", (event) => {
        if (Date.now() - openedAt < 400) return;
        const action = event.target.dataset.tp;
        if (action === "delete") {
            if (!confirmingDelete) {
                confirmingDelete = true;
                event.target.textContent = "Toca otra vez para eliminarlo";
                return;
            }
            deleteTrainedPlayer(uid);
            overlay.remove();
            options.onDelete();
            return;
        }
        if (action === "close" || event.target === overlay) overlay.remove();
    });
    document.body.appendChild(overlay);
}

// ===================================================================
// HABILIDADES Y CARTAS
// Multicolor: la Pasiva Única del personaje (no se puede aprender).
// Blanca: una de sus 2 pasivas normales. Dorada: la blanca al doble.
// Un entrenado las guarda fijas en trained.skills:
//   { unique: nivel 1-5, list: [{ id, gold, learned, mult }] }
// Las cartas actúan cuando el jugador va de APOYO en un entrenamiento.
// ===================================================================
const WHITE_SKILL_MULTIPLIER = 1.5;
const GOLD_SKILL_MULTIPLIER = 3;
const MAX_LEARNED_SKILLS = 3;
const SUPPORT_BONUS_BY_RARITY = { 1: 30, 2: 45, 3: 60 };
const SUPPORT_BONUS_PER_COPY = 10;

// El nombre guardado lleva la cantidad base ("Mejora de Tiro +100").
function getSkillName(passive) {
    return passive.name.replace(/\s*\+\d+$/, "");
}

function findPassiveById(passiveId) {
    for (const character of CHARACTERS_DATA) {
        const passive = (character.passives || []).find((p) => p.id === passiveId);
        if (passive) return passive;
    }
    return null;
}

function getSkillMultiplier(skill) {
    if (skill.gold) return GOLD_SKILL_MULTIPLIER;
    return skill.mult || WHITE_SKILL_MULTIPLIER;
}

// Con qué habilidades empieza un jugador a entrenar: sus 2 blancas (la
// multicolor va aparte).
function getStartingSkills(character) {
    const maxed = getCharacterLevel(character.id) >= LEVEL_MAX;
    return (character.passives || []).map((passive) => ({ id: passive.id, gold: maxed && !!passive.situational }));
}

function findSkillByName(list, name) {
    return list.find((skill) => {
        const passive = findPassiveById(skill.id);
        return passive && getSkillName(passive) === name;
    });
}

// Premios por nivel: en el 65 hay un hueco más para aprender y en el 100
// sus habilidades de jugada empiezan doradas (y la especial tiene un uso
// más, ver match-engine.js).
const LEVEL_REWARD_SLOT = 65;
function getMaxLearnedSkills(characterId) {
    return MAX_LEARNED_SKILLS + (getCharacterLevel(characterId) >= LEVEL_REWARD_SLOT ? 1 : 0);
}

// ¿Serviría de algo aprender esta pasiva? Repetir una la vuelve dorada;
// una nueva necesita hueco.
function canLearnSkill(list, passive, max = MAX_LEARNED_SKILLS) {
    const existing = findSkillByName(list, getSkillName(passive));
    if (existing) return !existing.gold;
    return list.filter((skill) => skill.learned).length < max;
}

// Aprende la pasiva en la lista (la modifica). Devuelve qué ha pasado,
// o null si no se podía.
function learnSkill(list, passive, gold, max = MAX_LEARNED_SKILLS) {
    if (!canLearnSkill(list, passive, max)) return null;
    const name = getSkillName(passive);
    const existing = findSkillByName(list, name);
    if (existing) {
        const current = findPassiveById(existing.id);
        const amount = (p) => (p.effects[0] ? p.effects[0].baseAmount : 0);
        if (amount(passive) > amount(current)) existing.id = passive.id;
        existing.gold = true;
        delete existing.mult;
        return { name, gold: true, upgraded: true };
    }
    list.push({ id: passive.id, gold, learned: true });
    return { name, gold, upgraded: false };
}

function getMemberUniqueLevel(character, fallback) {
    const skills = character.trained && character.trained.skills;
    return skills ? skills.unique : fallback(character);
}

// Las 3 cartas de un personaje cuando va de apoyo. La 3ª se consigue
// con la primera copia repetida.
function getSupportCards(character, copies) {
    const count = copies === undefined ? getCharacterCopies(character.id) : copies;
    const profile = getTrainingProfile(character);
    return [
        { stat: profile.main, gold: true, owned: true },
        { stat: profile.second, gold: false, owned: true },
        { stat: profile.second, gold: true, owned: count >= 1 },
    ];
}

// Qué carta usa un apoyo en la práctica de esa estadística.
function getSupportCardType(character, stat) {
    const cards = getSupportCards(character).filter((card) => card.owned && card.stat === stat);
    if (!cards.length) return null;
    return cards.some((card) => card.gold) ? "gold" : "blue";
}

// Lo que un apoyo suma al empezar, en su estadística principal.
function getSupportStartBonus(character) {
    const points = SUPPORT_BONUS_BY_RARITY[character.rarity] + SUPPORT_BONUS_PER_COPY * getCharacterCopies(character.id);
    return {
        stat: getTrainingProfile(character).main,
        points: Math.round(points * (character.talent === "salida" ? 1.5 : 1)),
    };
}

// Los entrenados anteriores a las habilidades las reciben con la fuerza
// que tenían sus pasivas en ese momento (como mínimo, en blanca).
function migrateTrainedSkills() {
    const list = getTrainedPlayers();
    let changed = false;
    list.forEach((entry) => {
        const character = CHARACTERS_DATA.find((c) => c.id === entry.characterId);
        if (!character || entry.skills) return;
        const level = getCharacterLevel(character.id);
        entry.skills = {
            unique: getUniquePassiveLevel(getCharacterCopies(character.id)),
            list: getStartingSkills(character).map((skill, index) => {
                const passiveLevel = getGenericAbilityLevel(level, index);
                const today = passiveLevel > 0 ? getOwnPassiveLevelMultiplier(passiveLevel) : 0;
                return today > WHITE_SKILL_MULTIPLIER ? Object.assign(skill, { mult: today }) : skill;
            }),
        };
        changed = true;
    });
    if (changed) saveTrainedPlayers(list);
}

// Los entrenados anteriores a las habilidades de jugada las reciben en
// blanca (una sola vez).
function migrateSituationalSkills() {
    const list = getTrainedPlayers();
    let changed = false;
    list.forEach((entry) => {
        const character = CHARACTERS_DATA.find((c) => c.id === entry.characterId);
        if (!character || !entry.skills || entry.skills.v === 2) return;
        (character.passives || []).forEach((passive) => {
            if (passive.situational && !findSkillByName(entry.skills.list, passive.name)) {
                entry.skills.list.push({ id: passive.id, gold: false });
            }
        });
        entry.skills.v = 2;
        changed = true;
    });
    if (changed) saveTrainedPlayers(list);
}

// Lista de habilidades (multicolor, doradas y blancas) para la ficha, la
// ficha de un entrenado y el entrenamiento. Lleva su propio CSS.
function buildSkillListMarkup(character, skills) {
    if (!document.getElementById("sk-styles")) {
        const style = document.createElement("style");
        style.id = "sk-styles";
        style.textContent = `
            .sk-list{display:flex;flex-direction:column;gap:6px;text-align:left;}
            .sk-row{border-radius:10px;border:1px solid #3b445c;background:#0b1328;padding:7px 10px;}
            .sk-row b{display:block;font-size:12px;color:#fff;}
            .sk-row span{display:block;font-size:10.5px;line-height:1.35;color:#b7c4de;}
            .sk-row.is-gold{border-color:#ffd66b;background:linear-gradient(180deg,#3d2c05,#1c1503);}
            .sk-row.is-gold b{color:#ffd66b;}
            .sk-row.is-multi{border:2px solid transparent;background:linear-gradient(#111a33,#111a33) padding-box,linear-gradient(90deg,#ff5d73,#ffd66b,#5fe0bf,#3f9bff,#b37bff) border-box;}
        `;
        document.head.appendChild(style);
    }

    const rows = [];
    const unique = character.uniquePassive;
    if (unique) {
        const description = unique.effects
            ? buildPassiveEffectDescription(unique.effects, getUniquePassiveMultiplier(skills.unique))
            : unique.description;
        const maxed = getCharacterLevel(character.id) >= LEVEL_MAX;
        rows.push(`<div class="sk-row is-multi"><b>🌈 ${character.special.name} · Nv. ${skills.unique}</b><span>${describeSpecial(character, skills.unique, maxed)}</span><span><i>${unique.name}</i> · ${description}</span></div>`);
    }
    const ordered = skills.list.slice().sort((a, b) => Number(b.gold) - Number(a.gold));
    ordered.forEach((skill) => {
        const passive = findPassiveById(skill.id);
        if (!passive) return;
        const text = passive.situational
            ? describeSituationalSkill(passive.situational, skill.gold)
            : buildPassiveEffectDescription(passive.effects, getSkillMultiplier(skill));
        rows.push(`<div class="sk-row${skill.gold ? " is-gold" : ""}"><b>${skill.gold ? "🟡" : "⚪"} ${passive.situational ? "⚡ " : ""}${getSkillName(passive)}${skill.learned ? " · aprendida" : ""}</b><span>${text}</span></div>`);
    });
    return `<div class="sk-list">${rows.join("")}</div>`;
}

function migrateSave() {
    // Sin los datos de personajes (p. ej. la Home) se deja para la
    // siguiente página que sí los tenga.
    if (typeof CHARACTERS_DATA === "undefined") return;
    migrateToCharacterLevels();
    migrateToCopies();
    migrateToTrained();
    migrateTrainedSkills();
    migrateSituationalSkills();
}

document.addEventListener("DOMContentLoaded", migrateSave);

// Poder de un personaje en su nivel actual: interpolación lineal entre
// la suma de sus 4 stats en nivel 1 (statsLevel1) y en nivel 100
// (statsLevel100), los únicos dos puntos que guarda characters-data.js.
function sumStats(stats) {
    return Object.values(stats).reduce((total, value) => total + value, 0);
}

// Copias repetidas: no influyen en el nivel. Suben su Pasiva Única y su
// ayuda como apoyo, y la primera le da su 3ª carta.
const COPIES_MAX = 4;
const CHARACTER_COPIES_KEY = "bl_character_copies";

// Las copias que sobran (a partir de la 5ª) se convierten en comodines,
// que se gastan en la Tienda de Intercambio (gacha.js) para dar una
// copia a cualquier otro jugador.
const WILDCARDS_KEY = "bl_exchange_essence";
const WILDCARD_VALUE_BY_RARITY = { 1: 1, 2: 2, 3: 25 };
const WILDCARD_COST_BY_RARITY = { 1: 5, 2: 10, 3: 50 };

function getAllCharacterCopies() {
    try {
        const parsed = JSON.parse(localStorage.getItem(CHARACTER_COPIES_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getCharacterCopies(characterId) {
    return getAllCharacterCopies()[characterId] || 0;
}

// Devuelve false si ya estaba al máximo.
function addCharacterCopy(characterId) {
    const all = getAllCharacterCopies();
    const current = all[characterId] || 0;
    if (current >= COPIES_MAX) return false;
    all[characterId] = current + 1;
    localStorage.setItem(CHARACTER_COPIES_KEY, JSON.stringify(all));
    return true;
}

function getWildcards() {
    return parseInt(localStorage.getItem(WILDCARDS_KEY), 10) || 0;
}

function addWildcards(amount) {
    localStorage.setItem(WILDCARDS_KEY, String(getWildcards() + amount));
}

function spendWildcards(amount) {
    const current = getWildcards();
    if (current < amount) return false;
    localStorage.setItem(WILDCARDS_KEY, String(current - amount));
    return true;
}

// Nivel de la Pasiva Única: 1 con el primer ejemplar y uno más por cada
// copia repetida (hasta 5). Cada nivel suma +22,5% de su bonus base.
function getUniquePassiveLevel(copies) {
    return 1 + Math.min(COPIES_MAX, copies);
}

function getUniquePassiveMultiplier(level) {
    return 1 + 0.225 * (level - 1);
}

// Mapa de Fichajes: 6 personajes exclusivos (gachaExcluded:true en
// characters-data.js — no salen ni en el gacha ni en la Tienda de
// Puntos), cada uno con su propio nodo de 11 partidos secuenciales.
// El progreso es solo "victorias acumuladas" por personaje — no hay
// derrotas que registrar todavía (el "partido" real aún no existe).
const TRANSFER_NODES = [
    "sota-nemoto",
    "soshi-kagura",
    "burai-daido",
    "raito-fuwa",
    "gurimu-igarashi",
    "iemon-naoyuki",
];
const TRANSFER_NODE_MATCHES = 11;
const TRANSFER_WIN_DIAMONDS = 50;
const TRANSFER_WIN_COINS = 1000;
// Victorias de cada nodo que dan una copia repetida del fichaje
// (completar el nodo lo deja con todas sus copias).
const TRANSFER_COPY_WINS = [3, 5, 8, 11];
const TRANSFER_PROGRESS_KEY = "bl_transfer_progress";

function getAllTransferProgress() {
    try {
        const parsed = JSON.parse(localStorage.getItem(TRANSFER_PROGRESS_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getTransferProgress(characterId) {
    return getAllTransferProgress()[characterId] || 0;
}

function setTransferProgress(characterId, wins) {
    const all = getAllTransferProgress();
    all[characterId] = wins;
    localStorage.setItem(TRANSFER_PROGRESS_KEY, JSON.stringify(all));
}

// El nodo 1 (índice 0) siempre está desbloqueado; cada nodo siguiente
// se desbloquea al completar las 11 victorias del anterior.
function isTransferNodeUnlocked(nodeIndex) {
    if (nodeIndex === 0) return true;
    const previousId = TRANSFER_NODES[nodeIndex - 1];
    return getTransferProgress(previousId) >= TRANSFER_NODE_MATCHES;
}

// Progreso global del Mapa de Fichajes (todos los nodos), usado en la
// tarjeta de Jugar: suma de victorias de los 6 nodos sobre el total
// posible (6 × 11), redondeado a un entero de porcentaje.
function getTransferOverallProgressPercent() {
    const totalWins = TRANSFER_NODES.reduce((sum, id) => sum + getTransferProgress(id), 0);
    const totalPossible = TRANSFER_NODES.length * TRANSFER_NODE_MATCHES;
    return Math.round((totalWins / totalPossible) * 100);
}

function isTransferNodeCompleted(characterId) {
    return getTransferProgress(characterId) >= TRANSFER_NODE_MATCHES;
}

// El modo alterna partido a partido dentro de un mismo nodo, empezando
// y terminando en 11v11 (partidos impares = 11v11, pares = 5v5; con
// 11 partidos totales el primero y el último son siempre 11v11).
function getTransferMatchMode(matchNumber) {
    return matchNumber % 2 === 1 ? "11v11" : "5v5";
}

// Nivel y copias del rival de cada nodo: FIJOS y predefinidos, no
// dependen en absoluto del progreso del jugador. El nivel sube de
// forma lineal entre partido 1 y el 11 (TRANSFER_NODE_MATCHES) de ese
// nodo; las copias (nivel de su Pasiva Única) se quedan fijas.
const TRANSFER_RIVAL_DATA = {
    "sota-nemoto": { levelStart: 5, levelEnd: 13, copies: 0 },
    "soshi-kagura": { levelStart: 13, levelEnd: 23, copies: 1 },
    "burai-daido": { levelStart: 23, levelEnd: 35, copies: 1 },
    "raito-fuwa": { levelStart: 35, levelEnd: 50, copies: 2 },
    "gurimu-igarashi": { levelStart: 50, levelEnd: 70, copies: 3 },
    "iemon-naoyuki": { levelStart: 70, levelEnd: 90, copies: 3 },
};

function getTransferRivalLevel(characterId, matchNumber) {
    const data = TRANSFER_RIVAL_DATA[characterId];
    if (!data) return 1;
    const t = (matchNumber - 1) / (TRANSFER_NODE_MATCHES - 1);
    return Math.round(data.levelStart + (data.levelEnd - data.levelStart) * t);
}

function getTransferRivalCopies(characterId) {
    const data = TRANSFER_RIVAL_DATA[characterId];
    return data ? data.copies : 0;
}

// Igual que getCharacterStatsAtLevel, pero con el nivel fijo de la
// tabla de arriba: el rival es siempre el mismo en cada partido
// concreto, nunca escala con tu progreso.
// nodeCharacterId: de qué nodo se saca el nivel — por defecto el propio
// character.id, pero se puede pasar aparte para calcular las stats de un
// COMPAÑERO de su equipo rival (ver getTransferRivalLineup).
function getTransferRivalStatsAtLevel(character, matchNumber, nodeCharacterId) {
    const level = getTransferRivalLevel(nodeCharacterId || character.id, matchNumber);
    return getStatsAtRivalLevel(character, level);
}

function getTransferRivalPower(character, matchNumber, nodeCharacterId) {
    return sumStats(getTransferRivalStatsAtLevel(character, matchNumber, nodeCharacterId));
}

// Equipo rival completo de un nodo: todos los personajes que comparten
// el mismo equipoOriginal que el objetivo, con el propio objetivo
// primero (capitán/protagonista de la alineación).
function getTransferRivalTeamMembers(targetCharacter) {
    const teammates = CHARACTERS_DATA.filter((c) => c.id !== targetCharacter.id && c.equipoOriginal === targetCharacter.equipoOriginal);
    return [targetCharacter, ...teammates];
}

// Distribución ideal para una alineación 5v5: 1 POR + 2 DEF + 1 MED +
// 1 DEL. El objetivo del nodo ya ocupa una de esas plazas según su
// propio puesto; el resto se rellena con compañeros de equipo por
// puesto, y si a algún puesto le faltan candidatos, con quien quede.
const TRANSFER_RIVAL_5V5_POSITION_TARGETS = { POR: 1, DEF: 2, MED: 1, DEL: 1 };

function pickTransferRival5v5Lineup(targetCharacter, teammates) {
    const remaining = { ...TRANSFER_RIVAL_5V5_POSITION_TARGETS };
    remaining[targetCharacter.position] = Math.max(0, (remaining[targetCharacter.position] || 0) - 1);

    const pool = teammates.slice();
    const selected = [targetCharacter];

    ["POR", "DEF", "MED", "DEL"].forEach((position) => {
        let need = remaining[position] || 0;
        while (need > 0) {
            const idx = pool.findIndex((c) => c.position === position);
            if (idx === -1) break;
            selected.push(pool.splice(idx, 1)[0]);
            need--;
        }
    });

    while (selected.length < 5 && pool.length) {
        selected.push(pool.shift());
    }

    return selected;
}

// Alineación rival real para un partido concreto: el equipo completo
// (11) en partidos 11v11, o 5 (objetivo + distribución de puestos) en
// partidos 5v5.
function getTransferRivalLineup(targetCharacter, mode) {
    const fullTeam = getTransferRivalTeamMembers(targetCharacter);
    if (mode === "11v11") return fullTeam;
    return pickTransferRival5v5Lineup(targetCharacter, fullTeam.slice(1));
}

// Poder total del rival de ese partido: suma del poder de TODOS los
// jugadores de su alineación (no solo el objetivo del nodo), todos al
// mismo nivel fijo de ese nodo/partido.
function getTransferRivalTeamPower(targetCharacter, matchNumber, mode) {
    const lineup = getTransferRivalLineup(targetCharacter, mode);
    return lineup.reduce((sum, member) => sum + getTransferRivalPower(member, matchNumber, targetCharacter.id), 0);
}

// Aplica las recompensas de ganar el siguiente partido pendiente de
// ese nodo (no hace falta pasar el número: se calcula solo a partir
// del progreso guardado). 1ª victoria = desbloquea al personaje; las de
// TRANSFER_COPY_WINS dan una copia repetida. Todas dan diamantes y
// Monedas.
function applyTransferMatchWin(characterId) {
    const character = CHARACTERS_DATA.find((c) => c.id === characterId);
    if (!character) return null;

    const wins = getTransferProgress(characterId);
    if (wins >= TRANSFER_NODE_MATCHES) return null;

    const matchNumber = wins + 1;
    setTransferProgress(characterId, matchNumber);
    setDiamonds(getDiamonds() + TRANSFER_WIN_DIAMONDS);
    setEgoFuel(getEgoFuel() + TRANSFER_WIN_COINS);

    let unlocked = false;
    let copyGained = false;
    if (matchNumber === 1) {
        unlockCharacter(characterId);
        unlocked = true;
    } else if (TRANSFER_COPY_WINS.includes(matchNumber)) {
        copyGained = addCharacterCopy(characterId);
    }

    return {
        matchNumber,
        unlocked,
        copyGained,
        diamondsGained: TRANSFER_WIN_DIAMONDS,
        coinsGained: TRANSFER_WIN_COINS,
        nodeCompleted: matchNumber === TRANSFER_NODE_MATCHES,
    };
}

// --- Desafíos: 8 mapas independientes en total — 5 por equipo original
// de la Primera Selección (Z/V/W/X/Y) y 3 por rareza (★1/★2/★3). Cada
// mapa tiene 20 partidos 5v5 fijos, con el nivel del rival subiendo
// linealmente de 5 a 60 a lo largo de los 20 y las copias fijas por
// bloque de 5 (1/2/4/6).
//
// La alineación del jugador está restringida según el TIPO de mapa (ver
// CHALLENGE_MAPS/getChallengeEligibleCharacters): solo ese equipoOriginal
// en los de equipo, solo esa rareza en los de rareza.
//
// El rival es distinto según el tipo: en los de equipo, cada bloque de 5
// partidos se enfrenta a uno de los otros 4 equipos completos (todos sus
// miembros, desbloqueados o no — igual que el rival del Mapa de
// Fichajes). En los de rareza NO hay restricción de equipo ni de rareza
// para el rival — es un rival genérico sacado de characters-data.js
// entero, con la misma distribución de puestos, sin rotar de identidad
// por bloque (no hay "otro equipo" al que rotar).
const CHALLENGE_TEAMS = ["Z", "V", "W", "X", "Y"];
const CHALLENGE_MAPS = [
    { key: "Z", kind: "team", label: "Equipo Z" },
    { key: "V", kind: "team", label: "Equipo V" },
    { key: "W", kind: "team", label: "Equipo W" },
    { key: "X", kind: "team", label: "Equipo X" },
    { key: "Y", kind: "team", label: "Equipo Y" },
    { key: "star1", kind: "rarity", label: "Desafío ★1", rarity: 1 },
    { key: "star2", kind: "rarity", label: "Desafío ★2", rarity: 2 },
    { key: "star3", kind: "rarity", label: "Desafío ★3", rarity: 3 },
];
const CHALLENGE_MATCHES_PER_MAP = 50;
const CHALLENGE_MATCHES_PER_BLOCK = 5;
const CHALLENGE_WIN_DIAMONDS = 200;
const CHALLENGE_WIN_COINS = 2000;
const CHALLENGE_RIVAL_LEVEL_START = 1;
const CHALLENGE_RIVAL_LEVEL_END = 100;
// 10 bloques de 5 (50 / 5) — copias del rival (nivel de su Pasiva Única).
const CHALLENGE_COPIES_BY_BLOCK = [0, 0, 1, 1, 2, 2, 2, 3, 3, 3];
const CHALLENGE_LINEUP_SIZE = 5;

function getChallengeMapConfig(mapKey) {
    return CHALLENGE_MAPS.find((m) => m.key === mapKey) || null;
}

function isChallengeTeamMap(mapKey) {
    const config = getChallengeMapConfig(mapKey);
    return !!config && config.kind === "team";
}

// Orden de rivales de un mapa DE EQUIPO: el orden fijo de CHALLENGE_TEAMS,
// quitando el equipo propio (mismo orden relativo para los 4 que quedan).
// No se usa (ni tiene sentido) en mapas de rareza.
function getChallengeRivalOrder(teamKey) {
    return CHALLENGE_TEAMS.filter((t) => t !== teamKey);
}

function getChallengeBlockIndex(matchNumber) {
    return Math.floor((matchNumber - 1) / CHALLENGE_MATCHES_PER_BLOCK);
}

// A qué equipo se enfrenta un partido concreto (1-50) de un mapa DE
// EQUIPO — con 10 bloques y solo 4 equipos rivales posibles, el orden
// se recorre más de una vez (módulo), así que a partir del bloque 5 se
// repiten los mismos 4 rivales en el mismo orden.
function getChallengeMatchRivalTeam(teamKey, matchNumber) {
    const order = getChallengeRivalOrder(teamKey);
    return order[getChallengeBlockIndex(matchNumber) % order.length];
}

function getChallengeRivalLevel(matchNumber) {
    const t = (matchNumber - 1) / (CHALLENGE_MATCHES_PER_MAP - 1);
    return Math.round(CHALLENGE_RIVAL_LEVEL_START + (CHALLENGE_RIVAL_LEVEL_END - CHALLENGE_RIVAL_LEVEL_START) * t);
}

function getChallengeRivalCopies(matchNumber) {
    return CHALLENGE_COPIES_BY_BLOCK[getChallengeBlockIndex(matchNumber)];
}

// Stats de un rival a un nivel EXACTO, el decidido por el partido.
function getStatsAtRivalLevel(character, level) {
    const t = Math.max(0, Math.min(1, (level - 1) / (LEVEL_MAX - 1)));
    const stats = {};
    Object.keys(character.statsLevel1).forEach((key) => {
        const v1 = character.statsLevel1[key];
        const v100 = character.statsLevel100[key];
        stats[key] = Math.round(v1 + (v100 - v1) * t);
    });
    return stats;
}

function averageStatsOfList(list) {
    if (!list.length) return { tiro: 1, tecnica: 1, defensa: 1, parada: 1 };
    const totals = { tiro: 0, tecnica: 0, defensa: 0, parada: 0 };
    list.forEach((stats) => {
        totals.tiro += stats.tiro || 0;
        totals.tecnica += stats.tecnica || 0;
        totals.defensa += stats.defensa || 0;
        totals.parada += stats.parada || 0;
    });
    return {
        tiro: totals.tiro / list.length,
        tecnica: totals.tecnica / list.length,
        defensa: totals.defensa / list.length,
        parada: totals.parada / list.length,
    };
}

// Equipo rival completo de un mapa (todos los miembros de ese
// equipoOriginal, sin filtrar por desbloqueo — el rival de Desafíos
// nunca depende del progreso del jugador).
function getChallengeTeamMembers(teamKey) {
    return CHARACTERS_DATA.filter((c) => c.equipoOriginal === teamKey);
}

// Alineación 5v5 por distribución de puestos (1 POR + 2 DEF + 1 MED +
// 1 DEL) a partir de un pool cualquiera de personajes, sin un
// "objetivo" fijo que vaya primero (aquí no hay un personaje
// protagonista del nodo, es un enfrentamiento de equipos) — se recorre
// el pool en el orden de characters-data.js. Reutilizada tanto por el
// rival de un equipo concreto (pool = ese equipoOriginal) como por el
// rival genérico de los mapas de rareza (pool = roster entero).
function pickLineupByPositionFromPool(sourcePool) {
    const remaining = { POR: 1, DEF: 2, MED: 1, DEL: 1 };
    const pool = sourcePool.slice();
    const selected = [];

    ["POR", "DEF", "MED", "DEL"].forEach((position) => {
        let need = remaining[position];
        while (need > 0) {
            const idx = pool.findIndex((c) => c.position === position);
            if (idx === -1) break;
            selected.push(pool.splice(idx, 1)[0]);
            need--;
        }
    });

    while (selected.length < CHALLENGE_LINEUP_SIZE && pool.length) {
        selected.push(pool.shift());
    }

    return selected;
}

function pickChallengeRivalLineup(teamKey) {
    return pickLineupByPositionFromPool(getChallengeTeamMembers(teamKey));
}

// Rival genérico de los mapas de rareza: sin restricción de equipo NI
// de rareza, sacado del roster completo — misma distribución de
// puestos, sin identidad de equipo que rotar por bloque (por eso no
// varía a lo largo de los 20 partidos, solo su nivel).
function pickGenericChallengeRivalLineup() {
    return pickLineupByPositionFromPool(CHARACTERS_DATA);
}

// Stats/poder del equipo rival de un partido concreto (1-20) de un
// mapa, todos al mismo nivel de ese partido. rivalTeam queda
// null en mapas de rareza (no hay equipo rival identificable).
//
// stats es la media de los hasta 5 miembros — el motor de partido la
// usa como valor de reserva cuando a la alineación rival le falta el
// puesto que tocaría defender según la zona del balón (ver
// getPositionalDefenseStat en match-engine.js), y también como stat de
// ataque del rival (que no tiene jugador activo individual). teamPower
// es la SUMA de los hasta 5 miembros, para mostrar en pantalla bajo
// "Poder del rival" — igual que getTransferRivalTeamPower en Fichajes.
function getChallengeRivalStatsForMatch(mapKey, matchNumber) {
    const isTeamMap = isChallengeTeamMap(mapKey);
    const rivalTeam = isTeamMap ? getChallengeMatchRivalTeam(mapKey, matchNumber) : null;
    const lineup = isTeamMap ? pickChallengeRivalLineup(rivalTeam) : pickGenericChallengeRivalLineup();
    const level = getChallengeRivalLevel(matchNumber);
    const copies = getChallengeRivalCopies(matchNumber);
    const statsList = lineup.map((c) => getStatsAtRivalLevel(c, level));
    return {
        rivalTeam,
        lineup,
        level,
        copies,
        stats: averageStatsOfList(statsList),
        teamPower: statsList.reduce((sum, s) => sum + sumStats(s), 0),
    };
}

// Alineación restringida del jugador para el mapa de un equipo: hasta 5
// ids (null = hueco vacío), guardada aparte del Quinteto Principal —
// solo puede llevar personajes cuyo equipoOriginal sea ESE equipo.
const CHALLENGE_LINEUP_KEY = "bl_challenge_lineup";

function getAllChallengeLineups() {
    try {
        const parsed = JSON.parse(localStorage.getItem(CHALLENGE_LINEUP_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getChallengeLineup(mapKey) {
    const stored = getAllChallengeLineups()[mapKey];
    const arr = Array.isArray(stored) ? stored.slice(0, CHALLENGE_LINEUP_SIZE) : [];
    const normalized = arr.map((id) => (typeof id === "string" && id ? id : null));
    while (normalized.length < CHALLENGE_LINEUP_SIZE) normalized.push(null);
    return normalized;
}

function setChallengeLineupSlot(mapKey, slotIndex, characterId) {
    const all = getAllChallengeLineups();
    const lineup = getChallengeLineup(mapKey);
    lineup[slotIndex] = characterId;
    all[mapKey] = lineup;
    localStorage.setItem(CHALLENGE_LINEUP_KEY, JSON.stringify(all));
}

// Formación táctica (2-1-1, 1-2-1, 1-1-2 — las mismas que F5) de la
// alineación de Desafíos, UNA por mapa (bl_challenge_formation =
// { "Z": "2-1-1", ... }) — independiente de la de F5 y de la de cada
// mapa entre sí. Solo decide en qué fila se ve cada puesto en
// pages/challenges/map.html; no afecta al motor del partido, que ya
// usa el puesto real de cada personaje, no la formación elegida.
const CHALLENGE_FORMATION_KEY = "bl_challenge_formation";

function getAllChallengeFormations() {
    try {
        const parsed = JSON.parse(localStorage.getItem(CHALLENGE_FORMATION_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getChallengeFormationKey(mapKey) {
    const stored = getAllChallengeFormations()[mapKey];
    return FORMATIONS_5V5[stored] ? stored : FORMATION_5V5_DEFAULT;
}

function setChallengeFormationKey(mapKey, formationKey) {
    const all = getAllChallengeFormations();
    all[mapKey] = formationKey;
    localStorage.setItem(CHALLENGE_FORMATION_KEY, JSON.stringify(all));
}

// Entrenados que el jugador puede usar en su alineación de un mapa de
// Desafíos concreto: los que cumplen la
// restricción de ESE mapa (equipoOriginal en los de equipo, rareza en
// los de rareza). Si hay menos de 5, el mapa avisa y no se puede jugar.
function getChallengeEligibleCharacters(mapKey) {
    const config = getChallengeMapConfig(mapKey);
    if (!config) return [];
    if (config.kind === "team") {
        return getAllTrainedMembers().filter((c) => c.equipoOriginal === mapKey);
    }
    return getAllTrainedMembers().filter((c) => c.rarity === config.rarity);
}

// Personajes DISTINTOS disponibles (dos entrenados del mismo no cuentan
// doble, porque solo uno puede estar en la alineación).
function getChallengeEligibleCount(mapKey) {
    return new Set(getChallengeEligibleCharacters(mapKey).map((c) => c.id)).size;
}

function hasEnoughChallengeCharacters(mapKey) {
    return getChallengeEligibleCount(mapKey) >= CHALLENGE_LINEUP_SIZE;
}

// Progreso (victorias 0-20) de cada mapa de Desafíos.
const CHALLENGE_PROGRESS_KEY = "bl_challenge_progress";

function getAllChallengeProgress() {
    try {
        const parsed = JSON.parse(localStorage.getItem(CHALLENGE_PROGRESS_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getChallengeProgress(mapKey) {
    return getAllChallengeProgress()[mapKey] || 0;
}

function setChallengeProgress(mapKey, wins) {
    const all = getAllChallengeProgress();
    all[mapKey] = wins;
    localStorage.setItem(CHALLENGE_PROGRESS_KEY, JSON.stringify(all));
}

function isChallengeMatchUnlocked(mapKey, matchNumber) {
    if (matchNumber === 1) return true;
    return getChallengeProgress(mapKey) >= matchNumber - 1;
}

// Progreso global de Desafíos (victorias de los 8 mapas / 160), para
// la tarjeta de Jugar.
function getChallengeOverallProgress() {
    const totalWins = CHALLENGE_MAPS.reduce((sum, m) => sum + getChallengeProgress(m.key), 0);
    return { wins: totalWins, total: CHALLENGE_MAPS.length * CHALLENGE_MATCHES_PER_MAP };
}

// Tickets de Gacha: una tirada x1 gratuita cada uno, ganados al ganar
// CUALQUIER partido de Desafíos (no solo al completar el mapa entero).
const GACHA_TICKETS_KEY = "bl_gacha_tickets";

function getGachaTickets() {
    return parseInt(localStorage.getItem(GACHA_TICKETS_KEY), 10) || 0;
}

function setGachaTickets(amount) {
    localStorage.setItem(GACHA_TICKETS_KEY, String(Math.max(0, amount)));
}

function addGachaTickets(amount) {
    setGachaTickets(getGachaTickets() + amount);
}

// amount: 1 para canjear una tirada x1 gratis, 10 para canjear una
// tirada x10 gratis (ambas opciones coexisten).
function spendGachaTickets(amount) {
    const current = getGachaTickets();
    if (current < amount) return false;
    setGachaTickets(current - amount);
    return true;
}

// Aplica las recompensas de ganar un partido de Desafíos: 200 diamantes
// + 1 Ticket de Gacha, siempre (las 20 victorias del mapa, no solo la
// última) — se llama con el matchNumber recién ganado, y solo avanza el
// progreso si es realmente el siguiente pendiente de ese mapa.
function applyChallengeMatchWin(mapKey, matchNumber) {
    const wins = getChallengeProgress(mapKey);
    if (matchNumber !== wins + 1) return null;

    setChallengeProgress(mapKey, matchNumber);
    setDiamonds(getDiamonds() + CHALLENGE_WIN_DIAMONDS);
    addGachaTickets(1);
    setEgoFuel(getEgoFuel() + CHALLENGE_WIN_COINS);

    return {
        matchNumber,
        diamondsGained: CHALLENGE_WIN_DIAMONDS,
        ticketsGained: 1,
        coinsGained: CHALLENGE_WIN_COINS,
        mapCompleted: matchNumber === CHALLENGE_MATCHES_PER_MAP,
    };
}

// --- Modo Historia: 3 capítulos basados en los arcos del manga. El
// Capítulo 1 (Introducción) es solo texto, sin partido — kind:
// "narrative". Los Capítulos 2 y 3 (Primera/Segunda Selección) son
// "matches": 10 partidos cada uno, rival genérico escalable (mismo
// nivel para todo su equipo, sin equipoOriginal concreto),
// nivel lineal entre levelStart y levelEnd a lo largo de los 10
// partidos, copias fijas por capítulo. modePattern decide el modo de
// cada partido: "alternating" empieza en 5v5 y alterna, "5v5" es
// siempre 5v5.
const STORY_CHAPTERS = [
    { key: "intro", kind: "narrative", title: "Introducción" },
    {
        key: "primera-seleccion", kind: "matches", title: "Primera Selección",
        totalMatches: 10, levelStart: 3, levelEnd: 10, copies: 0, modePattern: "alternating",
    },
    {
        key: "segunda-seleccion", kind: "matches", title: "Segunda Selección",
        totalMatches: 10, levelStart: 10, levelEnd: 15, copies: 0, modePattern: "5v5",
    },
];
const STORY_WIN_DIAMONDS = 100;
const STORY_WIN_EGO_FUEL = 2000;

// Breve resumen del Capítulo 1 y texto narrativo antes de cada partido
// de los Capítulos 2/3 (STORY_MATCH_NARRATIVE[chapterKey][matchNumber - 1]).
const STORY_INTRO_SUMMARY = "Tras un nuevo fracaso de la selección japonesa en el Mundial, la Federación pone en marcha un programa radical: el Blue Lock. Trescientos delanteros jóvenes quedan encerrados en unas instalaciones aisladas bajo las órdenes de Ego Jinpachi, que solo busca a UN egoísta capaz de convertirse en el mejor delantero del mundo — el resto quedará vetado de por vida de la selección nacional. Empieza la selección.";
const STORY_MATCH_NARRATIVE = {
    "primera-seleccion": [
        "Primer día de la Primera Selección: nadie te conoce todavía, pero todos miran el marcador.",
        "Tu equipo se mide a otro bloque de la Primera Selección. Solo importa quién anota, no quién ayuda.",
        "El nivel sube. Empiezan a aparecer delanteros que ya destacaban en sus academias.",
        "Un enfrentamiento más físico: once contra once, y solo los goles cuentan para seguir en el programa.",
        "La presión de Ego se nota en cada jugada: demuestra que eres el más egoísta del campo.",
        "Tus rivales ya no fallan tanto. Cada Command Battle se decide por detalles.",
        "La Primera Selección se acerca a su punto más duro: solo unos pocos bloques seguirán en pie.",
        "Un equipo forjado a base de derrotas anteriores te espera al otro lado del campo.",
        "Penúltimo partido de la Primera Selección. Ganar aquí es la diferencia entre seguir o desaparecer.",
        "El último partido de la Primera Selección. Ganar aquí abre la puerta a la Segunda Selección.",
    ],
    "segunda-seleccion": [
        "La Segunda Selección reúne a los mejores supervivientes de todo el país. El nivel ya no tiene nada que ver con el de antes.",
        "Nuevos compañeros, nuevos rivales: en la Segunda Selección nadie regala nada.",
        "Cada partido aquí enfrenta estilos de juego completamente distintos — y solo uno se impone.",
        "El campo se llena de delanteros que ya han marcado goles decisivos en la Primera Selección.",
        "La exigencia de Ego crece: ya no basta con ganar, hay que hacerlo con tu propio estilo egoísta.",
        "Un rival que ha estudiado tus jugadas de la Primera Selección te espera con una estrategia distinta.",
        "El nivel de la Segunda Selección empieza a acercarse al de un profesional real.",
        "Quedan pocos partidos. Cada Command Battle puede decidir tu futuro en el programa.",
        "Penúltimo partido de la Segunda Selección — el rival de hoy no ha perdido ni un solo duelo hasta ahora.",
        "El partido más duro de la Segunda Selección. Ganar aquí demuestra que puedes competir por ser el mejor delantero del mundo.",
    ],
};

function getStoryChapterConfig(chapterKey) {
    return STORY_CHAPTERS.find((c) => c.key === chapterKey) || null;
}

function getStoryChapterIndex(chapterKey) {
    return STORY_CHAPTERS.findIndex((c) => c.key === chapterKey);
}

function getStoryMatchNarrative(chapterKey, matchNumber) {
    const list = STORY_MATCH_NARRATIVE[chapterKey];
    return list ? (list[matchNumber - 1] || "") : "";
}

// Capítulo 2: empieza en 5v5 y alterna (partido impar = 5v5, par =
// 11v11). Capítulo 3: siempre 5v5.
function getStoryMatchMode(chapterKey, matchNumber) {
    const config = getStoryChapterConfig(chapterKey);
    if (config && config.modePattern === "alternating") {
        return matchNumber % 2 === 1 ? "5v5" : "11v11";
    }
    return "5v5";
}

function getStoryRivalLevel(chapterKey, matchNumber) {
    const config = getStoryChapterConfig(chapterKey);
    if (!config || config.kind !== "matches") return 1;
    const t = (matchNumber - 1) / (config.totalMatches - 1);
    return Math.round(config.levelStart + (config.levelEnd - config.levelStart) * t);
}

function getStoryRivalCopies(chapterKey) {
    const config = getStoryChapterConfig(chapterKey);
    return config ? config.copies : 0;
}

// Reparto de puestos de un rival "sin equipo real" (Historia): 1 POR +
// 2 DEF + 1 MED + 1 DEL en 5v5 (misma distribución reducida que ya usa
// el rival genérico de Desafíos), 1 POR + 4 DEF + 3 MED + 3 DEL en
// 11v11 (4-3-3, la formación por defecto del juego). Se saca del
// roster completo, sin identidad de equipo — por eso no depende de
// ningún equipoOriginal concreto.
function pickGenericLineupForMode(mode) {
    const positionCounts = mode === "11v11"
        ? { POR: 1, DEF: 4, MED: 3, DEL: 3 }
        : { POR: 1, DEF: 2, MED: 1, DEL: 1 };
    const pool = CHARACTERS_DATA.slice();
    const selected = [];

    ["POR", "DEF", "MED", "DEL"].forEach((position) => {
        let need = positionCounts[position];
        while (need > 0) {
            const idx = pool.findIndex((c) => c.position === position);
            if (idx === -1) break;
            selected.push(pool.splice(idx, 1)[0]);
            need--;
        }
    });

    const totalNeeded = Object.values(positionCounts).reduce((a, b) => a + b, 0);
    while (selected.length < totalNeeded && pool.length) {
        selected.push(pool.shift());
    }

    return selected;
}

// Stats/poder del rival genérico de un partido concreto de Historia,
// mismo patrón que getChallengeRivalStatsForMatch: stats es la media
// (usada por el motor), teamPower es la suma (mostrada en pantalla).
function getStoryRivalStatsForMatch(chapterKey, matchNumber) {
    const mode = getStoryMatchMode(chapterKey, matchNumber);
    const lineup = pickGenericLineupForMode(mode);
    const level = getStoryRivalLevel(chapterKey, matchNumber);
    const copies = getStoryRivalCopies(chapterKey);
    const statsList = lineup.map((c) => getStatsAtRivalLevel(c, level));
    return {
        lineup,
        mode,
        level,
        copies,
        stats: averageStatsOfList(statsList),
        teamPower: statsList.reduce((sum, s) => sum + sumStats(s), 0),
    };
}

// Progreso de Historia: para capítulos "matches", nº de victorias
// (0-totalMatches). Para el capítulo "narrative" (Introducción), 0 = no
// leído, 1 = leído (ver markStoryNarrativeRead) — mismo almacén que
// getChallengeProgress, con un único objeto por chapterKey.
const STORY_PROGRESS_KEY = "bl_story_progress";

function getAllStoryProgress() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORY_PROGRESS_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getStoryProgress(chapterKey) {
    return getAllStoryProgress()[chapterKey] || 0;
}

function setStoryProgress(chapterKey, value) {
    const all = getAllStoryProgress();
    all[chapterKey] = value;
    localStorage.setItem(STORY_PROGRESS_KEY, JSON.stringify(all));
}

function markStoryNarrativeRead(chapterKey) {
    setStoryProgress(chapterKey, 1);
}

function isStoryNarrativeRead(chapterKey) {
    return getStoryProgress(chapterKey) >= 1;
}

function isStoryChapterFullyCompleted(chapterKey) {
    const config = getStoryChapterConfig(chapterKey);
    if (!config) return false;
    if (config.kind === "narrative") return isStoryNarrativeRead(chapterKey);
    return getStoryProgress(chapterKey) >= config.totalMatches;
}

// Un capítulo se desbloquea cuando el anterior de la lista está
// completado del todo (el primero — Introducción — siempre está
// desbloqueado). Así el Capítulo 3 exige el Capítulo 2 completo (sus
// 10 victorias), y el Capítulo 2 exige haber leído la Introducción.
function isStoryChapterUnlocked(chapterKey) {
    const index = getStoryChapterIndex(chapterKey);
    if (index <= 0) return true;
    return isStoryChapterFullyCompleted(STORY_CHAPTERS[index - 1].key);
}

function isStoryMatchUnlocked(chapterKey, matchNumber) {
    if (matchNumber === 1) return true;
    return getStoryProgress(chapterKey) >= matchNumber - 1;
}

// Aplica las recompensas de ganar un partido jugable de Historia: 100
// diamantes + 2.000 Combustible de Ego, siempre — solo avanza el
// progreso si matchNumber es realmente el siguiente pendiente de ese
// capítulo (mismo guardia de idempotencia que applyChallengeMatchWin).
function applyStoryMatchWin(chapterKey, matchNumber) {
    const wins = getStoryProgress(chapterKey);
    if (matchNumber !== wins + 1) return null;

    setStoryProgress(chapterKey, matchNumber);
    setDiamonds(getDiamonds() + STORY_WIN_DIAMONDS);
    setEgoFuel(getEgoFuel() + STORY_WIN_EGO_FUEL);

    const config = getStoryChapterConfig(chapterKey);
    return {
        matchNumber,
        diamondsGained: STORY_WIN_DIAMONDS,
        egoFuelGained: STORY_WIN_EGO_FUEL,
        chapterCompleted: config ? matchNumber === config.totalMatches : false,
    };
}

// Progreso global de Historia (para la tarjeta de Jugar): la
// Introducción cuenta como 0/1 o 1/1, cada capítulo de partidos cuenta
// victorias/total — todo sumado sobre el mismo denominador.
function getStoryOverallProgress() {
    let done = 0;
    let total = 0;
    STORY_CHAPTERS.forEach((chapter) => {
        if (chapter.kind === "narrative") {
            total += 1;
            if (isStoryNarrativeRead(chapter.key)) done += 1;
        } else {
            total += chapter.totalMatches;
            done += getStoryProgress(chapter.key);
        }
    });
    return { done, total };
}

function getCharacterPower(character) {
    const stats = getCharacterStatsAtLevel(character);
    return sumStats(stats);
}

// Igual que getCharacterPower pero devuelve las 4 stats por separado
// (para la ficha de jugador), no solo su suma.
function getCharacterStatsAtLevel(character) {
    // Un entrenado juega con las estadísticas de su entrenamiento.
    if (character.trained) return Object.assign({}, character.trained.match);
    return getStatsAtRivalLevel(character, getCharacterLevel(character.id));
}

// Ficha ampliada de jugador: modal compartido por Jugadores (Quinteto y
// Colección) y por los campos F5/F11. Se crea una sola vez en el DOM
// (inyectado bajo demanda) y se reutiliza; el CSS que lo viste (.pd-*)
// vive en cada hoja de estilos de página, no aquí, siguiendo el mismo
// patrón que .swap-modal-overlay.
const PLAYER_DETAIL_PLACEHOLDER = "assets/characters/portraits/placeholder.webp";
const PLAYER_DETAIL_STAT_LABELS = {
    tiro: "Tiro",
    tecnica: "Técnica",
    defensa: "Defensa",
    parada: "Parada",
};
const PLAYER_DETAIL_ELEMENT_ICONS = {
    Fuego: "🔥",
    Bosque: "🌲",
    Montaña: "⛰️",
    Aire: "💨",
};

// Escala FIJA para las 4 barras (no el máximo de esa stat en concreto
// para ESTE personaje) — así el ancho representa el poder real de la
// stat, comparable entre personajes de distinta rareza/nivel, en vez
// de verse casi llena siempre. Compartida entre la Ficha del Jugador
// (pages/player/) y la vista previa rápida (mantener pulsada una
// carta — ver openPlayerPreview). El stat más alto del roster es 1300.
const STAT_BAR_MAX = 1400;

// Las 4 barras de stat (Tiro/Técnica/Defensa/Parada) al nivel actual
// del personaje — misma markup (clases .pd-stat-*) en la Ficha
// completa y en la vista previa rápida, así solo hay una definición de
// CSS que mantener en cada hoja de estilos que la usa.
function buildStatBarsMarkup(character) {
    const stats = getCharacterStatsAtLevel(character);
    return Object.keys(PLAYER_DETAIL_STAT_LABELS).map((key) => {
        const value = stats[key] || 0;
        const pct = Math.max(0, Math.min(100, (value / STAT_BAR_MAX) * 100));
        return `
            <div class="pd-stat-row">
                <span class="pd-stat-label">${PLAYER_DETAIL_STAT_LABELS[key]}</span>
                <div class="pd-stat-track"><div class="pd-stat-fill" style="width:${pct}%"></div></div>
                <span class="pd-stat-value">${value}</span>
            </div>
        `;
    }).join("");
}

// Técnicas: cada personaje trae 2 fijas (character.techniques, no se
// pueden quitar) más un hueco libre por personaje donde se puede
// equipar CUALQUIER técnica fija de CUALQUIER personaje ya
// desbloqueado (no solo las suyas). Se guarda solo el id de la
// técnica equipada en el hueco libre, por personaje.
const EQUIPPED_TECHNIQUE_KEY = "bl_equipped_techniques";

function getEquippedTechniques() {
    try {
        const parsed = JSON.parse(localStorage.getItem(EQUIPPED_TECHNIQUE_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getEquippedTechniqueId(characterId) {
    return getEquippedTechniques()[characterId] || null;
}

function setEquippedTechnique(characterId, techniqueId) {
    const equipped = getEquippedTechniques();
    if (techniqueId) {
        equipped[characterId] = techniqueId;
    } else {
        delete equipped[characterId];
    }
    localStorage.setItem(EQUIPPED_TECHNIQUE_KEY, JSON.stringify(equipped));
}

// Todas las técnicas fijas de todos los personajes ya desbloqueados —
// es el pool completo de donde se puede elegir para un hueco libre.
function getAllTechniqueOptions() {
    const options = [];
    CHARACTERS_DATA.filter(isCharacterUnlocked).forEach((character) => {
        (character.techniques || []).forEach((technique) => {
            options.push({ technique, sourceCharacter: character });
        });
    });
    return options;
}

function findTechniqueById(techniqueId) {
    for (const character of CHARACTERS_DATA) {
        const technique = (character.techniques || []).find((t) => t.id === techniqueId);
        if (technique) return { technique, sourceCharacter: character };
    }
    return null;
}

function buildTechniqueListMarkup(character) {
    const fixedRows = (character.techniques || []).map((technique) => `
        <div class="pd-technique-row is-fixed">
            <span class="pd-technique-element-icon">${PLAYER_DETAIL_ELEMENT_ICONS[technique.element] || ""}</span>
            <span class="pd-technique-name">${technique.name}</span>
            <span class="pd-technique-fixed-tag">Fija</span>
        </div>
    `).join("");

    const equippedId = getEquippedTechniqueId(character.id);
    const equipped = equippedId ? findTechniqueById(equippedId) : null;
    const freeSlotRow = equipped
        ? `
            <button type="button" class="pd-technique-row pd-technique-slot is-filled" data-technique-slot="free">
                <span class="pd-technique-element-icon">${PLAYER_DETAIL_ELEMENT_ICONS[equipped.technique.element] || ""}</span>
                <span class="pd-technique-name">${equipped.technique.name}</span>
                <span class="pd-technique-source">de ${equipped.sourceCharacter.name}</span>
            </button>
        `
        : `
            <button type="button" class="pd-technique-row pd-technique-slot is-empty" data-technique-slot="free">
                <span class="pd-technique-name">Hueco libre — toca para asignar</span>
            </button>
        `;

    return fixedRows + freeSlotRow;
}

// Nivel de un hueco de habilidad "normal" (0-2) al nivel de personaje
// dado — tanto los huecos genéricos "Habilidad 1/2" (GENERIC_ABILITY_SLOTS,
// characters-data.js) como las pasivas normales propias de un personaje
// (character.passives, p.ej. "Mejora de Tiro"/"Mejora de Técnica" de
// los Wanima) usan esta misma regla por su ÍNDICE (0 y 1 alternan):
// cada 5 niveles de personaje sube un nivel una de las dos, alternando
// (nivel 5 → índice par Nv.1, nivel 10 → índice impar Nv.1, nivel 15 →
// índice par Nv.2...) hasta el nivel máximo (10) en el nivel máximo del
// personaje (100 = LEVEL_MAX). 0 = todavía bloqueado.
const ABILITY_LEVEL_STEP = 5;
function getGenericAbilityLevel(characterLevel, slotIndex) {
    const milestone = Math.min(20, Math.floor(characterLevel / ABILITY_LEVEL_STEP));
    const level = slotIndex % 2 === 0 ? Math.ceil(milestone / 2) : Math.floor(milestone / 2);
    return Math.min(GENERIC_ABILITY_MAX_LEVEL, level);
}

// A diferencia de la Pasiva Única (que sube con las copias), las pasivas normales propias escalan un +20% de su
// bonus base por cada nivel de personaje por encima del primero
// (Nv.1 = 100% del base, Nv.10 = 280%).
const OWN_PASSIVE_BONUS_PER_LEVEL = 0.20;
function getOwnPassiveLevelMultiplier(level) {
    return 1 + OWN_PASSIVE_BONUS_PER_LEVEL * (level - 1);
}

// Texto de una pasiva con efectos reales (character.passives o
// uniquePassive.effects) con el bonus YA CALCULADO al multiplicador
// actual — "Tiro +140" en vez de "+100 Tiro, sube un 20% por nivel",
// para que se lea el número final de un vistazo en vez de la fórmula.
// requiresTeammateId (p.ej. Hermanos Wanima) antepone esa condición;
// requiresTeamCount (Sinergia de Equipo) antepone la condición de
// equipo; "duoBond" (p.ej. Vínculo con Isagi) dice claramente que el
// bonus NO es para todo el equipo, solo para esos 2 (ver
// computeIndividualBonus en match-engine.js). "duoBondMirror" es el
// mismo texto reflejado en la Ficha del otro miembro del vínculo (p.ej.
// Isagi o Nagi) -- puramente decorativo, no se vuelve a calcular en el
// motor. "self" es un bonus incondicional solo para el propio portador
// (p.ej. Monstruo Físico de Tokimitsu); "selfComeback" es igual pero
// solo mientras el equipo va empatado o perdiendo (p.ej. El Héroe de
// Kunigami).
function buildPassiveEffectDescription(effects, multiplier) {
    const parts = effects.map((effect) => {
        const amount = Math.round(effect.baseAmount * multiplier);
        const statNames = effect.stats.map((key) => PLAYER_DETAIL_STAT_LABELS[key]);
        const statLabels = statNames.length > 1
            ? `${statNames.slice(0, -1).join(", ")} y ${statNames[statNames.length - 1]}`
            : statNames[0];
        if (effect.kind === "duoBond" || effect.kind === "duoBondMirror") {
            const partner = CHARACTERS_DATA.find((c) => c.id === effect.partnerId);
            const partnerName = partner ? partner.name : "su compañero";
            return `si ${partnerName} también juega, ${statLabels} +${amount} solo para ellos dos`;
        }
        if (effect.kind === "self") {
            return `${statLabels} +${amount}, solo para él`;
        }
        if (effect.kind === "selfComeback") {
            return `si tu equipo va empatado o perdiendo, ${statLabels} +${amount}, solo para él`;
        }
        if (effect.requiresTeammateId) {
            const teammate = CHARACTERS_DATA.find((c) => c.id === effect.requiresTeammateId);
            const teammateName = teammate ? teammate.name : "su compañero";
            return `si ${teammateName} también juega, ${statLabels} +${amount}`;
        }
        if (effect.requiresTeamCount) {
            const { equipoOriginal, min } = effect.requiresTeamCount;
            return `si ${min}+ jugadores del Equipo ${equipoOriginal} están en tu alineación, ${statLabels} +${amount} a todo el equipo`;
        }
        return `${statLabels} +${amount} a todo el equipo`;
    });
    return `Al empezar el partido: ${parts.join(", ")}.`;
}

// Selector de técnica para el hueco libre: mismo componente visual
// (.swap-modal-*) que el resto de selectores de la app. onDone se
// llama tanto al elegir como al cancelar, para que quien abrió el
// selector pueda refrescarse (normalmente, volver a abrir la ficha de
// jugador con los datos al día).
function ensureTechniquePickerOverlay() {
    let overlay = document.getElementById("technique-picker-overlay");
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "technique-picker-overlay";
    overlay.className = "swap-modal-overlay";
    overlay.hidden = true;
    overlay.innerHTML = `
        <div class="swap-modal">
            <p class="swap-modal-title">Elige una técnica para el hueco libre</p>
            <div class="swap-modal-slots" id="technique-picker-list"></div>
            <button class="swap-modal-cancel" id="technique-picker-cancel" type="button">Cancelar</button>
        </div>
    `;
    document.body.appendChild(overlay);
    return overlay;
}

function openTechniquePicker(targetCharacterId, onDone) {
    const overlay = ensureTechniquePickerOverlay();
    const list = document.getElementById("technique-picker-list");
    list.innerHTML = "";

    function finish() {
        overlay.hidden = true;
        onDone();
    }

    const emptyRow = document.createElement("button");
    emptyRow.type = "button";
    emptyRow.className = "swap-modal-slot swap-modal-slot-empty";
    emptyRow.innerHTML = "<span>Vacío (sin técnica)</span>";
    emptyRow.addEventListener("click", () => {
        setEquippedTechnique(targetCharacterId, null);
        finish();
    });
    list.appendChild(emptyRow);

    getAllTechniqueOptions().forEach(({ technique, sourceCharacter }) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "swap-modal-slot";
        row.innerHTML = `
            <span>${technique.name}</span>
            <span class="swap-modal-slot-level">${sourceCharacter.name}</span>
        `;
        row.addEventListener("click", () => {
            setEquippedTechnique(targetCharacterId, technique.id);
            finish();
        });
        list.appendChild(row);
    });

    document.getElementById("technique-picker-cancel").onclick = finish;
    overlay.onclick = (event) => {
        if (event.target === overlay) finish();
    };

    overlay.hidden = false;
}

// Ficha de Jugador: pantalla completa (pages/player/), no modal.
// navigateToPlayerDetail() la abre desde cualquier carta de Jugadores/
// F5/F11; el "volver atrás" es el propio historial del navegador. El
// contexto (qué acción contextual mostrar, y cualquier estado que la
// pantalla de origen necesite recuperar intacto — ej. el modo edición
// del Quinteto) viaja en sessionStorage porque la navegación es un
// cambio de página real, no se puede pasar por closures de JS.
const PLAYER_DETAIL_RETURN_KEY = "bl_player_detail_return";

// actionMeta: { actionLabel, actionType: "swapModal"|"slotPicker", ...datos
// que esa acción necesite } o null si la ficha no debe mostrar botón.
// extraState: cualquier dato adicional que la pantalla de origen
// quiera recuperar al volver (ej. { editMode, pendingQuinteto }).
function navigateToPlayerDetail(characterId, actionMeta, extraState) {
    const context = Object.assign({ actionMeta: actionMeta || null, triggerAction: false }, extraState || {});
    sessionStorage.setItem(PLAYER_DETAIL_RETURN_KEY, JSON.stringify(context));
    window.location.href = resolveAssetPath(`pages/player/index.html?id=${encodeURIComponent(characterId)}`);
}

// Se llama UNA VEZ, al volver a una pantalla de origen (en pageshow,
// no solo DOMContentLoaded — así funciona también si el navegador
// restaura la página desde la caché de "atrás" sin re-ejecutar los
// scripts). Consume el contexto (lo borra) para no reaplicarlo en una
// recarga posterior no relacionada.
function consumePlayerDetailReturnContext() {
    const raw = sessionStorage.getItem(PLAYER_DETAIL_RETURN_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(PLAYER_DETAIL_RETURN_KEY);
    try {
        return JSON.parse(raw);
    } catch (e) {
        return null;
    }
}

// --- Mantener pulsada una carta 1s -> abre la Ficha completa ---
//
// Solo para VER (stats + Habilidades Pasivas) sin tocar nada -- por eso
// navega a la Ficha con actionMeta=null (sin botón de acción
// contextual), a diferencia del click normal de la carta, que sigue
// intacto y sigue haciendo lo que le toque a cada sitio (abrir el
// selector de hueco en una carta ya puesta, añadir al Quinteto desde la
// Colección...). Esto solo intercepta el click que seguiría a una
// pulsación larga para que no dispare TAMBIÉN la acción normal.
const LONG_PRESS_DURATION_MS = 1000;
const LONG_PRESS_MOVE_TOLERANCE_PX = 28;

function attachLongPressPreview(element, character) {
    let timer = null;
    let startX = 0;
    let startY = 0;
    let firedLongPress = false;

    function clear() {
        if (timer) {
            clearTimeout(timer);
            timer = null;
        }
    }

    function start(x, y) {
        startX = x;
        startY = y;
        firedLongPress = false;
        clear();
        timer = setTimeout(() => {
            timer = null;
            firedLongPress = true;
            if (character.trained) openTrainedPreview(character.trained.uid);
            else navigateToPlayerDetail(character.id, null);
        }, LONG_PRESS_DURATION_MS);
    }

    function move(x, y) {
        if (!timer) return;
        if (Math.abs(x - startX) > LONG_PRESS_MOVE_TOLERANCE_PX || Math.abs(y - startY) > LONG_PRESS_MOVE_TOLERANCE_PX) clear();
    }

    // El bloqueo del menú nativo de pulsación larga de iOS/Android
    // (Compartir/Guardar imagen/Copiar, selección de texto, "Peek" de
    // Safari) se hace por CSS (-webkit-touch-callout/-webkit-user-select
    // en .player-card, ver formation.css/formation11.css/team.css) y no
    // aquí con preventDefault -- así el scroll normal de la lista sigue
    // funcionando si el toque empieza sobre una carta.
    element.addEventListener("touchstart", (event) => {
        const touch = event.touches[0];
        start(touch.clientX, touch.clientY);
    }, { passive: true });
    element.addEventListener("touchmove", (event) => {
        const touch = event.touches[0];
        move(touch.clientX, touch.clientY);
    }, { passive: true });
    element.addEventListener("touchend", clear);
    element.addEventListener("touchcancel", clear);
    element.addEventListener("contextmenu", (event) => event.preventDefault());

    element.addEventListener("mousedown", (event) => start(event.clientX, event.clientY));
    element.addEventListener("mousemove", (event) => move(event.clientX, event.clientY));
    element.addEventListener("mouseup", clear);
    element.addEventListener("mouseleave", clear);

    element.addEventListener("click", (event) => {
        if (!firedLongPress) return;
        firedLongPress = false;
        event.preventDefault();
        event.stopImmediatePropagation();
    });
}

// Formaciones 5v5: notación DEF-MED-DEL para los 4 jugadores de campo,
// el portero (POR) siempre es 1 y está implícito. Cada formación suma
// siempre exactamente 5 (4 + 1 POR). Compartidas entre F5
// (formation.js), el selector de alineación de Desafíos
// (challenges/map.js) y la pantalla previa al partido en 5v5
// (pages/match/match.js) para que las tres ofrezcan siempre
// exactamente las mismas opciones.
const FORMATIONS_5V5 = {
    "2-1-1": { label: "2-1-1", DEF: 2, MED: 1, DEL: 1 },
    "1-2-1": { label: "1-2-1", DEF: 1, MED: 2, DEL: 1 },
    "1-1-2": { label: "1-1-2", DEF: 1, MED: 1, DEL: 2 },
};
const FORMATION_5V5_DEFAULT = "2-1-1";

// Qué formación 5v5 está seleccionada ahora mismo (F5 y la pantalla
// previa al partido en 5v5 comparten esta misma preferencia — no hay
// una "formación de partido" aparte, es la misma que se ve en F5).
const FORMATION_5V5_SELECTION_KEY = "bl_formation_5v5_selected";

function getFormation5v5Key() {
    const stored = localStorage.getItem(FORMATION_5V5_SELECTION_KEY);
    return FORMATIONS_5V5[stored] ? stored : FORMATION_5V5_DEFAULT;
}

function setFormation5v5Key(key) {
    localStorage.setItem(FORMATION_5V5_SELECTION_KEY, key);
}

// Formaciones 11v11 clásicas: notación DEF-MED-DEL para los 10
// jugadores de campo, el portero (POR) siempre es 1 e implícito.
// Compartidas entre F11 (formation11.js) y la pantalla previa al
// partido en 11v11 (pages/match/match.js).
const FORMATIONS_11V11 = {
    "4-3-3": { label: "4-3-3", DEF: 4, MED: 3, DEL: 3 },
    "4-4-2": { label: "4-4-2", DEF: 4, MED: 4, DEL: 2 },
    "3-5-2": { label: "3-5-2", DEF: 3, MED: 5, DEL: 2 },
};

// Once Principal (11 VS 11): UNA sola alineación de 11 slots,
// compartida entre TODAS las formaciones — igual que el Quinteto
// Principal de 5v5. Antes se guardaba un roster de 11 separado POR
// FORMACIÓN (bl_once_principal = { "4-3-3": [...], "4-4-2": [...] }),
// lo que hacía que cambiar a una formación todavía no configurada
// mostrara la plantilla vacía (parecía "borrarse" a los jugadores).
// Con un único array, renderFormation() en formation11.js redistribuye
// a los mismos jugadores en las filas de la nueva formación emparejando
// por su puesto real (mismo patrón que ya usa F5 en formation.js), sin
// perder a nadie.
const ONCE_KEY = "bl_once_principal";
const ONCE_SIZE = 11;

// Qué formación 11 VS 11 está seleccionada ahora mismo.
const FORMATION_11V11_SELECTION_KEY = "bl_formation_11v11_selected";
const FORMATION_11V11_DEFAULT = "4-3-3";

function getFormation11v11Key() {
    const stored = localStorage.getItem(FORMATION_11V11_SELECTION_KEY);
    return FORMATIONS_11V11[stored] ? stored : FORMATION_11V11_DEFAULT;
}

function setFormation11v11Key(key) {
    localStorage.setItem(FORMATION_11V11_SELECTION_KEY, key);
}

// Migración desde el formato anterior (un objeto por formación): toma
// como plantilla inicial la de la formación que estuviera seleccionada
// en ese momento y descarta el resto, para no perder de golpe todo lo
// ya configurado.
function migrateOnceDataIfNeeded() {
    let stored;
    try {
        stored = JSON.parse(localStorage.getItem(ONCE_KEY));
    } catch (e) {
        return;
    }
    if (!stored || Array.isArray(stored) || typeof stored !== "object") return;
    const selectedFormation = localStorage.getItem(FORMATION_11V11_SELECTION_KEY) || FORMATION_11V11_DEFAULT;
    const seed = Array.isArray(stored[selectedFormation]) ? stored[selectedFormation] : [];
    localStorage.setItem(ONCE_KEY, JSON.stringify(seed));
}

function getOnce() {
    migrateOnceDataIfNeeded();
    let stored;
    try {
        stored = JSON.parse(localStorage.getItem(ONCE_KEY));
    } catch (e) {
        stored = null;
    }
    if (!Array.isArray(stored)) stored = [];
    const normalized = stored
        .slice(0, ONCE_SIZE)
        .map((id) => (typeof id === "string" && id ? id : null));
    while (normalized.length < ONCE_SIZE) normalized.push(null);
    return normalized;
}

function setOnceSlot(slotIndex, characterId) {
    const once = getOnce();
    once[slotIndex] = characterId;
    localStorage.setItem(ONCE_KEY, JSON.stringify(once));
}

// Cada página define window.BL_ASSET_BASE (antes de cargar este script)
// con la ruta relativa hasta la raíz del proyecto, para que las rutas de
// assets funcionen tanto en el servidor local como abriendo el HTML
// directamente como archivo (donde una ruta absoluta "/assets/..." no
// resuelve a la raíz del proyecto, sino a la raíz del disco).
function resolveAssetPath(path) {
    return (window.BL_ASSET_BASE || "") + path;
}

// Las tarjetas pequeñas (Colección, Quinteto, F5/F11, previa al
// partido) usan una versión recortada de cada foto (mismo archivo,
// sufijo "-thumb", generada aparte SIN tocar el original) para que el
// personaje ocupe siempre la misma proporción del cuadro — la foto
// completa (sin recortar) se sigue usando tal cual en la Home y en la
// Ficha de Jugador, donde se ve a cuerpo entero.
// Ilustraciones de acción (cuerpo entero en movimiento, cuadradas): las
// pantallas grandes las encuadran enteras en vez de recortarlas.
function isActionArt(path) {
    return /-accion(-thumb)?\.webp$/.test(path || "");
}

// Referencia fija para igualar el encuadre de las miniaturas del selector
// de la Home: un retrato de frente, no una pose de acción.
const FRAMING_REFERENCE_SPRITE = "assets/characters/sprites/Z/isagi-sprite.webp";

function getCharacterThumbSprite(character) {
    if (!character.sprite) return character.sprite;
    return character.sprite.replace(/\.webp$/, "-thumb.webp");
}

function getHomeCharacterId() {
    const stored = localStorage.getItem(HOME_CHARACTER_KEY);
    return CHARACTER_ROSTER.some((c) => c.id === stored) ? stored : HOME_CHARACTER_DEFAULT;
}

function setHomeCharacterId(id) {
    if (!CHARACTER_ROSTER.some((c) => c.id === id)) return;
    localStorage.setItem(HOME_CHARACTER_KEY, id);
}

function getHomeCharacter() {
    const id = getHomeCharacterId();
    return CHARACTER_ROSTER.find((c) => c.id === id) || CHARACTER_ROSTER[0];
}

function resetProgress() {
    Object.keys(localStorage)
        .filter((key) => key.startsWith("bl_"))
        .forEach((key) => localStorage.removeItem(key));
}

// Diamantes: única moneda del gacha. Saldo inicial 2.500 — el mismo
// número que ya se veía (a mano, sin lógica real detrás) en el
// contador decorativo de la Home.
const DIAMONDS_KEY = "bl_diamonds";
const DIAMONDS_STARTING_BALANCE = 0;

function getDiamonds() {
    const stored = localStorage.getItem(DIAMONDS_KEY);
    return stored === null ? DIAMONDS_STARTING_BALANCE : parseInt(stored, 10) || 0;
}

function setDiamonds(amount) {
    localStorage.setItem(DIAMONDS_KEY, String(Math.max(0, amount)));
}

function spendDiamonds(amount) {
    const current = getDiamonds();
    if (current < amount) return false;
    setDiamonds(current - amount);
    return true;
}

// Pity del gacha: tiradas consecutivas sin sacar un ★3. Se resetea a 0
// en cuanto sale uno; al llegar a PITY_THRESHOLD, la siguiente tirada
// garantiza un ★3.
const PITY_KEY = "bl_gacha_pity";
const PITY_THRESHOLD = 60;

function getPityCount() {
    const stored = localStorage.getItem(PITY_KEY);
    return stored === null ? 0 : parseInt(stored, 10) || 0;
}

function setPityCount(count) {
    localStorage.setItem(PITY_KEY, String(Math.max(0, count)));
}

// Puntos de Reclutamiento: moneda de intercambio del Gacha, aparte del
// pity — se ganan con CUALQUIER tirada (x1 = 1, x10 = 10) y nunca se
// resetean solos (a diferencia del pity, que vuelve a 0 al sacar un
// ★3). Se cambian por personajes ★3 concretos en la Tienda de Puntos.
const RECRUIT_POINTS_KEY = "bl_recruit_points";
const RECRUIT_POINTS_REDEEM_COST = 50;

function getRecruitPoints() {
    const stored = localStorage.getItem(RECRUIT_POINTS_KEY);
    return stored === null ? 0 : parseInt(stored, 10) || 0;
}

function addRecruitPoints(amount) {
    localStorage.setItem(RECRUIT_POINTS_KEY, String(getRecruitPoints() + amount));
}

function spendRecruitPoints(amount) {
    const current = getRecruitPoints();
    if (current < amount) return false;
    localStorage.setItem(RECRUIT_POINTS_KEY, String(current - amount));
    return true;
}

// Combustible de Ego: recurso que se gasta al subir de nivel a un
// miembro del Quinteto Principal (no es por personaje, es un saldo
// único del jugador, como los diamantes). Coste de cada subida = nivel
// actual × 10.
const EGO_FUEL_KEY = "bl_ego_fuel";
const EGO_FUEL_STARTING_BALANCE = 0;

function getEgoFuel() {
    const stored = localStorage.getItem(EGO_FUEL_KEY);
    return stored === null ? EGO_FUEL_STARTING_BALANCE : parseInt(stored, 10) || 0;
}

function setEgoFuel(amount) {
    localStorage.setItem(EGO_FUEL_KEY, String(Math.max(0, amount)));
}

function spendEgoFuel(amount) {
    const current = getEgoFuel();
    if (current < amount) return false;
    setEgoFuel(current - amount);
    return true;
}

// El nivel se sube solo con monedas, igual para todos.
const LEVEL_MAX = 100;

function getLevelUpCost(level) {
    return level * 10;
}

// Puede subir de Nivel cualquier jugador conseguido que no esté en su
// tope y para el que lleguen las Monedas.
function canCharacterLevelUp(character) {
    if (!isCharacterUnlocked(character)) return false;
    const level = getCharacterLevel(character.id);
    if (level >= LEVEL_MAX) return false;
    return getEgoFuel() >= getLevelUpCost(level);
}

// Aviso para las cartas del roster: un titular de F5 que puede subir.
function hasCharacterUpgradeAvailable(character) {
    return isInQuinteto(character.id) && canCharacterLevelUp(character);
}

// Personajes desbloqueados por el jugador vía gacha, además de los que
// characters-data.js ya trae marcados unlocked:true de fábrica. Se
// guardan aparte (en vez de mutar characters-data.js, que es código
// fuente estático) y isCharacterUnlocked() combina ambas fuentes —
// cualquier pantalla que necesite saber si un personaje está
// desbloqueado debe usar esta función, no leer character.unlocked
// directamente.
const UNLOCKED_OVERRIDE_KEY = "bl_unlocked_characters";

function getUnlockedOverrides() {
    try {
        const parsed = JSON.parse(localStorage.getItem(UNLOCKED_OVERRIDE_KEY));
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function unlockCharacter(characterId) {
    const overrides = getUnlockedOverrides();
    if (!overrides.includes(characterId)) {
        overrides.push(characterId);
        localStorage.setItem(UNLOCKED_OVERRIDE_KEY, JSON.stringify(overrides));
    }
}

function isCharacterUnlocked(character) {
    return character.unlocked || getUnlockedOverrides().includes(character.id);
}

const PLAYER_NAME_FONT_MIN_PX = 14;
const PLAYER_NAME_FONT_MAX_PX = 40;
const PLAYER_NAME_FILL_RATIO = 0.7;
const PLAYER_NAME_HEIGHT_FILL_RATIO = 0.55;

let playerNameMeasureCanvas = null;

function measureTextWidth(text, fontSizePx) {
    if (!playerNameMeasureCanvas) {
        playerNameMeasureCanvas = document.createElement("canvas");
    }
    const ctx = playerNameMeasureCanvas.getContext("2d");
    ctx.font = `700 ${fontSizePx}px sans-serif`;
    return ctx.measureText(text).width;
}

function computeFitFontSize(text, boxWidthPx, boxHeightPx) {
    const referenceSize = 16;
    const measured = measureTextWidth(text || " ", referenceSize);
    const scale = (boxWidthPx * PLAYER_NAME_FILL_RATIO) / measured;
    const widthFitSize = referenceSize * scale;
    const heightCap = boxHeightPx * PLAYER_NAME_HEIGHT_FILL_RATIO;
    const maxSize = Math.min(PLAYER_NAME_FONT_MAX_PX, heightCap);
    return Math.max(PLAYER_NAME_FONT_MIN_PX, Math.min(maxSize, widthFitSize));
}

// Crea un editor de nombre "click para editar" reutilizable. getBoxSize
// debe devolver el { width, height } en px del hueco disponible para el
// texto, para que el tamaño de fuente se ajuste a ese hueco concreto
// (la pastilla de la Home y el campo del Menú tienen huecos distintos).
function createPlayerNameEditor({ display, input, getBoxSize }) {
    if (!display || !input) return;

    function applyFit(el, text) {
        const box = getBoxSize();
        el.style.fontSize = computeFitFontSize(text, box.width, box.height) + "px";
    }

    function refreshDisplay() {
        const name = getPlayerName();
        display.textContent = name;
        applyFit(display, name);
    }

    refreshDisplay();

    function enterEditMode() {
        const name = getPlayerName();
        input.value = name;
        applyFit(input, name);
        display.hidden = true;
        input.hidden = false;
        input.focus();
        input.select();
    }

    function exitEditMode(save) {
        if (save) {
            setPlayerName(input.value);
            refreshDisplay();
        }
        input.hidden = true;
        display.hidden = false;
    }

    display.addEventListener("click", enterEditMode);

    input.addEventListener("input", () => {
        applyFit(input, input.value);
    });

    input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            exitEditMode(true);
        } else if (event.key === "Escape") {
            exitEditMode(false);
        }
    });

    input.addEventListener("blur", () => exitEditMode(true));
}

// La Home solo MUESTRA el nombre (solo lectura) — el nombre se edita
// exclusivamente desde Menú > Personalizar nombre. Como cada pantalla
// vuelve a leer getPlayerName() al cargar, un cambio hecho en Menú ya
// se refleja aquí sin más: solo cambia dónde se puede editar.
function initHomePlayerNameDisplay() {
    const display = document.getElementById("player-name-display");
    const container = document.getElementById("brand-badge");
    if (!display || !container) return;

    display.textContent = getPlayerName();
}

// Mide, sobre un <img> ya cargado, en qué fracción de su altura (0-1)
// empieza el contenido visible (primer píxel no transparente), escaneando
// de arriba a abajo. Misma técnica de escaneo alfa usada para medir los
// iconos del menú inferior.
function measureContentTopFraction(img) {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const alphaThreshold = 15;
    let data;
    try {
        data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    } catch (e) {
        return 0;
    }
    for (let y = 0; y < canvas.height; y += 2) {
        for (let x = 0; x < canvas.width; x += 4) {
            if (data[(y * canvas.width + x) * 4 + 3] > alphaThreshold) {
                return y / canvas.height;
            }
        }
    }
    return 0;
}

// Mide qué fracción del alto de la miniatura queda como margen vacío
// por encima del personaje cuando esta imagen se muestra "tal cual"
// (object-position:top, sin ajustar). Se usa la primera imagen del
// roster como referencia: su encuadre no se toca nunca.
function measureReferenceMarginFraction(img) {
    return new Promise((resolve) => {
        function compute() {
            const aspect = img.naturalHeight / img.naturalWidth;
            resolve(measureContentTopFraction(img) * aspect);
        }
        if (img.complete && img.naturalWidth > 0) {
            compute();
        } else {
            img.addEventListener("load", compute, { once: true });
        }
    });
}

// Ajusta object-position de una miniatura recortada (object-fit:cover)
// para que el margen visible por encima del personaje coincida con el
// de la imagen de referencia (referenceMarginFraction), en vez de
// recortar a margen cero. Así los personajes con menos aire "de
// fábrica" en su sprite (p.ej. porque el dibujo llega hasta el borde
// superior del lienzo) quedan igual de encuadrados que el de
// referencia, sin tocar el encuadre de este último.
function alignThumbToReferenceMargin(img, referenceMarginFraction) {
    function applyPosition() {
        const aspect = img.naturalHeight / img.naturalWidth;
        if (aspect <= 1) return; // la fórmula asume una fuente más alta que ancha
        const contentTopFraction = measureContentTopFraction(img);
        const positionY = ((referenceMarginFraction - contentTopFraction * aspect) / (1 - aspect)) * 100;
        img.style.objectPosition = `center ${positionY}%`;
    }
    if (img.complete && img.naturalWidth > 0) {
        applyPosition();
    } else {
        img.addEventListener("load", applyPosition, { once: true });
    }
}

// Mide, sobre un <img> ya cargado, el rectángulo (0-1) que ocupa el
// contenido visible (píxeles no transparentes) dentro de su lienzo.
function measureContentBounds(img) {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const alphaThreshold = 15;
    let data;
    try {
        data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    } catch (e) {
        return { left: 0, right: 1, top: 0, bottom: 1 };
    }
    let minX = canvas.width;
    let maxX = 0;
    let minY = canvas.height;
    let maxY = 0;
    for (let y = 0; y < canvas.height; y += 2) {
        for (let x = 0; x < canvas.width; x += 2) {
            if (data[(y * canvas.width + x) * 4 + 3] > alphaThreshold) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    if (maxX < minX || maxY < minY) return { left: 0, right: 1, top: 0, bottom: 1 };
    return {
        left: minX / canvas.width,
        right: maxX / canvas.width,
        top: minY / canvas.height,
        bottom: maxY / canvas.height,
    };
}

// Mide qué fracción del ancho de su lienzo ocupa el personaje de
// referencia (el primero del roster). Usado por alignRealSpriteThumbs
// para igualar el "plano" de las miniaturas pequeñas entre personajes.
function measureReferenceContentWidthFraction() {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const bounds = measureContentBounds(img);
            resolve(bounds.right - bounds.left);
        };
        img.onerror = () => resolve(null);
        img.src = resolveAssetPath(FRAMING_REFERENCE_SPRITE);
    });
}

// Hace zoom (object-fit:cover) sobre el personaje que ocupa menos
// ancho de su propio lienzo que el de referencia, para que todos se
// vean con el mismo "plano" dentro de la carta.
function applyThumbWidthScale(img, referenceContentWidthFraction) {
    function apply() {
        const bounds = measureContentBounds(img);
        const widthFraction = bounds.right - bounds.left;
        if (!widthFraction) return;
        const scale = referenceContentWidthFraction / widthFraction;
        img.style.transform = `scale(${scale})`;
    }
    if (img.complete && img.naturalWidth > 0) {
        apply();
    } else {
        img.addEventListener("load", apply, { once: true });
    }
}

// Aplica a todas las miniaturas con sprite real que coincidan con el
// selector dado el mismo encuadre (margen superior + ancho aparente)
// que el personaje de referencia (CHARACTER_ROSTER[0]) — para que el
// "plano" sea igual en cualquier carta pequeña (Jugadores, F5, F11),
// sea cual sea el personaje. Los placeholders no se tocan: al ser
// siempre el mismo archivo, ya son consistentes entre sí.
function alignRealSpriteThumbs(selector) {
    const targets = [...document.querySelectorAll(selector)];
    if (!targets.length) return;
    const referenceImg = new Image();
    referenceImg.onload = () => {
        measureReferenceMarginFraction(referenceImg).then((referenceMarginFraction) => {
            targets.forEach((img) => alignThumbToReferenceMargin(img, referenceMarginFraction));
        });
    };
    referenceImg.src = resolveAssetPath(FRAMING_REFERENCE_SPRITE);

    measureReferenceContentWidthFraction().then((referenceContentWidthFraction) => {
        if (!referenceContentWidthFraction) return;
        targets.forEach((img) => applyThumbWidthScale(img, referenceContentWidthFraction));
    });
}

// CHARACTER_ROSTER (usado por la Home) no trae alturaCm propio — se
// cruza por la ruta del sprite con CHARACTERS_DATA, el único dato que
// comparten literalmente ambos roster (mismo patrón que
// isHomeCharacterUnlocked en menu.js).
function getCharacterHeightScale(character) {
    const match = CHARACTERS_DATA.find((c) => c.sprite === character.sprite);
    const alturaCm = (match && typeof match.alturaCm === "number") ? match.alturaCm : HOME_SPRITE_HEIGHT_DEFAULT_CM;
    const rawScale = alturaCm / HOME_SPRITE_HEIGHT_REFERENCE_CM;
    return Math.min(HOME_SPRITE_HEIGHT_SCALE_MAX, Math.max(HOME_SPRITE_HEIGHT_SCALE_MIN, rawScale));
}

// #isagi-sprite tiene ancho y alto FIJOS en CSS (object-fit:cover), así
// que cualquier sprite nuevo queda encuadrado de forma consistente sin
// necesidad de medir ni escalar nada: object-position decide qué parte
// del personaje se prioriza (por defecto la cabeza, arriba-centro) y
// el resto se recorta solo. Un personaje concreto puede sobrescribir
// ese encuadre por defecto añadiendo "homeImagePosition" a su entrada
// en CHARACTER_ROSTER (ej. "center 30%"), solo si de verdad hace falta.
// El escalado por altura se aplica sobre transform-origin:bottom center
// (ver style.css), así que crece/encoge desde los pies hacia arriba,
// como una diferencia de altura real.
function initHomeCharacterSprite() {
    const sprite = document.getElementById("isagi-sprite");
    if (!sprite) return;
    const character = getHomeCharacter();
    sprite.alt = character.name;
    sprite.src = resolveAssetPath(character.sprite);
    // Las poses de acción se ven enteras; los retratos, encuadrados.
    sprite.classList.toggle("is-wide", isActionArt(character.sprite));
    sprite.style.objectPosition = character.homeImagePosition || HOME_IMAGE_POSITION_DEFAULT;
    const heightScale = getCharacterHeightScale(character);
    sprite.style.transform = `translateX(calc(-50% + ${character.homeShift || "0px"})) scale(${heightScale})`;
}

// Reduce el font-size de un texto hasta que quepa en el ancho
// disponible de su propia caja, en vez de recortarlo (ellipsis) o
// dejar que se salga visualmente — pensado para contadores numéricos
// en pastillas de tamaño fijo, donde una cifra muy larga podría no
// caber al tamaño por defecto. Guarda el tamaño "base" la primera vez
// para partir siempre de ahí, no seguir encogiendo en llamadas
// sucesivas si el número luego se acorta.
function fitTextToWidth(el, minFontSizePx) {
    if (!el.dataset.baseFontSize) {
        el.dataset.baseFontSize = parseFloat(getComputedStyle(el).fontSize);
    }
    const baseFontSize = parseFloat(el.dataset.baseFontSize);
    const min = minFontSizePx || baseFontSize * 0.5;
    let fontSize = baseFontSize;
    el.style.fontSize = fontSize + "px";
    while (el.scrollWidth > el.clientWidth && fontSize > min) {
        fontSize -= 1;
        el.style.fontSize = fontSize + "px";
    }
}

// Pinta los saldos de diamantes y monedas en la barra de la Home. Como cada página vuelve a leer localStorage al
// cargar, volver a la Home tras gastar diamantes en el Gacha ya muestra
// el saldo actualizado sin nada más que hacer aquí.
function initHomeDiamondDisplay() {
    const display = document.getElementById("diamond-count-display");
    if (!display) return;
    display.textContent = getDiamonds().toLocaleString("es-ES");
    const coins = document.getElementById("coin-count-display");
    if (coins) coins.textContent = getEgoFuel().toLocaleString("es-ES");
}

// ===================================================================
// Misiones: modal superpuesto, disponible desde cualquier página que
// cargue main.js. "Diarias" se resetean solas cada día; "Normales" son
// permanentes (una vez reclamadas, quedan reclamadas para siempre). La
// pestaña "Evento" sigue siendo un placeholder a la espera de tener
// misiones de evento que poner ahí.
// ===================================================================

// Monedas extra que acompañan a cada misión reclamada.
const DAILY_MISSION_COINS = 1000;
const NORMAL_MISSION_COINS = 2000;

const MISSIONS_RESET_DATE_KEY = "bl_missions_reset_date";
const MISSIONS_PROGRESS_KEY = "bl_missions_progress";
const MISSIONS_CLAIMED_KEY = "bl_missions_claimed";

const DAILY_MISSIONS = [
    { id: "login", title: "Inicia sesión", target: 1, reward: 100 },
    { id: "levelUp", title: "Sube de nivel a 1 jugador", target: 1, reward: 100 },
    { id: "playMatch", title: "Juega 1 partido", target: 1, reward: 100 },
];

function getTodayDateString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Si la fecha guardada de "último reset" no es la de hoy, vacía
// progreso y reclamaciones de las diarias. No hace falta cron ni nada
// que corra en segundo plano: el primer acceso a misiones de un día
// nuevo dispara el reset solo, porque esta función se llama al
// principio de cualquier lectura o escritura de misiones.
function ensureDailyMissionsFresh() {
    const today = getTodayDateString();
    if (localStorage.getItem(MISSIONS_RESET_DATE_KEY) !== today) {
        localStorage.setItem(MISSIONS_RESET_DATE_KEY, today);
        localStorage.setItem(MISSIONS_PROGRESS_KEY, "{}");
        localStorage.setItem(MISSIONS_CLAIMED_KEY, "{}");
    }
}

function readMissionsState(key) {
    ensureDailyMissionsFresh();
    try {
        const parsed = JSON.parse(localStorage.getItem(key));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getMissionProgress(missionId) {
    return readMissionsState(MISSIONS_PROGRESS_KEY)[missionId] || 0;
}

function setMissionProgress(missionId, value) {
    const progress = readMissionsState(MISSIONS_PROGRESS_KEY);
    progress[missionId] = value;
    localStorage.setItem(MISSIONS_PROGRESS_KEY, JSON.stringify(progress));
}

function isMissionClaimed(missionId) {
    return !!readMissionsState(MISSIONS_CLAIMED_KEY)[missionId];
}

function isMissionComplete(mission) {
    return getMissionProgress(mission.id) >= mission.target;
}

// Reclama una misión diaria: sube su recompensa al saldo real de
// diamantes (mismo getDiamonds/setDiamonds que usa el Gacha) y la
// marca como reclamada. Devuelve false sin hacer nada si todavía no
// está completada o si ya se reclamó hoy, para que quien la llame no
// tenga que repetir esas comprobaciones.
function claimDailyMission(missionId) {
    const mission = DAILY_MISSIONS.find((m) => m.id === missionId);
    if (!mission || isMissionClaimed(missionId) || !isMissionComplete(mission)) return false;
    const claimed = readMissionsState(MISSIONS_CLAIMED_KEY);
    claimed[missionId] = true;
    localStorage.setItem(MISSIONS_CLAIMED_KEY, JSON.stringify(claimed));
    setDiamonds(getDiamonds() + mission.reward);
    setEgoFuel(getEgoFuel() + DAILY_MISSION_COINS);
    return true;
}

// La misión "Inicia sesión" se completa sola nada más abrir el juego
// ese día. main.js se carga en todas las páginas, así que basta con
// llamar esto una vez al arrancar cualquiera de ellas.
function registerDailyLogin() {
    if (getMissionProgress("login") < 1) {
        setMissionProgress("login", 1);
    }
}

// Misiones Normales: a diferencia de las Diarias, son PERMANENTES — no
// se resetean nunca (ensureDailyMissionsFresh no las toca en absoluto,
// usan sus propios keys aparte). Su progreso no se empuja a mano como
// el de las diarias: cada una trae su propia getProgress() que lo
// calcula al vuelo a partir del estado real del juego (contadores de
// por vida que se acumulan para siempre, o datos ya existentes como el
// roster desbloqueado o los mapas completados) — así nunca puede
// desincronizarse. Solo hace falta guardar qué misiones ya se han
// reclamado, en un key aparte del de las diarias para que no se borre.
const LIFETIME_MATCHES_KEY = "bl_lifetime_matches_played";
const LIFETIME_LEVELUPS_KEY = "bl_lifetime_levelups";
const LIFETIME_GOALS_KEY = "bl_lifetime_goals_scored";
const NORMAL_MISSIONS_CLAIMED_KEY = "bl_normal_missions_claimed";

function getLifetimeMatchesPlayed() {
    return parseInt(localStorage.getItem(LIFETIME_MATCHES_KEY), 10) || 0;
}

function incrementLifetimeMatchesPlayed() {
    localStorage.setItem(LIFETIME_MATCHES_KEY, String(getLifetimeMatchesPlayed() + 1));
}

function getLifetimeLevelUps() {
    return parseInt(localStorage.getItem(LIFETIME_LEVELUPS_KEY), 10) || 0;
}

function incrementLifetimeLevelUps() {
    localStorage.setItem(LIFETIME_LEVELUPS_KEY, String(getLifetimeLevelUps() + 1));
}

function getLifetimeGoalsScored() {
    return parseInt(localStorage.getItem(LIFETIME_GOALS_KEY), 10) || 0;
}

function addLifetimeGoalsScored(amount) {
    localStorage.setItem(LIFETIME_GOALS_KEY, String(getLifetimeGoalsScored() + amount));
}

// Genera una racha lineal de niveles cada `step` unidades desde `start`
// hasta `max` (incluido siempre como último nivel, aunque no caiga
// justo en un múltiplo de `step` — así el tope real del roster actual
// nunca queda fuera de la racha). Mismo premio en diamantes en TODOS
// los niveles de la racha, sin progresión.
function buildLinearTiers(start, step, max, reward) {
    const tiers = [];
    let target = start;
    while (target < max) {
        tiers.push({ target, reward });
        target += step;
    }
    tiers.push({ target: max, reward });
    return tiers;
}

// Rachas de misiones por niveles (p.ej. desbloquear 15, 20, 25... 55 y
// 59 jugadores) — en vez de mostrar todos los niveles como filas
// separadas, SOLO se muestra el nivel actual (el primero sin reclamar)
// en una única fila; al reclamarlo, la fila pasa sola al siguiente
// nivel de la racha en el próximo render (ver
// getCurrentGroupTier/buildGroupMissionEntry más abajo). Así la lista
// no crece con el número de niveles, aunque la racha tenga muchos.
// getTiers es una función (no un array fijo) porque Desbloquea/
// Copias dependen de CHARACTERS_DATA, que characters-data.js
// carga DESPUÉS de main.js — evaluarlo aquí mismo, al construir este
// array, rompería con "CHARACTERS_DATA is not defined".
const NORMAL_MISSION_GROUPS = [
    { idPrefix: "matchesPlayed", titleFn: (t) => `Juega ${t} partidos`, getProgress: () => getLifetimeMatchesPlayed(), getTiers: () => buildLinearTiers(5, 5, 5000, 200) },
    { idPrefix: "levelUps", titleFn: (t) => `Sube de nivel ${t} veces`, getProgress: () => getLifetimeLevelUps(), getTiers: () => buildLinearTiers(5, 5, 5000, 200) },
    { idPrefix: "goals", titleFn: (t) => `Marca ${t} goles`, getProgress: () => getLifetimeGoalsScored(), getTiers: () => buildLinearTiers(5, 5, 5000, 200) },
    // Máximo posible con el roster actual: CHARACTERS_DATA.length
    // jugadores (59 ahora mismo) — de 15 en 15... en pasos de 5 hasta
    // llegar justo a ese tope, aunque no sea múltiplo de 5 (59, no 60).
    { idPrefix: "unlock", titleFn: (t) => `Desbloquea ${t} jugadores`, getProgress: () => CHARACTERS_DATA.filter(isCharacterUnlocked).length, getTiers: () => buildLinearTiers(15, 5, CHARACTERS_DATA.length, 200) },
    // Máximo posible: cada uno de los CHARACTERS_DATA.length personajes
    // con COPIES_MAX copias repetidas.
    { idPrefix: "awakenings", titleFn: (t) => `Consigue ${t} copias repetidas`, getProgress: () => CHARACTERS_DATA.reduce((sum, c) => sum + getCharacterCopies(c.id), 0), getTiers: () => buildLinearTiers(5, 5, CHARACTERS_DATA.length * COPIES_MAX, 200) },
];

// totalMatches de Historia: solo los capítulos "de partidos" cuentan
// (la Introducción es narrativa, se lee, no se "completa" jugando).
// Fichajes/Desafíos/Historia se quedan como misión única ("complétalo
// del todo") en vez de por niveles — ya son metas pequeñas y acotadas
// (6 nodos, 8 mapas, 2 capítulos), no una racha larga como el resto.
const NORMAL_MISSIONS_SINGLE = [
    { id: "transfersAll", title: "Completa el Mapa de Fichajes", target: TRANSFER_NODES.length, reward: 200, getProgress: () => TRANSFER_NODES.filter(isTransferNodeCompleted).length },
    { id: "challengesAll", title: "Completa todos los mapas de Desafíos", target: CHALLENGE_MAPS.length, reward: 200, getProgress: () => CHALLENGE_MAPS.filter((m) => getChallengeProgress(m.key) >= CHALLENGE_MATCHES_PER_MAP).length },
    { id: "storyAll", title: "Completa la Historia", target: STORY_CHAPTERS.filter((c) => c.kind === "matches").length, reward: 200, getProgress: () => STORY_CHAPTERS.filter((c) => c.kind === "matches" && isStoryChapterFullyCompleted(c.key)).length },
];

// El nivel "actual" de una racha es el primero sin reclamar; si ya se
// reclamaron los 5, se queda mostrando el último (racha agotada, el
// botón de Reclamar simplemente no vuelve a activarse).
function getCurrentGroupTier(group) {
    const tiers = group.getTiers();
    return tiers.find((tier) => !isNormalMissionClaimed(`${group.idPrefix}${tier.target}`)) || tiers[tiers.length - 1];
}

function buildGroupMissionEntry(group) {
    const tier = getCurrentGroupTier(group);
    return {
        id: `${group.idPrefix}${tier.target}`,
        title: group.titleFn(tier.target),
        target: tier.target,
        reward: tier.reward,
        getProgress: group.getProgress,
    };
}

// Lista de Misiones Normales a mostrar AHORA MISMO: una fila por racha
// (su nivel actual) más las 3 fijas — se recalcula cada vez que se
// llama en vez de guardarse una sola vez, porque el nivel "actual" de
// cada racha cambia según lo que ya se haya reclamado.
function getNormalMissions() {
    return [...NORMAL_MISSION_GROUPS.map(buildGroupMissionEntry), ...NORMAL_MISSIONS_SINGLE];
}

function readNormalMissionsClaimed() {
    try {
        const parsed = JSON.parse(localStorage.getItem(NORMAL_MISSIONS_CLAIMED_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function isNormalMissionComplete(mission) {
    return mission.getProgress() >= mission.target;
}

function isNormalMissionClaimed(missionId) {
    return !!readNormalMissionsClaimed()[missionId];
}

function claimNormalMission(missionId) {
    const mission = getNormalMissions().find((m) => m.id === missionId);
    if (!mission || isNormalMissionClaimed(missionId) || !isNormalMissionComplete(mission)) return false;
    const claimed = readNormalMissionsClaimed();
    claimed[missionId] = true;
    localStorage.setItem(NORMAL_MISSIONS_CLAIMED_KEY, JSON.stringify(claimed));
    setDiamonds(getDiamonds() + mission.reward);
    setEgoFuel(getEgoFuel() + NORMAL_MISSION_COINS);
    return true;
}

// Evento todavía no tiene misiones reales (solo "Próximamente"), así
// que de momento esto mira Diarias + Normales.
function hasAnyClaimableMission() {
    const dailyClaimable = DAILY_MISSIONS.some((mission) => isMissionComplete(mission) && !isMissionClaimed(mission.id));
    const normalClaimable = getNormalMissions().some((mission) => isNormalMissionComplete(mission) && !isNormalMissionClaimed(mission.id));
    return dailyClaimable || normalClaimable;
}

let missionsActiveTab = "daily";

function buildMissionRowMarkup(mission) {
    const progress = getMissionProgress(mission.id);
    const complete = isMissionComplete(mission);
    const claimed = isMissionClaimed(mission.id);

    const actionHtml = claimed
        ? `<span class="mission-claimed-label">✓ Reclamada</span>`
        : `<button class="mission-claim-btn" type="button" data-mission="${mission.id}" data-kind="daily" ${complete ? "" : "disabled"}>Reclamar</button>`;

    return `
        <div class="mission-row${claimed ? " is-claimed" : ""}">
            <div class="mission-info">
                <span class="mission-title">${mission.title}</span>
                <span class="mission-progress">${progress}/${mission.target}</span>
            </div>
            <div class="mission-reward">
                <span class="mission-reward-amount"><span class="diamond-icon"><img src="${resolveAssetPath("assets/icons/diamond.svg")}" alt=""></span>${mission.reward} · <span class="diamond-icon"><img src="${resolveAssetPath("assets/icons/coin.svg")}" alt="monedas"></span>${DAILY_MISSION_COINS}</span>
                ${actionHtml}
            </div>
        </div>
    `;
}

// Misma marca que buildMissionRowMarkup (Diarias), pero leyendo el
// progreso de mission.getProgress() en vez de getMissionProgress(id) —
// las Normales no tienen un valor "empujado" a mano, se recalculan
// solas cada vez que se pintan.
function buildNormalMissionRowMarkup(mission) {
    const progress = Math.min(mission.target, mission.getProgress());
    const complete = isNormalMissionComplete(mission);
    const claimed = isNormalMissionClaimed(mission.id);

    const actionHtml = claimed
        ? `<span class="mission-claimed-label">✓ Reclamada</span>`
        : `<button class="mission-claim-btn" type="button" data-mission="${mission.id}" data-kind="normal" ${complete ? "" : "disabled"}>Reclamar</button>`;

    return `
        <div class="mission-row${claimed ? " is-claimed" : ""}">
            <div class="mission-info">
                <span class="mission-title">${mission.title}</span>
                <span class="mission-progress">${progress}/${mission.target}</span>
            </div>
            <div class="mission-reward">
                <span class="mission-reward-amount"><span class="diamond-icon"><img src="${resolveAssetPath("assets/icons/diamond.svg")}" alt=""></span>${mission.reward} · <span class="diamond-icon"><img src="${resolveAssetPath("assets/icons/coin.svg")}" alt="monedas"></span>${NORMAL_MISSION_COINS}</span>
                ${actionHtml}
            </div>
        </div>
    `;
}

function renderMissionsModal() {
    const overlay = document.getElementById("missions-overlay");
    if (!overlay) return;

    overlay.querySelectorAll(".missions-tab").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.tab === missionsActiveTab);
    });

    const body = overlay.querySelector("#missions-body");
    if (missionsActiveTab === "daily") {
        body.innerHTML = DAILY_MISSIONS.map(buildMissionRowMarkup).join("");
    } else if (missionsActiveTab === "normal") {
        body.innerHTML = getNormalMissions().map(buildNormalMissionRowMarkup).join("");
    } else {
        body.innerHTML = `<p class="missions-empty">Próximamente</p>`;
    }

    updateHomeMissionsIndicator();
}

// El icono de misiones de la Home SIEMPRE está visible (hace falta
// para poder abrir el menú en cualquier momento) — lo único que se
// muestra/oculta es el punto de notificación superpuesto, según haya
// o no algo reclamable ahora mismo. Se llama también desde
// renderMissionsModal() (páginas que no sean la Home no tienen
// #missions-notification-dot, así que ahí simplemente no hace nada).
function updateHomeMissionsIndicator() {
    const dot = document.getElementById("missions-notification-dot");
    if (!dot) return;
    dot.hidden = !hasAnyClaimableMission();
}

function ensureMissionsOverlay() {
    let overlay = document.getElementById("missions-overlay");
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = "missions-overlay";
    overlay.className = "missions-overlay";
    overlay.hidden = true;
    overlay.innerHTML = `
        <div class="missions-modal">
            <button class="missions-close" type="button" aria-label="Cerrar">×</button>
            <h2 class="missions-title">Misiones</h2>
            <div class="missions-tabs">
                <button class="missions-tab" type="button" data-tab="daily">Diarias</button>
                <button class="missions-tab" type="button" data-tab="normal">Normales</button>
                <button class="missions-tab" type="button" data-tab="event">Evento</button>
            </div>
            <div class="missions-body" id="missions-body"></div>
        </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closeMissionsModal();
    });
    overlay.querySelector(".missions-close").addEventListener("click", closeMissionsModal);
    overlay.querySelectorAll(".missions-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
            missionsActiveTab = btn.dataset.tab;
            renderMissionsModal();
        });
    });
    overlay.querySelector(".missions-body").addEventListener("click", (event) => {
        const btn = event.target.closest(".mission-claim-btn");
        if (!btn || btn.disabled) return;
        const claimFn = btn.dataset.kind === "normal" ? claimNormalMission : claimDailyMission;
        if (claimFn(btn.dataset.mission)) {
            renderMissionsModal();
            initHomeDiamondDisplay();
        }
    });

    return overlay;
}

function openMissionsModal() {
    const overlay = ensureMissionsOverlay();
    missionsActiveTab = "daily";
    renderMissionsModal();
    overlay.hidden = false;
}

function closeMissionsModal() {
    const overlay = document.getElementById("missions-overlay");
    if (overlay) overlay.hidden = true;
}

document.addEventListener("DOMContentLoaded", () => {
    initHomePlayerNameDisplay();
    initHomeDiamondDisplay();
    registerDailyLogin();
    updateHomeMissionsIndicator();

    // El progreso de las misiones casi siempre cambia en OTRA página
    // (subir de nivel, jugar un partido...), así que un solo cálculo al
    // cargar la Home no basta: se reevalúa cada pocos segundos mientras
    // la Home esté abierta, para que el icono aparezca/desaparezca solo
    // en cuanto el estado real cambie, sin quedarse fijo.
    setInterval(updateHomeMissionsIndicator, 2000);
});

// Si el navegador restaura la Home desde su caché de "atrás" (botón
// atrás/adelante), DOMContentLoaded no vuelve a dispararse — sin esto,
// el icono se quedaría con el estado de cuando se abandonó la página.
window.addEventListener("pageshow", updateHomeMissionsIndicator);

// Aviso de nueva versión disponible. Ir por el Service Worker
// ("controllerchange") no valía: ese evento SOLO salta si sw.js en sí
// cambia de bytes, y casi ningún cambio real (CSS/JS/HTML de las
// pantallas) toca ese archivo — en la práctica casi nunca disparaba.
// En su lugar, version.txt (un simple timestamp, un archivo suelto
// más en el repo) se descarga SIEMPRE fresco (cache:"no-store", sin
// pasar por el Service Worker ni la caché HTTP) al abrir cualquier
// página y de nuevo cada vez que se recupera el foco — si el valor ya
// no coincide con el que se leyó al cargar esta página, es que hay una
// versión nueva publicada. Recuerda actualizar version.txt en cada
// commit que cambie algo visible, si no este aviso no se entera.
(function initUpdateNotice() {
    const versionUrl = resolveAssetPath("version.txt");
    let initialVersion = null;

    function fetchVersion() {
        return fetch(versionUrl, { cache: "no-store" })
            .then((r) => (r.ok ? r.text() : null))
            .then((text) => (text ? text.trim() : null))
            .catch(() => null);
    }

    function showUpdateBanner() {
        if (document.getElementById("update-banner")) return;
        const banner = document.createElement("div");
        banner.id = "update-banner";
        banner.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;display:flex;align-items:center;gap:10px;background:#0d1424;border:1px solid #7fa8ff;border-radius:999px;padding:10px 10px 10px 16px;box-shadow:0 6px 20px rgba(0,0,0,0.5);font-family:sans-serif;max-width:92vw;";
        banner.innerHTML = `
            <span style="color:#fff;font-size:13px;font-weight:600;white-space:nowrap;">Hay una versión nueva</span>
            <button type="button" style="background:#7fa8ff;color:#0a0f1c;border:none;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;">Recargar</button>
        `;
        banner.querySelector("button").addEventListener("click", () => window.location.reload());
        document.body.appendChild(banner);
    }

    function checkForUpdate() {
        if (initialVersion === null) return;
        fetchVersion().then((current) => {
            if (current && current !== initialVersion) showUpdateBanner();
        });
    }

    fetchVersion().then((v) => {
        initialVersion = v;
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") checkForUpdate();
    });
    window.addEventListener("focus", checkForUpdate);
    setInterval(checkForUpdate, 60000);
})();
