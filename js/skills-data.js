// ===================================================================
// Habilidades de jugada, jugadas especiales (multicolor), conexiones y
// talentos de apoyo. Se carga después de characters-data.js y reparte
// todo esto entre los personajes.
// ===================================================================

// Una habilidad dorada pega más fuerte y tiene un uso extra.
const SKILL_GOLD_FACTOR = 1.75;

// Se activan solas en mitad del partido cuando se cumple su condición.
// El contexto (c) se mira desde el equipo del jugador: zone 1 es su
// portería y 5 la rival, diff es su ventaja en el marcador.
//  side: "attack" | "defense" | "after" (tras resolver el duelo)
const SITUATIONAL_SKILLS = {
    // --- Ataque ---
    olfato: { name: "Olfato de Área", side: "attack", bonus: 0.15, uses: 3, when: "Al tirar dentro del área rival", test: (c) => c.action === "tiro" && c.zone === 5 },
    sangre: { name: "Sangre Fría", side: "attack", bonus: 0.25, uses: 2, when: "Al tirar si no vas ganando", test: (c) => c.action === "tiro" && c.diff <= 0 },
    lejano: { name: "Cañón Lejano", side: "attack", bonus: 0, relief: 0.75, uses: 2, when: "Al tirar desde fuera del área", test: (c) => c.action === "tiro" && c.zone < 5 },
    arranque: { name: "Primer Paso", side: "attack", bonus: 0.2, uses: 2, when: "Al regatear en tu campo o en el centro", test: (c) => c.action === "regate" && c.zone <= 3 },
    encarar: { name: "Encarador", side: "attack", bonus: 0.2, uses: 2, when: "Al regatear en campo rival", test: (c) => c.action === "regate" && c.zone >= 4 },
    filtrado: { name: "Pase Filtrado", side: "attack", bonus: 0.2, uses: 2, when: "Al pasar del centro en adelante", test: (c) => c.action === "pase" && c.zone >= 3 },
    salida: { name: "Salida Limpia", side: "attack", bonus: 0.25, uses: 2, when: "Al pasar desde tu campo", test: (c) => c.action === "pase" && c.zone <= 2 },
    control: { name: "Control Orientado", side: "attack", bonus: 0.2, uses: 2, when: "Justo después de recibir un pase", test: (c) => c.received },
    contra: { name: "Contragolpe", side: "attack", bonus: 0.2, uses: 2, when: "En la primera jugada tras robar el balón", test: (c) => c.recovered },
    racha: { name: "En Racha", side: "attack", bonus: 0.15, uses: 4, when: "Si ya ha marcado en este partido", test: (c) => c.scored },
    aliento: { name: "Último Aliento", side: "attack", bonus: 0.25, uses: 2, when: "Al final del partido si no vas ganando", test: (c) => c.progress >= 0.66 && c.diff <= 0 },
    deposito: { name: "Depósito Lleno", side: "attack", bonus: 0.12, uses: 3, when: "Atacando con 70 o más de energía", test: (c) => c.energy >= 70 },
    // --- Defensa ---
    lectura: { name: "Lectura de Juego", side: "defense", bonus: 0.2, uses: 2, when: "Si adivinas lo que hace el rival", test: (c) => c.correct },
    entrada: { name: "Entrada Limpia", side: "defense", bonus: 0.2, uses: 2, when: "Al hacer una entrada", test: (c) => c.choice === "entrada" },
    anticipo: { name: "Anticipación", side: "defense", bonus: 0.2, uses: 2, when: "Al cortar un pase", test: (c) => c.choice === "interceptacion" },
    cuerpo: { name: "Cuerpo por Delante", side: "defense", bonus: 0.25, uses: 2, when: "Al bloquear en tu campo", test: (c) => c.choice === "bloqueo" && c.zone <= 2 },
    cerrojo: { name: "Cerrojo", side: "defense", bonus: 0.15, uses: 3, when: "Defendiendo en tu campo", test: (c) => c.zone <= 2 },
    presion: { name: "Presión Alta", side: "defense", bonus: 0.25, uses: 2, when: "Defendiendo en campo rival", test: (c) => c.zone >= 4 },
    corazon: { name: "Corazón de Hierro", side: "defense", bonus: 0.15, uses: 3, when: "Defendiendo si no vas ganando", test: (c) => c.diff <= 0 },
    reflejos: { name: "Reflejos Felinos", side: "defense", bonus: 0.2, uses: 2, when: "Al parar un tiro a puerta", test: (c) => c.shot },
    salvadora: { name: "Mano Salvadora", side: "defense", bonus: 0.3, uses: 1, when: "Al parar un tiro con el marcador apretado", test: (c) => c.shot && c.diff >= 0 && c.diff <= 1 },
    // --- Energía ---
    pulmon: { name: "Segundo Aire", side: "after", energy: 20, uses: 2, when: "Al ganar un duelo con menos de 40 de energía", test: (c) => c.won && c.energy < 40 },
    voz: { name: "Voz de Mando", side: "after", energy: 15, uses: 2, when: "Cuando tu equipo marca", test: (c) => c.goal },
};

// Habilidades de jugada de los ★2 y ★3 (dos cada uno). Los ★1 reciben
// una según su puesto.
const SKILL_PICKS = {
    "isagi-yoichi": ["olfato", "lectura"],
    "bachira-meguru": ["encarar", "arranque"],
    "chigiri-hyoma": ["presion", "arranque"],
    "kunigami-rensuke": ["lejano", "olfato"],
    "nagi-seishiro": ["control", "olfato"],
    "reo-mikage": ["filtrado", "voz"],
    "aryu-jyubei": ["cuerpo", "cerrojo"],
    "rin-itoshi": ["lejano", "sangre"],
    "shoei-barou": ["encarar", "racha"],
    "zantetsu-tsurugi": ["presion", "contra"],
    "ikki-niko": ["anticipo", "lectura"],
    "aoshi-tokimitsu": ["deposito", "pulmon"],
    "kira-ryosuke": ["olfato", "contra"],
    "gagamaru-gin": ["sangre", "pulmon"],
    "jingo-raichi": ["presion", "pulmon"],
    "gurimu-igarashi": ["entrada", "corazon"],
    "keisuke-wanima": ["contra", "control"],
    "junichi-wanima": ["encarar", "control"],
    "hibiki-ookawa": ["olfato", "racha"],
    "iemon-naoyuki": ["reflejos", "salvadora"],
};
const SKILL_POOLS = {
    DEL: ["olfato", "encarar", "sangre", "lejano", "racha", "contra", "aliento"],
    MED: ["filtrado", "salida", "control", "arranque", "deposito", "voz"],
    DEF: ["lectura", "entrada", "anticipo", "cuerpo", "cerrojo", "presion", "corazon"],
    POR: ["reflejos", "salvadora", "corazon"],
};

// --- Jugadas especiales (multicolor) ---
// action: "tiro" | "regate" | "pase" | "defensa" | "parada"
const SPECIAL_POWER = { 1: 0.25, 2: 0.3, 3: 0.4 };
const SPECIAL_USES = { 1: 1, 2: 1, 3: 2 };
const SPECIAL_PICKS = {
    "isagi-yoichi": ["Remate del Depredador", "tiro"],
    "bachira-meguru": ["Baile del Monstruo", "regate"],
    "chigiri-hyoma": ["Persecución Escarlata", "defensa"],
    "kunigami-rensuke": ["Zurdazo del Héroe", "tiro"],
    "nagi-seishiro": ["Control Fantasma", "tiro"],
    "reo-mikage": ["Pase Camaleón", "pase"],
    "aryu-jyubei": ["Alcance Glamuroso", "defensa"],
    "rin-itoshi": ["Parábola Helada", "tiro"],
    "shoei-barou": ["Carga del Rey", "tiro"],
    "zantetsu-tsurugi": ["Arranque desde Cero", "defensa"],
    "ikki-niko": ["Ojo Oculto", "pase"],
    "aoshi-tokimitsu": ["Estampida", "regate"],
    "kira-ryosuke": ["Disparo del Prodigio", "tiro"],
    "gagamaru-gin": ["Salto Salvaje", "tiro"],
    "jingo-raichi": ["Marca Asfixiante", "defensa"],
    "gurimu-igarashi": ["Plegaria de Barro", "defensa"],
    "keisuke-wanima": ["Tiro Gemelo", "tiro"],
    "junichi-wanima": ["Pared Gemela", "pase"],
    "hibiki-ookawa": ["Definición Letal", "tiro"],
    "iemon-naoyuki": ["Guardián del Equipo Z", "parada"],
};
const SPECIAL_POOLS = {
    DEL: [["Latigazo Raso", "tiro"], ["Cañonazo", "tiro"], ["Volea Seca", "tiro"], ["Tiro Cruzado", "tiro"]],
    MED: [["Pase al Hueco", "pase"], ["Giro y Salida", "regate"], ["Centro Medido", "pase"], ["Amague Doble", "regate"]],
    DEF: [["Muralla", "defensa"], ["Barrida Total", "defensa"], ["Marca Pegajosa", "defensa"], ["Corte Limpio", "defensa"]],
    POR: [["Estirada Imposible", "parada"], ["Achique Valiente", "parada"]],
};
const SPECIAL_ACTION_NAMES = { tiro: "Tiro", regate: "Regate", pase: "Pase", defensa: "Defensa", parada: "Parada" };

// --- Conexiones: jugadores que rinden más juntos ---
const CONNECTION_MATCH_BONUS = 0.08;
const CONNECTION_START_POINTS = 25;
const CONNECTION_GAIN_BONUS = 0.1;
const CONNECTIONS = [
    { id: "genios", name: "Genios Novatos", members: ["nagi-seishiro", "reo-mikage"], stat: "tecnica" },
    { id: "monstruos", name: "Monstruos Interiores", members: ["isagi-yoichi", "bachira-meguru"], stat: "inteligencia" },
    { id: "alas", name: "Las Alas de Z", members: ["chigiri-hyoma", "kunigami-rensuke"], stat: "velocidad" },
    { id: "wanima", name: "Hermanos Wanima", members: ["keisuke-wanima", "junichi-wanima"], stat: "tecnica" },
    { id: "trono", name: "Guerra por el Trono", members: ["isagi-yoichi", "shoei-barou"], stat: "tiro" },
    { id: "cerebros", name: "Duelo de Cerebros", members: ["isagi-yoichi", "ikki-niko"], stat: "inteligencia" },
    { id: "rayo", name: "Velocidad Pura", members: ["chigiri-hyoma", "zantetsu-tsurugi"], stat: "velocidad" },
    { id: "elite", name: "Trío de Élite", members: ["rin-itoshi", "aryu-jyubei", "aoshi-tokimitsu"], stat: "fisico" },
    { id: "garra", name: "Garra de Z", members: ["jingo-raichi", "gurimu-igarashi"], stat: "resistencia" },
    { id: "muro", name: "Muro de Z", members: ["iemon-naoyuki", "gurimu-igarashi"], stat: "fisico" },
    { id: "gigantes", name: "Fuerza Bruta", members: ["kunigami-rensuke", "gagamaru-gin"], stat: "fisico" },
    { id: "delanteros", name: "Cuentas Pendientes", members: ["isagi-yoichi", "kira-ryosuke"], stat: "tiro" },
];

// --- Talentos de apoyo: lo que aporta cada uno en un entrenamiento ---
const SUPPORT_TALENTS = {
    bono: { icon: "📈", name: "Compañero de práctica", text: "+20% de ganancia en las prácticas donde aparece" },
    maestro: { icon: "🎓", name: "Maestro", text: "+20% de probabilidad de aprender en las prácticas donde aparece" },
    inspiracion: { icon: "✨", name: "Inspiración", text: "+15% de gran éxito en las prácticas donde aparece" },
    fisio: { icon: "💚", name: "Fisio", text: "Tu condición empeora la mitad de veces" },
    motivador: { icon: "📣", name: "Motivador", text: "+25% de premio al ganar partidos y +3% de fuerza en ellos" },
    salida: { icon: "🚀", name: "Buen comienzo", text: "Su bono inicial de estadística es un 50% mayor" },
};
const TALENT_PICKS = {
    "isagi-yoichi": "inspiracion", "bachira-meguru": "bono", "chigiri-hyoma": "salida", "kunigami-rensuke": "motivador",
    "nagi-seishiro": "bono", "reo-mikage": "maestro", "aryu-jyubei": "salida", "rin-itoshi": "maestro",
    "shoei-barou": "motivador", "zantetsu-tsurugi": "salida", "ikki-niko": "maestro", "aoshi-tokimitsu": "fisio",
    "kira-ryosuke": "inspiracion", "iemon-naoyuki": "fisio", "gurimu-igarashi": "motivador",
};

// Cada habilidad de jugada es una "pasiva" más (sin efectos de inicio de
// partido), así que se aprende y se vuelve dorada como las demás.
const SKILL_PASSIVES = {};
Object.keys(SITUATIONAL_SKILLS).forEach((key) => {
    SKILL_PASSIVES[key] = { id: `sk-${key}`, name: SITUATIONAL_SKILLS[key].name, icon: "⚡", situational: key, effects: [] };
});

CHARACTERS_DATA.forEach((character, index) => {
    const pool = SKILL_POOLS[character.position] || SKILL_POOLS.MED;
    const keys = SKILL_PICKS[character.id] || [pool[index % pool.length]];
    character.passives = (character.passives || []).concat(keys.map((key) => SKILL_PASSIVES[key]));

    const specials = SPECIAL_POOLS[character.position] || SPECIAL_POOLS.MED;
    const [name, action] = SPECIAL_PICKS[character.id] || specials[index % specials.length];
    character.special = { name, action };

    const talents = Object.keys(SUPPORT_TALENTS);
    character.talent = TALENT_PICKS[character.id] || talents[index % talents.length];
});

function describeSituationalSkill(key, gold) {
    const skill = SITUATIONAL_SKILLS[key];
    const factor = gold ? SKILL_GOLD_FACTOR : 1;
    const uses = skill.uses + (gold ? 1 : 0);
    let effect;
    if (skill.energy) effect = `recuperas ${Math.round(skill.energy * factor)} de energía`;
    else if (skill.relief) effect = `solo pierdes un ${gold ? 10 : 25}% (en vez del 50%)`;
    else effect = `+${Math.round(skill.bonus * factor * 100)}%`;
    return `${skill.when}: ${effect}. ${uses} ${uses === 1 ? "vez" : "veces"} por partido.`;
}

function describeSpecial(character, uniqueLevel, extraUse) {
    const special = character.special;
    const power = Math.round((SPECIAL_POWER[character.rarity] + 0.03 * ((uniqueLevel || 1) - 1)) * 100);
    const uses = SPECIAL_USES[character.rarity] + (extraUse ? 1 : 0);
    const effects = {
        tiro: `+${power}% al tiro, −10% al portero y sin penalización de lejos`,
        regate: `+${power}% al regate y avanzas 2 zonas`,
        pase: `+${power}% al pase y el balón avanza 2 zonas`,
        defensa: `+${power}% al defender y recuperas 20 de energía si robas`,
        parada: `+${power}% a la parada y recuperas 20 de energía si paras`,
    };
    return `Jugada especial: ${effects[special.action]}. ${uses} ${uses === 1 ? "uso" : "usos"} por partido.`;
}

// Las conexiones que se cumplen con esos personajes.
function getActiveConnections(characterIds) {
    return CONNECTIONS.filter((connection) => connection.members.every((id) => characterIds.includes(id)));
}
