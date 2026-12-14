const params = new URLSearchParams(window.location.search);
const CHARACTER_ID = params.get("id");
let character = null;

function renderHero() {
    const hasRealSprite = !!character.sprite;
    const spritePath = hasRealSprite ? character.sprite : PLAYER_DETAIL_PLACEHOLDER;
    const img = document.getElementById("player-hero-img");
    img.src = resolveAssetPath(spritePath);
    img.alt = character.name;
    img.setAttribute("data-real-sprite", String(hasRealSprite));

    const positionEl = document.getElementById("player-hero-position");
    positionEl.textContent = character.position;
    positionEl.setAttribute("data-position", character.position);

    document.getElementById("player-name").textContent = character.name;
    document.getElementById("player-stars").textContent = "★".repeat(character.rarity);

    const elementIcon = PLAYER_DETAIL_ELEMENT_ICONS[character.element] || "";
    document.getElementById("player-element").textContent = `${elementIcon} ${character.element}`;
    document.getElementById("player-element").setAttribute("data-el", character.element);

    document.getElementById("player-level").textContent = isCharacterUnlocked(character)
        ? `Nv. ${getCharacterLevel(character.id)} / ${getLevelCap(character)}`
        : "Bloqueado";

    document.getElementById("player-team").textContent = character.equipoOriginal
        ? `Equipo ${character.equipoOriginal}`
        : "Equipo: Sin asignar";
}

function renderStats() {
    document.getElementById("player-stats").innerHTML = buildStatBarsMarkup(character);
}

function renderPassives() {
    document.getElementById("player-passives").innerHTML = buildPassivesListMarkup(character);
}

// Todo lo que cambia al subir de nivel o despertar.
function refreshPlayer() {
    renderHero();
    renderStats();
    renderPassives();
    renderTechniques();
    renderLevelUpSection();
    renderAwakeningSection();
    fitPlayerScreenToViewport();
}

// Despertar: se paga con las piezas del propio personaje (las da el
// gacha cada vez que sale) y sube su tope de nivel y sus estadísticas.
function renderAwakeningSection() {
    const section = document.getElementById("player-awakening-section");
    section.hidden = !isCharacterUnlocked(character);
    if (section.hidden) return;

    // Si ya está al máximo y le quedaron piezas sin gastar, pasan a ser
    // piezas comodín antes de pintar nada.
    sweepLeftoverEssenceIfMaxed(character);

    const awakening = getCharacterAwakening(character.id);
    const pieces = getEssenceBalance(character.id);
    const btn = document.getElementById("player-awakening-btn");

    document.getElementById("player-awakening-current").textContent = `Despertar ${awakening} / ${AWAKENING_MAX}`;
    document.getElementById("player-awakening-essences").textContent = `🧩 ${pieces} piezas`;

    const cost = getAwakeningCost(character.rarity, awakening);
    if (cost === null) {
        document.getElementById("player-awakening-cost").textContent = "";
        btn.textContent = "Despertar máximo";
        btn.disabled = true;
        btn.onclick = null;
        return;
    }

    document.getElementById("player-awakening-cost").textContent =
        `Coste: 🧩 ${cost} · Tope de nivel ${getLevelCap(character, awakening)} → ${getLevelCap(character, awakening + 1)}`;

    if (pieces < cost) {
        btn.textContent = `Faltan 🧩 ${cost - pieces}`;
        btn.disabled = true;
        btn.onclick = null;
        return;
    }

    btn.textContent = "Despertar";
    btn.disabled = false;
    btn.onclick = () => {
        if (!spendEssence(character.id, cost)) return;
        setCharacterAwakening(character.id, awakening + 1);
        refreshPlayer();
    };
}

function renderTechniques() {
    document.getElementById("player-techniques").innerHTML = buildTechniqueListMarkup(character);
    const freeSlotBtn = document.querySelector('[data-technique-slot="free"]');
    if (freeSlotBtn) {
        freeSlotBtn.addEventListener("click", () => {
            openTechniquePicker(character.id, renderTechniques);
        });
    }
}

// Cuántos niveles se pueden pagar de golpe y cuánto cuestan.
function getAffordableLevels(level, cap, coins) {
    let levels = 0;
    let cost = 0;
    while (level + levels < cap && cost + getLevelUpCost(level + levels) <= coins) {
        cost += getLevelUpCost(level + levels);
        levels++;
    }
    return { levels, cost };
}

function levelUpBy(levels, cost) {
    if (!levels || !spendEgoFuel(cost)) return;
    setCharacterLevel(character.id, getCharacterLevel(character.id) + levels);
    // Misión Normal "Sube de nivel X veces": cuenta cada nivel.
    for (let i = 0; i < levels; i++) incrementLifetimeLevelUps();
    refreshPlayer();
}

// Cualquier jugador conseguido puede subir, hasta su tope.
function renderLevelUpSection() {
    const section = document.getElementById("player-levelup-section");
    section.hidden = !isCharacterUnlocked(character);
    if (section.hidden) return;

    const level = getCharacterLevel(character.id);
    const cap = getLevelCap(character);
    const coins = getEgoFuel();
    const btn = document.getElementById("player-levelup-btn");
    const maxBtn = document.getElementById("player-levelup-max-btn");

    document.getElementById("player-levelup-current").textContent = `Nv. ${level} / ${cap}`;
    document.getElementById("player-levelup-fuel").textContent = `💰 ${coins.toLocaleString("es-ES")} monedas`;

    if (level >= cap) {
        document.getElementById("player-levelup-cost").textContent =
            cap >= LEVEL_MAX ? "" : "Despiértalo para subir el tope.";
        btn.textContent = cap >= LEVEL_MAX ? "Nivel máximo" : "Tope alcanzado";
        btn.disabled = true;
        btn.onclick = null;
        maxBtn.hidden = true;
        return;
    }

    const cost = getLevelUpCost(level);
    document.getElementById("player-levelup-cost").textContent = `Coste: 💰 ${cost.toLocaleString("es-ES")}`;

    if (coins < cost) {
        btn.textContent = `Faltan 💰 ${(cost - coins).toLocaleString("es-ES")}`;
        btn.disabled = true;
        btn.onclick = null;
        maxBtn.hidden = true;
        return;
    }

    btn.textContent = "Subir 1 nivel";
    btn.disabled = false;
    btn.onclick = () => levelUpBy(1, cost);

    const max = getAffordableLevels(level, cap, coins);
    maxBtn.hidden = max.levels < 2;
    maxBtn.textContent = `Subir ${max.levels} (💰 ${max.cost.toLocaleString("es-ES")})`;
    maxBtn.onclick = () => levelUpBy(max.levels, max.cost);
}

function renderLockedSection() {
    const section = document.getElementById("player-locked-section");
    section.hidden = isCharacterUnlocked(character);
    if (section.hidden) return;
    document.getElementById("player-locked-how").textContent = character.gachaExcluded
        ? "Consíguelo en el Mapa de Fichajes."
        : "Consíguelo en el Gacha.";
}

function initTabs() {
    document.querySelectorAll(".player-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".player-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
            document.querySelectorAll(".player-tab-panel").forEach((panel) => {
                panel.hidden = panel.dataset.tabPanel !== tab.dataset.tab;
            });
            fitPlayerScreenToViewport();
        });
    });
}

// La ficha no hace scroll nunca (ver comentario en player.css sobre
// #player-viewport/#player-screen): si el contenido natural no cabe en
// el alto disponible, se encoge entero con transform:scale() desde
// arriba — el ancho vuelve a quedar centrado solo porque el origen es
// "top center". reset a scale(1) primero para medir el alto SIN
// encoger (si no, un encogido previo falsearía la medida siguiente).
function fitPlayerScreenToViewport() {
    const viewport = document.getElementById("player-viewport");
    const screen = document.getElementById("player-screen");
    screen.style.transform = "";
    const available = viewport.clientHeight;
    const needed = screen.scrollHeight;
    const scale = needed > available ? available / needed : 1;
    screen.style.transform = scale < 1 ? `scale(${scale})` : "";
}

// El botón contextual (Cambiar jugador / Añadir al Quinteto) refleja
// lo que la pantalla de origen pidió mostrar (guardado antes de
// navegar aquí). Al pulsarlo, se marca la acción como "disparar al
// volver" y se usa el historial real del navegador — la pantalla de
// origen es quien de verdad ejecuta la acción al recibir el foco de
// nuevo, viendo ese contexto en pageshow.
function initActionButton() {
    const raw = sessionStorage.getItem(PLAYER_DETAIL_RETURN_KEY);
    const context = raw ? JSON.parse(raw) : null;
    const actionMeta = context && context.actionMeta;
    if (!actionMeta || !actionMeta.actionLabel) return;

    const slot = document.getElementById("player-action-slot");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "player-action-btn";
    btn.textContent = actionMeta.actionLabel;
    btn.addEventListener("click", () => {
        const current = JSON.parse(sessionStorage.getItem(PLAYER_DETAIL_RETURN_KEY) || "{}");
        current.triggerAction = true;
        sessionStorage.setItem(PLAYER_DETAIL_RETURN_KEY, JSON.stringify(current));
        history.back();
    });
    slot.appendChild(btn);
}

function initBackButton() {
    document.getElementById("player-back-btn").addEventListener("click", () => history.back());
}

document.addEventListener("DOMContentLoaded", () => {
    character = CHARACTERS_DATA.find((c) => c.id === CHARACTER_ID);
    if (!character) {
        window.location.href = resolveAssetPath("index.html");
        return;
    }
    renderHero();
    renderStats();
    renderPassives();
    renderAwakeningSection();
    renderTechniques();
    renderLevelUpSection();
    renderLockedSection();
    // Un jugador bloqueado no puede equipar técnicas.
    if (!isCharacterUnlocked(character)) {
        const freeSlot = document.querySelector('[data-technique-slot="free"]');
        if (freeSlot) freeSlot.disabled = true;
    }
    initTabs();
    initActionButton();
    initBackButton();
    fitPlayerScreenToViewport();
    window.addEventListener("resize", fitPlayerScreenToViewport);
});
