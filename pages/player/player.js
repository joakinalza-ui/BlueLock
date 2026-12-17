const params = new URLSearchParams(window.location.search);
const CHARACTER_ID = params.get("id");
let character = null;
// Pestaña del panel de abajo ("nivel" o "estrellas") y cuántos niveles
// quiere subir el jugador de una vez.
let activeTab = "nivel";
let planLevels = 1;

const formatNumber = (n) => n.toLocaleString("es-ES");

function renderHero() {
    const hasRealSprite = !!character.sprite;
    const spritePath = hasRealSprite ? character.sprite : PLAYER_DETAIL_PLACEHOLDER;
    const img = document.getElementById("player-hero-img");
    img.src = resolveAssetPath(spritePath);
    img.alt = character.name;
    img.setAttribute("data-real-sprite", String(hasRealSprite));
    document.getElementById("player-screen").setAttribute("data-team", character.equipoOriginal || "");
    document.getElementById("player-mark").textContent = character.equipoOriginal || "";

    document.getElementById("player-name").textContent = character.name;
    document.getElementById("player-stars").innerHTML = buildTypeBadge(character) + buildStarSlotsHtml(character);

    document.getElementById("player-level").textContent = isCharacterUnlocked(character)
        ? getCharacterLevel(character.id)
        : "🔒";

    document.getElementById("player-team").textContent = character.equipoOriginal
        ? `Equipo ${character.equipoOriginal}`
        : "Sin equipo";
}

// Sus 6 estadísticas base al nivel actual, cada una con su ratio de
// crecimiento. Mientras no tenga datos se ven los huecos con "—".
function renderStats() {
    const stats = character.stats ? getBaseStats(character, getCharacterLevel(character.id)) : null;
    const growth = getGrowthRatios(character);
    document.getElementById("player-stats").innerHTML = TRAINED_STATS.map((s) =>
        `<div class="pf-srow">${STAT_SVG_ICONS[s.key] || ""}<span>${s.label}<small>Crecimiento +${growth[s.key]}%</small></span><b>${stats ? stats[s.key] : "—"}</b></div>`
    ).join("");
}

// Habilidades de entrenamiento: las abiertas con su porcentaje y las
// que faltan con el nivel que las desbloquea.
const SKILL_KIND_ICONS = {
    all: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11l6-6 6 6"/><path d="M6 19l6-6 6 6"/></svg>',
    rest: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z"/></svg>',
    recover: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/></svg>',
    match: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4h18v16H3z" opacity=".25"/><path d="M5 7h4l2 8 2-8h4v2h-2.500L12 19h-2L7.500 9H5z"/></svg>',
};

function renderSkills() {
    const box = document.getElementById("player-skills");
    box.innerHTML = getTrainingSkills(character).map((skill) => {
        const icon = skill.stat ? STAT_SVG_ICONS[skill.stat] : SKILL_KIND_ICONS[skill.kind];
        const value = skill.kind === "rest" ? `-${Math.round(skill.value * 100)}%` : `${Math.round(skill.value * 100)}%`;
        return `<div class="pf-skill${skill.unlocked ? "" : " is-locked"}">${icon}<span>${skill.text}</span><b>${skill.unlocked ? value : `Nv.${skill.level}`}</b></div>`;
    }).join("");
}

// Sus tarjetas de práctica: doradas (x3) y, si es de 3★, una negra (x5).
function renderCards() {
    document.getElementById("player-cards").innerHTML = getCharacterCards(character).map((card) =>
        card.unlocked
            ? `<div class="pf-card${card.color === "black" ? " is-black" : ""}"><b>×${card.multiplier}</b><i>${STAT_SVG_ICONS[card.stat]}</i><span>${STAT_PRACTICE_NAME[card.stat]}</span></div>`
            : `<div class="pf-card is-locked"><b>×${card.multiplier}</b><i>🔒</i><span>Nv.${card.unlockLevel}</span></div>`
    ).join("");
}

function initStatBox() {
    const box = document.querySelector(".pf-statbox");
    box.querySelectorAll(".pf-statbox-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            const skills = tab.dataset.box === "skills";
            box.querySelectorAll(".pf-statbox-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
            box.classList.toggle("is-skills", skills);
            document.getElementById("player-stats").hidden = skills;
            document.getElementById("player-skills").hidden = !skills;
        });
    });
}

// Cuántos niveles se pueden pagar de golpe y cuánto cuestan.
function getAffordableLevels(level, coins, cap) {
    let levels = 0;
    let cost = 0;
    while (level + levels < cap && cost + getLevelUpCost(level + levels) <= coins) {
        cost += getLevelUpCost(level + levels);
        levels++;
    }
    return { levels, cost };
}

// Lo que cuesta subir `levels` niveles desde `level`.
function getLevelsCost(level, levels) {
    let cost = 0;
    for (let i = 0; i < levels; i++) cost += getLevelUpCost(level + i);
    return cost;
}

function levelUpBy(levels, cost) {
    if (!levels || !spendEgoFuel(cost)) return;
    setCharacterLevel(character.id, getCharacterLevel(character.id) + levels);
    // Misión Normal "Sube de nivel X veces": cuenta cada nivel.
    for (let i = 0; i < levels; i++) incrementLifetimeLevelUps();
    planLevels = 1;
    refreshPlayer();
}

// Todo lo que cambia al subir de nivel o de estrella.
function refreshPlayer() {
    renderHero();
    renderStats();
    renderSkills();
    renderCards();
    renderPanel();
}

// Panel de abajo: selector de niveles o mejora de estrella, y el botón
// naranja "Mejorar" de la franja azul.
function renderPanel() {
    const owned = isCharacterUnlocked(character);
    const go = document.getElementById("pf-go");
    const wallet = document.getElementById("player-wallet");
    wallet.hidden = !owned;
    document.getElementById("player-locked-section").hidden = owned;
    document.querySelectorAll(".player-tab-panel").forEach((panel) => {
        panel.hidden = !owned || panel.dataset.tabPanel !== activeTab;
    });
    go.onclick = null;
    go.disabled = true;

    if (!owned) {
        go.textContent = "Bloqueado";
        document.getElementById("player-locked-how").textContent = character.gachaExcluded
            ? "Consíguelo en el Mapa de Fichajes."
            : "Consíguelo en el Gacha.";
        return;
    }

    const coins = getEgoFuel();
    document.getElementById("player-levelup-fuel").textContent = formatNumber(coins);
    if (activeTab === "estrellas") renderStarsPanel(go);
    else renderLevelPanel(go, coins);
}

function renderLevelPanel(go, coins) {
    const level = getCharacterLevel(character.id);
    const cap = getLevelCap(character);
    const room = cap - level;
    const available = canApplyStarStep(character) ? 1 : 0;
    const note = document.getElementById("lv-note");
    const less = document.getElementById("lv-less");
    const more = document.getElementById("lv-more");
    const min = document.getElementById("lv-min");
    const max = document.getElementById("lv-max");
    const cost = document.getElementById("lv-cost");
    const coin = `<img src="${resolveAssetPath("assets/icons/coin.svg")}" alt="monedas">`;

    go.textContent = "Mejorar";
    document.getElementById("lv-from").textContent = `Nv.${level}`;

    if (room <= 0) {
        document.getElementById("lv-to").textContent = cap >= LEVEL_MAX ? "Nivel máximo" : `Tope Nv.${cap}`;
        [less, more, min, max].forEach((b) => { b.disabled = true; });
        cost.classList.remove("is-short");
        cost.innerHTML = "—";
        if (cap >= LEVEL_MAX) {
            note.textContent = "";
        } else if (available > 0) {
            note.textContent = `Has llegado al tope. Aplica una mejora (${getNextStarCost(character)} copias) para llegar a Nv.${getNextLevelCap(character)}.`;
            go.textContent = "Aplicar mejora";
            go.disabled = false;
            go.onclick = () => {
                if (applyStarUpgrade(character)) refreshPlayer();
            };
        } else {
            note.textContent = `Has llegado al tope. Con la siguiente mejora (${getNextStarCost(character)} copias) subirá a Nv.${getNextLevelCap(character)}.`;
        }
        return;
    }
    note.textContent = cap >= LEVEL_MAX ? "" : `Tope de nivel: Nv.${cap}. Cada mejora aplicada lo sube ${LEVEL_CAP_PER_UPGRADE}.`;

    planLevels = Math.max(1, Math.min(planLevels, room));
    const total = getLevelsCost(level, planLevels);
    const best = Math.max(1, Math.min(room, getAffordableLevels(level, coins, cap).levels));
    document.getElementById("lv-to").textContent = `Nv.${level + planLevels}`;
    less.disabled = min.disabled = planLevels <= 1;
    more.disabled = planLevels >= room;
    max.disabled = planLevels >= best;
    cost.classList.toggle("is-short", total > coins);
    cost.innerHTML = `${coin}<span class="need">${formatNumber(total)}</span><span class="have">/ ${formatNumber(coins)}</span>`;

    less.onclick = () => { planLevels -= 1; renderPanel(); };
    more.onclick = () => { planLevels += 1; renderPanel(); };
    min.onclick = () => { planLevels = 1; renderPanel(); };
    max.onclick = () => { planLevels = best; renderPanel(); };

    if (total <= coins) {
        go.disabled = false;
        go.onclick = () => levelUpBy(planLevels, total);
    }
}

// Mejoras: 5 por jugador, cada una pide unas copias repetidas (según su
// rareza) y se aplica aquí. Dan +10 niveles de tope y, entre todas, las estrellas.
function renderStarsPanel(go) {
    const copies = getCharacterCopies(character.id);
    const spare = getStarUpgradesAvailable(character);
    const cost = getNextStarCost(character);
    document.getElementById("star-box").innerHTML = buildStarSlotsHtml(character);
    const noteEl = document.getElementById("player-copies-note");

    if (!cost) {
        noteEl.textContent = `Duplicados: ${copies}. Mejoras: 5/5, tope de nivel al máximo (Nv.${getLevelCap(character)}). Tiene las 5 ★.`;
        go.textContent = "Al máximo";
        return;
    }
    noteEl.textContent = `Duplicados: ${copies}. Sin usar: ${spare}. Mejoras: ${getStarSteps(character)}/5. La siguiente pide ${cost} copias y sube el tope a Nv.${getNextLevelCap(character)} (ahora Nv.${getLevelCap(character)}). Las 5 ★ llegan con la 5ª. Copias para las 5 mejoras: ${getCopiesMax(character)}.`;
    if (canApplyStarStep(character)) {
        go.textContent = `Aplicar mejora (${cost} copias)`;
        go.disabled = false;
        go.onclick = () => {
            if (applyStarUpgrade(character)) refreshPlayer();
        };
    } else {
        go.textContent = `Faltan ${cost - spare} copias`;
    }
}

function initTabs() {
    document.querySelectorAll(".player-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            activeTab = tab.dataset.tab;
            document.querySelectorAll(".player-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
            renderPanel();
        });
    });
}

// El botón contextual (Cambiar jugador) refleja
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

function initBackButtons() {
    document.getElementById("player-back-btn").addEventListener("click", () => history.back());
    document.getElementById("pf-back").addEventListener("click", () => history.back());
}

document.addEventListener("DOMContentLoaded", () => {
    character = CHARACTERS_DATA.find((c) => c.id === CHARACTER_ID);
    if (!character) {
        window.location.href = resolveAssetPath("index.html");
        return;
    }
    renderHero();
    renderStats();
    renderSkills();
    renderCards();
    renderPanel();
    initStatBox();
    initTabs();
    initActionButton();
    initBackButtons();
});
