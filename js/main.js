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
        sprite: "assets/characters/sprites/Z/isagi-sprite.webp",
        rarity: 5,
    },
    {
        id: "bachira",
        name: "Bachira Meguru",
        sprite: "assets/characters/sprites/Z/bachira-sprite.webp",
        rarity: 5,
    },
    {
        id: "kuon",
        name: "Wataru Kuon",
        sprite: "assets/characters/sprites/Z/kuon-sprite.webp",
        rarity: 1,
    },
    {
        id: "imamura",
        name: "Yudai Imamura",
        sprite: "assets/characters/sprites/Z/imamura-sprite.webp",
        rarity: 1,
    },
    {
        id: "kunigami",
        name: "Kunigami Rensuke",
        sprite: "assets/characters/sprites/Z/kunigami-sprite.webp",
        rarity: 3,
    },
    {
        id: "iemon",
        name: "Iemon Naoyuki",
        sprite: "assets/characters/sprites/Z/iemon-sprite.webp",
        rarity: 2,
    },
    {
        id: "naruhaya",
        name: "Asahi Naruhaya",
        sprite: "assets/characters/sprites/Z/naruhaya-sprite.webp",
        rarity: 1,
    },
    {
        id: "raichi",
        name: "Jingo Raichi",
        sprite: "assets/characters/sprites/Z/raichi-sprite.webp",
        rarity: 2,
    },
    {
        id: "igaguri",
        name: "Gurimu Igarashi",
        sprite: "assets/characters/sprites/Z/igaguri-sprite.webp",
        rarity: 2,
    },
    {
        id: "hijikata",
        name: "Kisaburo Hijikata",
        sprite: "assets/characters/sprites/V/hijikata-sprite.webp",
        rarity: 1,
    },
    {
        id: "shishiya",
        name: "Kei Shishiya",
        sprite: "assets/characters/sprites/W/shisiya-sprite.webp",
        rarity: 1,
    },
    {
        id: "eiyu",
        name: "Tsukoteru Eiyu",
        sprite: "assets/characters/sprites/X/eiyu-sprite.webp",
        rarity: 1,
    },
    {
        id: "atatame",
        name: "Masumi Atatame",
        sprite: "assets/characters/sprites/V/atatame-sprite.webp",
        rarity: 1,
    },
    {
        id: "amazora",
        name: "Yusei Amazora",
        sprite: "assets/characters/sprites/W/amazora-sprite.webp",
        rarity: 1,
    },
    {
        id: "barou",
        name: "Shoei Barou",
        sprite: "assets/characters/sprites/X/barou-sprite.webp",
        rarity: 3,
    },
    {
        id: "tokimitsu",
        name: "Aoshi Tokimitsu",
        sprite: "assets/characters/sprites/sin-equipo/tokimitsu-sprite.webp",
        rarity: 3,
    },
    {
        id: "sanga",
        name: "Rian Sanga",
        sprite: "assets/characters/sprites/X/sanga-sprite.webp",
        rarity: 1,
    },
    {
        id: "meiji",
        name: "Haato Meiji",
        sprite: "assets/characters/sprites/X/meji-sprite.webp",
        rarity: 1,
    },
    {
        id: "nerima",
        name: "Retsu Nerima",
        sprite: "assets/characters/sprites/V/nerima-sprite.webp",
        rarity: 1,
    },
    {
        id: "kira",
        name: "Kira Ryosuke",
        sprite: "assets/characters/sprites/sin-equipo/kira-sprite.webp",
        rarity: 2,
    },
    {
        id: "okawa",
        name: "Hibiki Ookawa",
        sprite: "assets/characters/sprites/Y/okawa-sprite.webp",
        rarity: 2,
    },
    {
        id: "reo",
        name: "Reo Mikage",
        sprite: "assets/characters/sprites/V/reo-sprite.webp",
        rarity: 3,
    },
    {
        id: "rin",
        name: "Rin Itoshi",
        sprite: "assets/characters/sprites/sin-equipo/rin-sprite.webp",
        rarity: 3,
    },
    {
        id: "zantetsu",
        name: "Zantetsu Tsurugi",
        sprite: "assets/characters/sprites/V/zantetsu-sprite.webp",
        rarity: 3,
    },
    {
        id: "niko",
        name: "Ikki Niko",
        sprite: "assets/characters/sprites/Y/niko-sprite.webp",
        rarity: 3,
    },
    {
        id: "keisuke",
        name: "Keisuke Wanima",
        sprite: "assets/characters/sprites/W/keisuke-sprite.webp",
        rarity: 2,
    },
    {
        id: "junichi",
        name: "Junichi Wanima",
        sprite: "assets/characters/sprites/W/junichi-sprite.webp",
        rarity: 2,
    },
    {
        id: "chigiri",
        name: "Chigiri Hyoma",
        sprite: "assets/characters/sprites/Z/chigiri-sprite.webp",
        rarity: 3,
    },
    {
        id: "nagi",
        name: "Nagi Seishiro",
        sprite: "assets/characters/sprites/V/nagi-sprite.webp",
        rarity: 3,
    },
    {
        id: "aryu",
        name: "Aryu Jyubei",
        sprite: "assets/characters/sprites/sin-equipo/aryu-sprite.webp",
        rarity: 3,
    },
    {
        id: "ebina",
        name: "Shuhei Ebina",
        sprite: "assets/characters/sprites/V/ebina-sprite.webp",
        rarity: 1,
    },
    {
        id: "nemoto",
        name: "Sota Nemoto",
        sprite: "assets/characters/sprites/V/nemoto-sprite.webp",
        rarity: 1,
    },
    {
        id: "daido",
        name: "Burai Daido",
        sprite: "assets/characters/sprites/X/daido-sprite.webp",
        rarity: 1,
    },
    {
        id: "gagamaru",
        name: "Gagamaru Gin",
        sprite: "assets/characters/sprites/Z/gagamaru-sprite.webp",
        rarity: 2,
    },
    {
        id: "midorikawa",
        name: "Hirakazu Midorikawa",
        sprite: "assets/characters/sprites/V/Midorikawa-sprite.webp",
        rarity: 1,
    },
    {
        id: "torikai",
        name: "Kanji Torikai",
        sprite: "assets/characters/sprites/V/torikai-sprite.webp",
        rarity: 1,
    },
    {
        id: "hohai",
        name: "Rikiya Hohai",
        sprite: "assets/characters/sprites/V/hohai-sprite.webp",
        rarity: 1,
    },
    {
        id: "fuwa",
        name: "Raito Fuwa",
        sprite: "assets/characters/sprites/W/fuwa-sprite.webp",
        rarity: 1,
    },
    {
        id: "mera",
        name: "Koki Mera",
        sprite: "assets/characters/sprites/W/mera-sprite.webp",
        rarity: 1,
    },
    {
        id: "tokita",
        name: "Kai Tokita",
        sprite: "assets/characters/sprites/W/tokita-sprite.webp",
        rarity: 1,
    },
    {
        id: "koshinaka",
        name: "Yujin Koshinaka",
        sprite: "assets/characters/sprites/W/koshinaka-sprite.webp",
        rarity: 1,
    },
    {
        id: "isezaki",
        name: "Takuma Isezaki",
        sprite: "assets/characters/sprites/W/isezaki-sprite.webp",
        rarity: 1,
    },
    {
        id: "jigen",
        name: "Noboru Jigen",
        sprite: "assets/characters/sprites/W/jigen-sprite.webp",
        rarity: 1,
    },
    {
        id: "munakata",
        name: "Hiromu Munakata",
        sprite: "assets/characters/sprites/W/munakata-sprite.webp",
        rarity: 1,
    },
    {
        id: "dokomo",
        name: "Yuza Dokomo",
        sprite: "assets/characters/sprites/X/dokomo-sprite.webp",
        rarity: 1,
    },
    {
        id: "banku",
        name: "Yawara Banku",
        sprite: "assets/characters/sprites/X/banku-sprite.webp",
        rarity: 1,
    },
    {
        id: "morinaga",
        name: "Daiya Morinaga",
        sprite: "assets/characters/sprites/X/morinaga-sprite.webp",
        rarity: 1,
    },
    {
        id: "ezaki",
        name: "Chihiro Ezaki",
        sprite: "assets/characters/sprites/X/ezaki-sprite.webp",
        rarity: 1,
    },
    {
        id: "otsuka",
        name: "Kosei Otsuka",
        sprite: "assets/characters/sprites/X/otsuka-sprite.webp",
        rarity: 1,
    },
    {
        id: "kora",
        name: "Buruto Kora",
        sprite: "assets/characters/sprites/X/kora-sprite.webp",
        rarity: 1,
    },
    {
        id: "ito",
        name: "Juraki Ito",
        sprite: "assets/characters/sprites/Y/ito-sprite.webp",
        rarity: 1,
    },
    {
        id: "suzuki",
        name: "Ashime Suzuki",
        sprite: "assets/characters/sprites/Y/zuzuki-sprite.webp",
        rarity: 1,
    },
    {
        id: "madoka",
        name: "Tobio Madoka",
        sprite: "assets/characters/sprites/Y/madoka-sprite.webp",
        rarity: 1,
    },
    {
        id: "konan",
        name: "Shinichi Konan",
        sprite: "assets/characters/sprites/Y/shinichi-sprite.webp",
        rarity: 1,
    },
    {
        id: "sato",
        name: "Iori Sato",
        sprite: "assets/characters/sprites/Y/sato-sprite.webp",
        rarity: 1,
    },
    {
        id: "kagura",
        name: "Soshi Kagura",
        sprite: "assets/characters/sprites/Y/kagura-sprite.webp",
        rarity: 1,
    },
    {
        id: "rokkaku",
        name: "Fuma Rokkaku",
        sprite: "assets/characters/sprites/Y/rokaku-sprite.webp",
        rarity: 1,
    },
    {
        id: "takeyama",
        name: "Mareto Takeyama",
        sprite: "assets/characters/sprites/Y/takeyama-sprite.webp",
        rarity: 1,
    },
    {
        id: "koshiba",
        name: "Hyuga Koshiba",
        sprite: "assets/characters/sprites/Y/koshiba-sprite.webp",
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
            total = Math.max(Math.min(getCopiesMax(character), awakening), TRANSFER_COPY_WINS.filter((w) => wins >= w).length);
        } else {
            const left = pieces[id] || 0;
            total = awakening + Math.floor(left / value);
            wildcards += left % value;
        }
        if (total > getCopiesMax(character)) wildcards += (total - getCopiesMax(character)) * value;
        if (total > 0) copies[id] = Math.min(getCopiesMax(character), total);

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

// Ninguna estadística pasa de 9999.
const STAT_MAX = 9999;

// Letra de cada estadística (y de la media de las 6): bandas de 1000.
// SS de 9000 a 9999, S de 8000 a 8999... y la G, la más baja, de 0 a 1999.
const TRAINED_RANKS = [["G", 0], ["F", 2000], ["E", 3000], ["D", 4000], ["C", 5000], ["B", 6000], ["A", 7000], ["S", 8000], ["SS", 9000]];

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

// Estadísticas base: las 6 que se entrenan. Cada personaje trae las
// suyas al nivel 1 (characters-data.js) y suben con el nivel. Son con
// las que empieza cada entrenamiento.
// La suma de las 6 base depende solo del nivel, da igual la rareza: unos
// 1505 en el Nv.1, 3325 en el Nv.65 y 5500 en el Nv.100 (curva que pasa
// por esos tres puntos). Cada jugador reparte esa suma a su manera.
const BASE_TOTAL_POINTS = [[1, 1505], [65, 3325], [100, 5500]];

function getBaseTotalAtLevel(level) {
    const [[x0, y0], [x1, y1], [x2, y2]] = BASE_TOTAL_POINTS;
    return y0 * ((level - x1) * (level - x2)) / ((x0 - x1) * (x0 - x2))
        + y1 * ((level - x0) * (level - x2)) / ((x1 - x0) * (x1 - x2))
        + y2 * ((level - x0) * (level - x1)) / ((x2 - x0) * (x2 - x1));
}

function getBaseStats(character, level) {
    const factor = getBaseTotalAtLevel(level) / BASE_TOTAL_POINTS[0][1];
    const shape = getCharacterShape(character);
    const six = {};
    TRAINED_STATS.forEach((s) => {
        six[s.key] = Math.min(STAT_MAX, Math.round(shape[s.key] * factor));
    });
    return six;
}

// Las 6 estadísticas base de un jugador al nivel 1. Se borraron los
// datos para volver a añadirlos desde cero: mientras un jugador no
// traiga "stats" en characters-data.js, todos valen lo mismo
// (provisional).
const PLACEHOLDER_BASE_STAT = 250;

function getCharacterShape(character) {
    if (character.stats) return character.stats;
    const shape = {};
    TRAINED_STATS.forEach((s) => {
        shape[s.key] = PLACEHOLDER_BASE_STAT;
    });
    return shape;
}

// Su tipo (estadística principal) y su segundo tipo: al entrenar son las
// que más rápido suben. Si no traen segundo tipo se usa el de su práctica.
const STAT_SECOND = { tiro: "fisico", tecnica: "velocidad", resistencia: "velocidad", velocidad: "resistencia", fisico: "resistencia", inteligencia: "tecnica" };
// Las tarjetas se llaman igual que la estadística que suben.
const STAT_PRACTICE_NAME = Object.fromEntries(TRAINED_STATS.map((s) => [s.key, s.label]));

// Ratio de crecimiento: el % de lo que sube cada estadística al entrenar.
// Cada jugador lo trae en "growth"; si no, 150 la principal, 125 la segunda
// y 100 el resto.
function getGrowthRatios(character) {
    const profile = getTrainingProfile(character);
    const ratios = {};
    TRAINED_STATS.forEach((s) => { ratios[s.key] = 100; });
    ratios[profile.main] = 150;
    ratios[profile.second] = 125;
    return Object.assign(ratios, character.growth || {});
}

function getTrainingProfile(character) {
    if (character.tipo) return { main: character.tipo, second: character.tipo2 || STAT_SECOND[character.tipo] };
    const shape = getCharacterShape(character);
    const keys = TRAINED_STATS.map((s) => s.key).sort((a, b) => shape[b] - shape[a]);
    return { main: keys[0], second: keys[1] };
}

// ---------------------------------------------------------------
// HABILIDADES DE ENTRENAMIENTO
// Cada jugador tiene 6, que se desbloquean al subir de nivel y solo
// valen cuando es el que entrenas. Salen de las "capacidades de práctica"
// de PWC que caben en nuestro juego:
//   stat      Aumento de una estadística en entrenamiento
//   practice  Aumento de su estadística en su práctica
//   all       Bonificación de entrenamiento (todas las estadísticas)
//   rest      Reducción de consumo de condición
//   recover   Recuperación de condición (al descansar)
//   match     Bonificación de partido (lo que sube al ganar)
// El reparto varía de un jugador a otro. Cada valor crece con el nivel del
// jugador: empieza en "min" al abrirse la habilidad y llega a "max" en el
// Nv.100 (por rareza: [1★, 2★, 3★]).
// ---------------------------------------------------------------
const SKILL_LEVELS = [1, 20, 40, 60, 80, 100];
const SKILL_GENERAL = ["all", "rest", "recover", "match"];
const SKILL_VALUES = {
    statMain: { min: [0.06, 0.08, 0.10], max: [0.15, 0.18, 0.20] },
    statOther: { min: [0.04, 0.06, 0.08], max: [0.10, 0.12, 0.15] },
    practice: { min: [0.12, 0.16, 0.20], max: [0.20, 0.25, 0.30] },
    all: { min: [0.02, 0.03, 0.04], max: [0.06, 0.08, 0.10] },
    rest: { min: [0.10, 0.15, 0.20], max: [0.25, 0.30, 0.40] },
    recover: { min: [0.10, 0.15, 0.20], max: [0.25, 0.30, 0.40] },
    match: { min: [0.05, 0.08, 0.10], max: [0.15, 0.20, 0.25] },
};

// El valor de una habilidad a un nivel: sube poco a poco desde que se abre.
function getSkillValue(values, rarity, unlockLevel, level) {
    const progress = unlockLevel >= LEVEL_MAX ? 0 : Math.max(0, Math.min(1, (level - unlockLevel) / (LEVEL_MAX - unlockLevel)));
    const min = values.min[rarity - 1];
    const max = values.max[rarity - 1];
    return Math.round((min + (max - min) * progress) * 100) / 100;
}

function getStatLabel(key) {
    return TRAINED_STATS.find((s) => s.key === key).label;
}

// Su lista de habilidades con el texto, el valor y si ya están abiertas.
function getTrainingSkills(character) {
    const profile = getTrainingProfile(character);
    const level = getCharacterLevel(character.id);
    const index = Math.max(0, CHARACTERS_DATA.indexOf(character));
    const others = TRAINED_STATS.map((s) => s.key).filter((k) => k !== profile.main && k !== profile.second);
    const plan = [
        { kind: "stat", stat: profile.main, values: SKILL_VALUES.statMain },
        { kind: "stat", stat: profile.second, values: SKILL_VALUES.statOther },
        { kind: SKILL_GENERAL[index % 4] },
        { kind: "practice", stat: profile.main },
        { kind: SKILL_GENERAL[(index + 2) % 4] },
        { kind: "stat", stat: others[index % others.length], values: SKILL_VALUES.statOther },
    ];
    const texts = {
        all: "Bonificación de entrenamiento",
        rest: "Reducción de consumo de condición",
        recover: "Recuperación de condición",
        match: "Bonificación de partidos",
    };
    return plan.map((slot, i) => {
        const values = slot.values || SKILL_VALUES[slot.kind];
        let text = texts[slot.kind];
        if (slot.kind === "stat") text = `Aumento de ${getStatLabel(slot.stat)} en entrenamiento`;
        if (slot.kind === "practice") text = `Aumento en la tarjeta de ${STAT_PRACTICE_NAME[slot.stat]}`;
        return {
            kind: slot.kind,
            stat: slot.stat || null,
            text,
            value: getSkillValue(values, character.rarity, SKILL_LEVELS[i], level),
            level: SKILL_LEVELS[i],
            unlocked: level >= SKILL_LEVELS[i],
        };
    });
}

// Cuánto más sube una estadística (en fracción) al entrenar `practiceStat`.
function getSkillGainBonus(character, statKey, practiceStat) {
    let bonus = 0;
    getTrainingSkills(character).forEach((skill) => {
        if (!skill.unlocked) return;
        if (skill.kind === "all") bonus += skill.value;
        else if (skill.kind === "stat" && statKey === skill.stat) bonus += skill.value;
        else if (skill.kind === "practice" && statKey === skill.stat && practiceStat === skill.stat) bonus += skill.value;
    });
    return bonus;
}

// Suma de las habilidades abiertas de un tipo (rest, recover o match).
function getSkillTotal(character, kind) {
    return getTrainingSkills(character)
        .filter((skill) => skill.kind === kind && skill.unlocked)
        .reduce((sum, skill) => sum + skill.value, 0);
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

function createTrainedEntry(character, six) {
    return {
        uid: `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        characterId: character.id,
        six,
        date: Date.now(),
    };
}

function addTrainedPlayer(character, six) {
    const list = getTrainedPlayers();
    const entry = createTrainedEntry(character, six);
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
            const entry = createTrainedEntry(character, getStatsAtRivalLevel(character, getCharacterLevel(characterId)));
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
            .tp-btn{display:block;width:100%;margin-top:10px;padding:11px;border-radius:11px;border:1px solid #2f8bff;background:#12294d;color:#fff;font-weight:800;font-size:14px;cursor:pointer;}
            .tp-btn.is-danger{border-color:#a14455;background:#3a1b24;color:#ffc2cc;}
        `;
        document.head.appendChild(style);
    }

    const { six, date } = member.trained;
    const sprite = member.sprite ? getCharacterThumbSprite(member) : PLAYER_DETAIL_PLACEHOLDER;
    const overlay = document.createElement("div");
    overlay.className = "tp-overlay";
    overlay.innerHTML = `
        <div class="tp-box">
            <div class="tp-head">
                <img src="${resolveAssetPath(sprite)}" alt="">
                <div>
                    <div class="tp-name">${member.name}</div>
                    <div class="tp-sub">${"★".repeat(member.rarity)} · ${new Date(date).toLocaleDateString("es-ES")}</div>
                    <div class="tp-sub">Poder <b>${getCharacterPower(member)}</b></div>
                </div>
                <span class="tp-rank">${getTrainedRank(getTrainedAverage(six))}</span>
            </div>
            <div class="tp-grid">
                ${TRAINED_STATS.map((s) => `<div class="tp-stat"><span>${s.label}</span><b>${six[s.key]}</b><i>${getTrainedRank(six[s.key])}</i></div>`).join("")}
            </div>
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
// APOYOS
// Los apoyos aparecen en las prácticas del entrenamiento y, si traen una
// tarjeta de esa práctica, la multiplican. El bono de apoyo inicial se
// borró para volver a diseñarlo desde cero (de momento vale 0).
// ===================================================================
// Tarjetas de práctica: "gold:fisico" (dorada, x3) o "black:tiro" (negra,
// x5). Cuando un jugador va de apoyo y aparece en la práctica de una de
// sus tarjetas, lo que sube esa práctica se multiplica.
const CARD_MULTIPLIER = { gold: 3, black: 5 };
// Símbolo y color de cada tipo (el que sale en las esquinas de los retratos).
const STAT_SVG_ICONS = {
    resistencia: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.7-9.6-9.3C1 8.6 2.9 5 6.4 5c2.2 0 3.7 1.2 5.6 3.4C13.900 6.200 15.400 5 17.600 5 21.100 5 23 8.600 21.600 11.700 19.500 16.300 12 21 12 21z"/></svg>',
    velocidad: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.500 1.800 4.200 13.600h6l-1.300 8.600 9.500-12.200h-6.200z"/></svg>',
    fisico: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="1.500" y="8" width="3" height="8" rx="1"/><rect x="4.500" y="5.500" width="3.500" height="13" rx="1.200"/><rect x="8" y="10.600" width="8" height="2.800"/><rect x="16" y="5.500" width="3.500" height="13" rx="1.200"/><rect x="19.500" y="8" width="3" height="8" rx="1"/></svg>',
    tecnica: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.500l9 6.600-3.400 10.600H6.400L3 9.100z"/></svg>',
    inteligencia: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.500l2.600 8 8 2.500-8 2.600L12 22.500l-2.600-7.900-8-2.600 8-2.500z"/></svg>',
    tiro: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><g transform="rotate(14 12 12) translate(24 0) scale(-1 1)"><path d="M3.500 5.500c0-.6.4-1 1-1h3c.6 0 1 .4 1 1v4.300c0 .6.3 1.100.8 1.300l4.200 1.900c.4.200.9.300 1.300.4l3.700.9c1.600.4 2.700 1.800 2.700 3.400v1.500c0 .6-.4 1-1 1H4.500c-.6 0-1-.4-1-1z"/><rect x="5" y="20" width="1.800" height="2.200" rx=".6"/><rect x="9" y="20" width="1.800" height="2.200" rx=".6"/><rect x="13" y="20" width="1.800" height="2.200" rx=".6"/><rect x="17" y="20" width="1.800" height="2.200" rx=".6"/></g></svg>',
};
const STAT_COLORS = { resistencia: "#ec4a6c", velocidad: "#4f93ff", fisico: "#f08a1c", tecnica: "#a855f7", inteligencia: "#14b886", tiro: "#e5231f" };

// El símbolo de tipo de un jugador (una chapa de color con su icono).
function buildTypeBadge(character, extraClass) {
    if (!character.tipo) return "";
    return `<span class="type-badge ${extraClass || ""}" style="--c:${STAT_COLORS[character.tipo]}" title="${getStatLabel(character.tipo)}">${STAT_SVG_ICONS[character.tipo]}</span>`;
}

// Como mucho 3 tarjetas, que se desbloquean con el nivel: la 1.ª siempre,
// la 2.ª en el Nv.65 y la 3.ª en el Nv.100 (en los de 3★ la 3.ª es la negra).
const CARD_UNLOCK_LEVELS = [1, 65, 100];

function getCharacterCards(character) {
    const level = getCharacterLevel(character.id);
    return (character.cards || []).map((text, index) => {
        const [color, stat] = text.split(":");
        const unlockLevel = CARD_UNLOCK_LEVELS[index];
        return { color, stat, multiplier: CARD_MULTIPLIER[color], unlockLevel, unlocked: level >= unlockLevel };
    });
}

// El color de su mejor tarjeta abierta para esa práctica ("black", "gold" o null).
function getSupportCardType(character, stat) {
    const cards = getCharacterCards(character).filter((card) => card.stat === stat && card.unlocked);
    if (!cards.length) return null;
    return cards.sort((a, b) => b.multiplier - a.multiplier)[0].color;
}

function getSupportStartBonus(character) {
    return { stat: getTrainingProfile(character).main, points: 0 };
}

// Los entrenados anteriores guardaban habilidades y estadísticas de
// partido; ahora solo cuentan sus 6.
function migrateToSixStats() {
    const list = getTrainedPlayers();
    if (!list.some((entry) => entry.match || entry.skills)) return;
    list.forEach((entry) => {
        delete entry.match;
        delete entry.skills;
    });
    saveTrainedPlayers(list);
    localStorage.removeItem("bl_equipped_techniques");
}

function migrateSave() {
    // Sin los datos de personajes (p. ej. la Home) se deja para la
    // siguiente página que sí los tenga.
    if (typeof CHARACTERS_DATA === "undefined") return;
    migrateToCharacterLevels();
    migrateToCopies();
    migrateToTrained();
    migrateToSixStats();
}

document.addEventListener("DOMContentLoaded", migrateSave);

// El "poder" es la suma de las 6 estadísticas.
function sumStats(stats) {
    return Object.values(stats).reduce((total, value) => total + value, 0);
}

// Copias repetidas: cada una se puede APLICAR en la ficha (da +10 niveles
// de tope de nivel y va dando estrellas poco a poco) y sigue contando
// como apoyo.
const CHARACTER_COPIES_KEY = "bl_character_copies";

// Las copias que sobran (a partir de la 6ª) se convierten en comodines,
// que se gastan en la Tienda de Intercambio (gacha.js) para dar una
// copia a cualquier otro jugador.
const WILDCARDS_KEY = "bl_exchange_essence";
const WILDCARD_VALUE_BY_RARITY = { 1: 1, 2: 2, 3: 25 };
const WILDCARD_COST_BY_RARITY = { 1: 5, 2: 10, 3: 50 };

// 30000 -> "30.000"; 100000 -> "100.000".
function formatThousands(value) {
    return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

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

// Devuelve false si ya estaba al máximo (las copias que hacen falta para
// todas sus estrellas, ver STAR_STEP_COSTS).
function addCharacterCopy(characterId) {
    const character = CHARACTERS_DATA.find((c) => c.id === characterId);
    const all = getAllCharacterCopies();
    const current = all[characterId] || 0;
    if (!character || current >= getCopiesMax(character)) return false;
    all[characterId] = current + 1;
    localStorage.setItem(CHARACTER_COPIES_KEY, JSON.stringify(all));
    return true;
}

// Estrellas: las del jugador al conseguirlo (su rareza, 1 a 3) y las
// extra, hasta 5 en total. Todos tienen 5 mejoras (STAR_STEP_COSTS) que
// se aplican en la ficha; cada una sube +10 niveles el tope de nivel (se
// empieza en el Nv.50 y con las 5 se llega al Nv.100) y entre todas
// reparten las estrellas que le faltan: las 5 ★ solo se completan con la
// última. Lo que cambia es cuántas copias repetidas pide cada mejora:
// cuanto más común es el jugador, más pide, porque sale más en el gacha.
// Las copias no se gastan: siguen dando su bono de apoyo. Las estrellas
// extra se pintan de otro color que las iniciales.
const STARS_MAX = 5;
const STAR_STEPS_KEY = "bl_star_steps";
const LEVEL_CAP_BASE = 50;
const LEVEL_CAP_PER_UPGRADE = 10;
// Copias que pide cada una de las 5 mejoras, en orden. La última pide una más.
const STAR_STEP_COSTS = { 3: [1, 1, 1, 1, 2], 2: [2, 2, 2, 2, 3], 1: [4, 4, 4, 4, 5] };

function getAllStarSteps() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STAR_STEPS_KEY));
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getStarCosts(character) {
    return STAR_STEP_COSTS[character.rarity] || [];
}

// Copias que puede llegar a tener: las de sus 5 mejoras.
function getCopiesMax(character) {
    return getStarCosts(character).reduce((sum, cost) => sum + cost, 0);
}

// Mejoras (de las 5) que ya ha aplicado.
function getStarSteps(character) {
    return Math.min(getStarCosts(character).length, getAllStarSteps()[character.id] || 0);
}

// Copias ya usadas en esas mejoras.
function getAppliedCopies(character) {
    return getStarCosts(character).slice(0, getStarSteps(character)).reduce((sum, cost) => sum + cost, 0);
}

// Copias que pide la siguiente mejora (0 si ya las tiene todas).
function getNextStarCost(character) {
    return getStarCosts(character)[getStarSteps(character)] || 0;
}

function getCharacterStars(character) {
    const room = Math.max(0, STARS_MAX - character.rarity);
    const extra = Math.floor(getStarSteps(character) * room / getStarCosts(character).length);
    return { base: character.rarity, extra, max: STARS_MAX };
}

// Tope de nivel con las mejoras que lleva: +10 por cada una.
function getLevelCapAtStep(character, step) {
    return Math.min(LEVEL_MAX, LEVEL_CAP_BASE + LEVEL_CAP_PER_UPGRADE * step);
}

// Hasta qué nivel puede subir ahora con monedas.
function getLevelCap(character) {
    return getLevelCapAtStep(character, getStarSteps(character));
}

function getNextLevelCap(character) {
    return getLevelCapAtStep(character, getStarSteps(character) + 1);
}

// Copias que tiene sin gastar todavía.
function getStarUpgradesAvailable(character) {
    if (!isCharacterUnlocked(character)) return 0;
    return Math.max(0, Math.min(getCharacterCopies(character.id), getCopiesMax(character)) - getAppliedCopies(character));
}

// ¿Tiene copias de sobra para la siguiente mejora?
function canApplyStarStep(character) {
    const cost = getNextStarCost(character);
    return cost > 0 && getStarUpgradesAvailable(character) >= cost;
}

// Aplica la siguiente mejora. Devuelve false si no le llegan las copias.
function applyStarUpgrade(character) {
    if (!canApplyStarStep(character)) return false;
    const all = getAllStarSteps();
    all[character.id] = getStarSteps(character) + 1;
    localStorage.setItem(STAR_STEPS_KEY, JSON.stringify(all));
    return true;
}

// HTML de las 5 casillas: iniciales (clase "on"), extra ("extra") y vacías.
function buildStarSlotsHtml(character) {
    const { base, extra, max } = getCharacterStars(character);
    let html = "";
    for (let i = 1; i <= max; i++) {
        const cls = i <= base ? ' class="on"' : (i <= base + extra ? ' class="extra"' : "");
        html += `<i${cls}>★</i>`;
    }
    return html;
}

// Casilla estilo PWC: solo la cara, un borde claro y una barra de
// 5 estrellas abajo: doradas las iniciales, azules las extra que
// ha mejorado y grises las que le faltan. El punto dorado avisa de que
// hay una mejora (de nivel o de estrella) por aplicar.
function buildTileStars(character) {
    return `<span class="tile-stars">${buildStarSlotsHtml(character)}</span>`;
}

function buildPlayerTileMarkup(character, spritePath, options) {
    const opts = options || {};
    return `
        <span class="tile-art">
            <img src="${resolveAssetPath(spritePath)}" alt="" data-real-sprite="${!!character.sprite}" draggable="false">
            ${opts.locked ? '<span class="tile-lock">🔒</span>' : ""}
            ${opts.role ? buildRoleBadge(opts.role) : ""}
        </span>
        ${buildTileStars(character)}
        ${buildTypeBadge(character, "tile-type")}
        ${opts.rank ? `<span class="tile-rank">${opts.rank}</span>` : ""}
        ${opts.upgrade ? '<span class="player-card-upgrade-badge"></span>' : ""}
        ${opts.tag ? `<span class="quinteto-tag">${opts.tag}</span>` : ""}
    `;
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

// Alineación rival real para un partido concreto: el equipo completo
// (11) en partidos 11v11, o 5 (objetivo + distribución de puestos) en
// partidos 5v5.
function getTransferRivalLineup(targetCharacter, mode) {
    const team = getTransferRivalTeamMembers(targetCharacter);
    return arrangeRivalLineup(team, mode);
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
// Las 6 estadísticas de un rival de ese nivel: el reparto propio de cada
// personaje, con una media que sube en línea recta del nivel 1 al 100 y se
// mide contra lo que llega a tener un entrenado (unos 1.700 de media al
// empezar, ~4.700 con un equipo de 1★ al Nv.100 y 7.000-8.000 con uno
// muy trabajado): el nivel 1 es un rival flojo y el 100 solo lo ganan
// equipos de letra A o más. La rareza lo mueve un poco (como el
// crecimiento en el entrenamiento).
const RIVAL_AVERAGE_RANGE = [1200, 7500];
const RIVAL_RARITY_FACTOR = { 1: 0.9, 2: 0.95, 3: 1 };

function getStatsAtRivalLevel(character, level) {
    const t = Math.max(0, Math.min(1, (level - 1) / (LEVEL_MAX - 1)));
    const [low, high] = RIVAL_AVERAGE_RANGE;
    const average = (low + (high - low) * t) * RIVAL_RARITY_FACTOR[character.rarity];
    const own = getCharacterShape(character);
    const shape = sumStats(own) / TRAINED_STATS.length;
    const six = {};
    TRAINED_STATS.forEach((s) => {
        six[s.key] = Math.min(STAT_MAX, Math.round((average * own[s.key]) / shape));
    });
    return six;
}

// Los porteros rivales son siempre los mismos: el del guante en el sprite
// de cada equipo original (el nº 1 de Z a V).
const RIVAL_KEEPER_IDS = ["iemon-naoyuki", "juraki-ito", "yuza-dokomo", "raito-fuwa", "kisaburo-hijikata"];

// Un rival no tiene puestos: el portero es el de su equipo y el resto se
// coloca donde mejor le va por sus estadísticas. "candidates" es todo el
// equipo (o el roster); aquí se eligen los que juegan, con el portero
// siempre dentro.
function arrangeRivalLineup(candidates, mode) {
    const formation = mode === "11v11" ? FORMATIONS_11V11[FORMATION_11V11_DEFAULT] : FORMATIONS_5V5[FORMATION_5V5_DEFAULT];
    const size = mode === "11v11" ? ONCE_SIZE : QUINTETO_SIZE;
    const keeper = candidates.find((c) => RIVAL_KEEPER_IDS.includes(c.id));
    const members = keeper
        ? [keeper, ...candidates.filter((c) => c !== keeper).slice(0, size - 1)]
        : candidates.slice(0, size);
    const pool = members.slice();
    const take = (count, score) => {
        pool.sort((a, b) => score(getCharacterShape(b)) - score(getCharacterShape(a)));
        return pool.splice(0, count);
    };
    const roles = {
        POR: keeper ? pool.splice(pool.indexOf(keeper), 1) : take(1, (st) => st.inteligencia),
        DEL: take(formation.DEL, (st) => st.tiro),
        DEF: take(formation.DEF, (st) => st.fisico + st.resistencia),
    };
    roles.MED = pool.splice(0);
    return ["POR", "DEF", "MED", "DEL"].flatMap((role) => roles[role].map((c) => Object.assign({}, c, { role })));
}

// Equipo rival completo de un mapa (todos los miembros de ese
// equipoOriginal, sin filtrar por desbloqueo — el rival de Desafíos
// nunca depende del progreso del jugador).
function getChallengeTeamMembers(teamKey) {
    return CHARACTERS_DATA.filter((c) => c.equipoOriginal === teamKey);
}

function pickChallengeRivalLineup(teamKey) {
    return arrangeRivalLineup(getChallengeTeamMembers(teamKey), "5v5");
}

// Rival genérico de los mapas de rareza, sacado del roster completo.
function pickGenericChallengeRivalLineup() {
    return arrangeRivalLineup(CHARACTERS_DATA, "5v5");
}

// Stats/poder del equipo rival de un partido concreto (1-20) de un
// mapa, todos al mismo nivel de ese partido. rivalTeam queda
// null en mapas de rareza (no hay equipo rival identificable).
//
// teamPower es la SUMA de todo el equipo rival, para mostrar en pantalla
// bajo "Poder del rival" — igual que en Fichajes.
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

// Rival "sin equipo real" (Historia), sacado del roster completo.
function pickGenericLineupForMode(mode) {
    return arrangeRivalLineup(CHARACTERS_DATA, mode);
}

// Stats/poder del rival genérico de un partido concreto de Historia,
// mismo patrón que getChallengeRivalStatsForMatch.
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

// Las 6 estadísticas de un jugador ahora mismo.
function getCharacterStatsAtLevel(character) {
    // Un entrenado juega con las estadísticas de su entrenamiento.
    if (character.trained) return Object.assign({}, character.trained.six);
    return getBaseStats(character, getCharacterLevel(character.id));
}

// Ficha ampliada de jugador: modal compartido por Jugadores (Quinteto y
// Colección) y por los campos F5/F11. Se crea una sola vez en el DOM
// (inyectado bajo demanda) y se reutiliza; el CSS que lo viste (.pd-*)
// vive en cada hoja de estilos de página, no aquí, siguiendo el mismo
// patrón que .swap-modal-overlay.
const PLAYER_DETAIL_PLACEHOLDER = "assets/characters/portraits/placeholder.webp";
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

// Los jugadores no tienen puesto: juegan donde los pones. El índice de
// cada hueco de la alineación decide la fila: primero la portería, luego
// defensa, medio y ataque.
function getFormationRoles(formation) {
    const roles = ["POR"];
    ["DEF", "MED", "DEL"].forEach((role) => {
        for (let i = 0; i < formation[role]; i++) roles.push(role);
    });
    return roles;
}

// Qué huecos de la alineación van en cada fila del campo.
function getFormationRows(formation) {
    const rows = { DEL: [], MED: [], DEF: [], POR: [] };
    getFormationRoles(formation).forEach((role, index) => rows[role].push(index));
    return rows;
}

// Los entrenados de una alineación, con la fila en la que juegan.
function getLineupWithRoles(ids, formation) {
    const roles = getFormationRoles(formation);
    return ids.map((uid, index) => {
        const member = getTrainedMember(uid);
        return member ? Object.assign(member, { role: roles[index] }) : null;
    }).filter(Boolean);
}

// Puesto del hueco (no del jugador), para las pantallas de alineación.
const ROLE_NAMES = { POR: "portero", DEF: "defensa", MED: "mediocentro", DEL: "delantero" };

function buildRoleBadge(role) {
    return `<span class="player-card-position" data-position="${role}">${role}</span>`;
}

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

// El nivel se sube solo con monedas, hasta su tope (ver getLevelCap).
const LEVEL_MAX = 100;

function getLevelUpCost(level) {
    return level * 10;
}

// Puede subir de Nivel cualquier jugador conseguido que no esté en su
// tope y para el que lleguen las Monedas.
function canCharacterLevelUp(character) {
    if (!isCharacterUnlocked(character)) return false;
    const level = getCharacterLevel(character.id);
    if (level >= getLevelCap(character)) return false;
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
// Poses cuyos efectos llegan al borde superior del dibujo.
const HOME_ART_CUT_TOP = ["rin", "aryu", "tokimitsu"];

// Las poses de acción son pequeñas (440 px) y en la Home se ven grandes:
// se reescalan al tamaño real de pantalla (con suavizado de calidad) y se
// les da un afilado suave, para que no se vean borrosas. Si algo falla se
// queda la imagen original.
function sharpenHomeSprite(img, source) {
    const image = new Image();
    image.onload = () => {
        try {
            const dpr = Math.min(window.devicePixelRatio || 1, 3);
            const shown = Math.max(img.clientWidth, img.clientHeight) || 500;
            const target = Math.round(Math.min(image.naturalWidth * 2.5, Math.max(image.naturalWidth, shown * dpr)));
            const w = Math.round(target * image.naturalWidth / Math.max(image.naturalWidth, image.naturalHeight));
            const h = Math.round(target * image.naturalHeight / Math.max(image.naturalWidth, image.naturalHeight));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(image, 0, 0, w, h);
            const data = ctx.getImageData(0, 0, w, h);
            const src = data.data;
            const out = new Uint8ClampedArray(src);
            const amount = 0.6;
            for (let y = 1; y < h - 1; y++) {
                for (let x = 1; x < w - 1; x++) {
                    const i = (y * w + x) * 4;
                    if (src[i + 3] < 8) continue;
                    const n = [i - 4, i + 4, i - w * 4, i + w * 4];
                    for (let c = 0; c < 3; c++) {
                        let sum = 0;
                        for (let k = 0; k < 4; k++) sum += src[n[k] + 3] < 8 ? src[i + c] : src[n[k] + c];
                        out[i + c] = src[i + c] + amount * (4 * src[i + c] - sum);
                    }
                }
            }
            data.data.set(out);
            ctx.putImageData(data, 0, 0);
            canvas.toBlob((blob) => {
                if (!blob || img.dataset.source !== source) return;
                img.src = URL.createObjectURL(blob);
            }, "image/png");
        } catch (e) {
            // se queda la imagen original
        }
    };
    image.src = source;
}

function initHomeCharacterSprite() {
    const sprite = document.getElementById("isagi-sprite");
    if (!sprite) return;
    const character = getHomeCharacter();
    sprite.alt = character.name;
    const source = resolveAssetPath(character.sprite);
    sprite.dataset.source = source;
    sprite.src = source;
    if (isActionArt(character.sprite)) sharpenHomeSprite(sprite, source);
    // Las poses de acción se ven enteras; los retratos, encuadrados.
    sprite.classList.toggle("is-wide", isActionArt(character.sprite));
    sprite.classList.toggle("is-cut-top", HOME_ART_CUT_TOP.includes(character.id));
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
    { id: "train", title: "Completa 1 entrenamiento", target: 1, reward: 100 },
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
    recordEventProgress("levelUps", 1);
}

// Entrenamientos terminados. Si la partida guardada es anterior al
// contador, se parte de los entrenados que ya tiene.
const LIFETIME_TRAININGS_KEY = "bl_lifetime_trainings";

function getLifetimeTrainings() {
    const stored = parseInt(localStorage.getItem(LIFETIME_TRAININGS_KEY), 10) || 0;
    return Math.max(stored, getTrainedPlayers().length);
}

// Se llama al terminar un entrenamiento (pages/training/training.js).
function registerTrainingFinished(entry) {
    localStorage.setItem(LIFETIME_TRAININGS_KEY, String(getLifetimeTrainings() + 1));
    setMissionProgress("train", 1);
    recordEventProgress("trainings", 1);
    const average = getTrainedAverage(entry.six);
    if (average >= 5000) recordEventProgress("rankC", 1);
    if (average >= 7000) recordEventProgress("rankA", 1);
    if (average >= 8000) recordEventProgress("rankS", 1);
}

// Mejor media de las estadísticas entre sus entrenados.
function getBestTrainedAverage() {
    return getTrainedPlayers().reduce((best, entry) => Math.max(best, getTrainedAverage(entry.six)), 0);
}

// Cuántos jugadores conseguidos tienen ya el nivel máximo o las 5 estrellas.
function countMaxLevelCharacters() {
    return CHARACTERS_DATA.filter((c) => isCharacterUnlocked(c) && getCharacterLevel(c.id) >= LEVEL_MAX).length;
}

function countFiveStarCharacters() {
    return CHARACTERS_DATA.filter((c) => {
        if (!isCharacterUnlocked(c)) return false;
        const stars = getCharacterStars(c);
        return stars.base + stars.extra >= STARS_MAX;
    }).length;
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

// Racha con los objetivos que se le den, del mismo premio en todos.
function buildListTiers(targets, reward) {
    return targets.map((target) => ({ target, reward }));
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
    // Entrenar y sacar buenas letras es el centro del juego.
    { idPrefix: "trainings", titleFn: (t) => `Completa ${t} ${t === 1 ? "entrenamiento" : "entrenamientos"}`, getProgress: () => getLifetimeTrainings(), getTiers: () => buildListTiers([1, 3, 5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200], 200) },
    // Objetivo 1 = letra F ... 8 = letra SS (posición en TRAINED_RANKS); progreso = letra de su mejor entrenado.
    { idPrefix: "bestRank", titleFn: (t) => `Consigue un entrenado de letra ${TRAINED_RANKS[t][0]}`, getProgress: () => (getTrainedPlayers().length ? TRAINED_RANKS.filter(([, min]) => getBestTrainedAverage() >= min).length - 1 : 0), getTiers: () => [
        { target: 1, reward: 100 }, { target: 2, reward: 150 }, { target: 3, reward: 200 }, { target: 4, reward: 300 },
        { target: 5, reward: 400 }, { target: 6, reward: 600 }, { target: 7, reward: 800 }, { target: 8, reward: 1500 },
    ] },
    { idPrefix: "levelUps", titleFn: (t) => `Sube de nivel ${t} veces`, getProgress: () => getLifetimeLevelUps(), getTiers: () => buildLinearTiers(5, 5, 5000, 200) },
    { idPrefix: "maxLevel", titleFn: (t) => `Lleva ${t} ${t === 1 ? "jugador" : "jugadores"} al Nv.${LEVEL_MAX}`, getProgress: () => countMaxLevelCharacters(), getTiers: () => buildListTiers([1, 3, 5, 10, 15, 20, 30, 40, CHARACTERS_DATA.length], 300) },
    { idPrefix: "fiveStars", titleFn: (t) => `Lleva ${t} ${t === 1 ? "jugador" : "jugadores"} a 5 estrellas`, getProgress: () => countFiveStarCharacters(), getTiers: () => buildListTiers([1, 3, 5, 10, 15, 20, 30, 40, CHARACTERS_DATA.length], 300) },
    // Máximo posible con el roster actual: CHARACTERS_DATA.length
    // jugadores (59 ahora mismo) — de 15 en 15... en pasos de 5 hasta
    // llegar justo a ese tope, aunque no sea múltiplo de 5 (59, no 60).
    { idPrefix: "unlock", titleFn: (t) => `Desbloquea ${t} jugadores`, getProgress: () => CHARACTERS_DATA.filter(isCharacterUnlocked).length, getTiers: () => buildLinearTiers(15, 5, CHARACTERS_DATA.length, 200) },
    // Máximo posible: cada uno de los CHARACTERS_DATA.length personajes
    // con todas sus copias repetidas (getCopiesMax).
    { idPrefix: "awakenings", titleFn: (t) => `Consigue ${t} copias repetidas`, getProgress: () => CHARACTERS_DATA.reduce((sum, c) => sum + getCharacterCopies(c.id), 0), getTiers: () => buildLinearTiers(5, 5, CHARACTERS_DATA.reduce((sum, c) => sum + getCopiesMax(c), 0), 200) },
    { idPrefix: "matchesPlayed", titleFn: (t) => `Juega ${t} partidos`, getProgress: () => getLifetimeMatchesPlayed(), getTiers: () => buildLinearTiers(5, 5, 5000, 200) },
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

// ===================================================================
// Evento: un periodo con misiones propias (pestaña "Evento"). Solo
// cuenta lo que se hace mientras está activo. Para estrenar otro basta
// con cambiar EVENT (fechas y misiones).
// ===================================================================
const EVENT = {
    id: "semana-entrenador",
    name: "Semana del Entrenador",
    description: "Entrena a tus jugadores y consigue recompensas exclusivas.",
    start: new Date(2026, 11, 17, 0, 0, 0),
    end: new Date(2026, 11, 31, 23, 59, 59),
    missions: [
        { id: "trainings3", title: "Completa 3 entrenamientos", counter: "trainings", target: 3, reward: 300, coins: 3000 },
        { id: "levelUps10", title: "Sube de nivel 10 veces", counter: "levelUps", target: 10, reward: 300, coins: 3000 },
        { id: "rankC", title: "Consigue un entrenado de letra C o mejor", counter: "rankC", target: 1, reward: 400, coins: 4000 },
        { id: "trainings8", title: "Completa 8 entrenamientos", counter: "trainings", target: 8, reward: 600, coins: 6000 },
        { id: "rankA", title: "Consigue un entrenado de letra A o mejor", counter: "rankA", target: 1, reward: 800, coins: 8000 },
        { id: "rankS", title: "Consigue un entrenado de letra S o mejor", counter: "rankS", target: 1, reward: 1500, coins: 15000, wildcards: 10 },
    ],
};
const EVENT_PROGRESS_KEY = "bl_event_progress";
const EVENT_CLAIMED_KEY = "bl_event_claimed";

function isEventActive() {
    const now = Date.now();
    return now >= EVENT.start.getTime() && now <= EVENT.end.getTime();
}

// "13d 12h", "5h 30m"... o "Terminado".
function getEventTimeLeftText() {
    const ms = EVENT.end.getTime() - Date.now();
    if (ms <= 0) return "Terminado";
    const minutes = Math.floor(ms / 60000);
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    if (days > 0) return `${days}d ${hours}h`;
    return `${hours}h ${minutes % 60}m`;
}

function readEventStore(key) {
    try {
        const parsed = JSON.parse(localStorage.getItem(key));
        return parsed && parsed.event === EVENT.id && parsed.data ? parsed.data : {};
    } catch (e) {
        return {};
    }
}

function writeEventStore(key, data) {
    localStorage.setItem(key, JSON.stringify({ event: EVENT.id, data }));
}

function getEventProgress(counter) {
    return readEventStore(EVENT_PROGRESS_KEY)[counter] || 0;
}

// Suma al contador del evento, solo si está activo.
function recordEventProgress(counter, amount) {
    if (!isEventActive()) return;
    const data = readEventStore(EVENT_PROGRESS_KEY);
    data[counter] = (data[counter] || 0) + amount;
    writeEventStore(EVENT_PROGRESS_KEY, data);
}

function isEventMissionComplete(mission) {
    return getEventProgress(mission.counter) >= mission.target;
}

function isEventMissionClaimed(missionId) {
    return !!readEventStore(EVENT_CLAIMED_KEY)[missionId];
}

function claimEventMission(missionId) {
    const mission = EVENT.missions.find((m) => m.id === missionId);
    if (!mission || isEventMissionClaimed(missionId) || !isEventMissionComplete(mission)) return false;
    const claimed = readEventStore(EVENT_CLAIMED_KEY);
    claimed[missionId] = true;
    writeEventStore(EVENT_CLAIMED_KEY, claimed);
    setDiamonds(getDiamonds() + mission.reward);
    setEgoFuel(getEgoFuel() + mission.coins);
    if (mission.wildcards) addWildcards(mission.wildcards);
    return true;
}

function hasClaimableEventMission() {
    return isEventActive() && EVENT.missions.some((m) => isEventMissionComplete(m) && !isEventMissionClaimed(m.id));
}

function buildEventMissionRowMarkup(mission) {
    const progress = Math.min(mission.target, getEventProgress(mission.counter));
    const complete = isEventMissionComplete(mission);
    const claimed = isEventMissionClaimed(mission.id);
    const actionHtml = claimed
        ? `<span class="mission-claimed-label">✓ Reclamada</span>`
        : `<button class="mission-claim-btn" type="button" data-mission="${mission.id}" data-kind="event" ${complete ? "" : "disabled"}>Reclamar</button>`;
    const wildcards = mission.wildcards ? `<span class="mission-reward-extra">+${mission.wildcards} comodines</span>` : "";
    return `
        <div class="mission-row${claimed ? " is-claimed" : ""}">
            <div class="mission-info">
                <span class="mission-title">${mission.title}</span>
                <span class="mission-progress">${progress}/${mission.target}</span>
            </div>
            <div class="mission-reward">
                <span class="mission-reward-amount"><span class="diamond-icon"><img src="${resolveAssetPath("assets/ui/pwc/gem.png")}" alt=""></span>${formatThousands(mission.reward)} · <span class="diamond-icon"><img src="${resolveAssetPath("assets/icons/coin.svg")}" alt="monedas"></span>${formatThousands(mission.coins)}</span>
                ${wildcards}
                ${actionHtml}
            </div>
        </div>
    `;
}

function buildEventTabMarkup() {
    const header = `
        <div class="event-banner">
            <span class="event-banner-name">${EVENT.name}</span>
            <span class="event-banner-desc">${EVENT.description}</span>
            <span class="event-banner-time">⏱ ${isEventActive() ? "Termina en " : ""}${getEventTimeLeftText()}</span>
        </div>
    `;
    if (!isEventActive()) {
        const notStarted = Date.now() < EVENT.start.getTime();
        return header + `<p class="missions-empty">${notStarted ? "Todavía no ha empezado." : "El evento ha terminado. ¡Pronto habrá otro!"}</p>`;
    }
    return header + EVENT.missions.map(buildEventMissionRowMarkup).join("");
}

function hasAnyClaimableMission() {
    const dailyClaimable = DAILY_MISSIONS.some((mission) => isMissionComplete(mission) && !isMissionClaimed(mission.id));
    const normalClaimable = getNormalMissions().some((mission) => isNormalMissionComplete(mission) && !isNormalMissionClaimed(mission.id));
    return dailyClaimable || normalClaimable || hasClaimableEventMission();
}

// Reclama todas las completadas de una pestaña. En las Normales, al
// reclamar una pasa a la siguiente de su racha, que puede estar ya
// completada, así que se repite hasta que no quede ninguna.
function getClaimableCount(tab) {
    if (tab === "daily") return DAILY_MISSIONS.filter((m) => isMissionComplete(m) && !isMissionClaimed(m.id)).length;
    if (tab === "normal") return getNormalMissions().filter((m) => isNormalMissionComplete(m) && !isNormalMissionClaimed(m.id)).length;
    return hasClaimableEventMission() ? EVENT.missions.filter((m) => isEventMissionComplete(m) && !isEventMissionClaimed(m.id)).length : 0;
}

function claimAllMissions(tab) {
    let claimed = 0;
    for (let guard = 0; guard < 1000; guard++) {
        let next;
        if (tab === "daily") next = DAILY_MISSIONS.find((m) => isMissionComplete(m) && !isMissionClaimed(m.id));
        else if (tab === "normal") next = getNormalMissions().find((m) => isNormalMissionComplete(m) && !isNormalMissionClaimed(m.id));
        else next = isEventActive() ? EVENT.missions.find((m) => isEventMissionComplete(m) && !isEventMissionClaimed(m.id)) : null;
        if (!next) break;
        const claim = tab === "daily" ? claimDailyMission : tab === "normal" ? claimNormalMission : claimEventMission;
        if (!claim(next.id)) break;
        claimed += 1;
    }
    return claimed;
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
                <span class="mission-reward-amount"><span class="diamond-icon"><img src="${resolveAssetPath("assets/ui/pwc/gem.png")}" alt=""></span>${formatThousands(mission.reward)} · <span class="diamond-icon"><img src="${resolveAssetPath("assets/icons/coin.svg")}" alt="monedas"></span>${formatThousands(DAILY_MISSION_COINS)}</span>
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
                <span class="mission-reward-amount"><span class="diamond-icon"><img src="${resolveAssetPath("assets/ui/pwc/gem.png")}" alt=""></span>${formatThousands(mission.reward)} · <span class="diamond-icon"><img src="${resolveAssetPath("assets/icons/coin.svg")}" alt="monedas"></span>${formatThousands(NORMAL_MISSION_COINS)}</span>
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
        body.innerHTML = buildEventTabMarkup();
    }

    const claimAll = overlay.querySelector("#missions-claim-all");
    const claimable = getClaimableCount(missionsActiveTab);
    claimAll.disabled = claimable === 0;
    claimAll.textContent = claimable > 0 ? `Reclamar todo (${claimable})` : "Reclamar todo";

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
            <button class="missions-claim-all" id="missions-claim-all" type="button">Reclamar todo</button>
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
    overlay.querySelector("#missions-claim-all").addEventListener("click", () => {
        if (claimAllMissions(missionsActiveTab) > 0) {
            renderMissionsModal();
            initHomeDiamondDisplay();
        }
    });
    overlay.querySelector(".missions-body").addEventListener("click", (event) => {
        const btn = event.target.closest(".mission-claim-btn");
        if (!btn || btn.disabled) return;
        const claimFn = btn.dataset.kind === "normal" ? claimNormalMission : btn.dataset.kind === "event" ? claimEventMission : claimDailyMission;
        if (claimFn(btn.dataset.mission)) {
            renderMissionsModal();
            initHomeDiamondDisplay();
        }
    });

    return overlay;
}

function openMissionsModal(tab) {
    const overlay = ensureMissionsOverlay();
    missionsActiveTab = tab || "daily";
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
    // Desde Jugar → Eventos se llega aquí para abrir la pestaña Evento.
    if (document.querySelector(".missions-btn") && new URLSearchParams(location.search).get("misiones") === "evento") openMissionsModal("event");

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
