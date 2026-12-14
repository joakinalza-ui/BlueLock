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
    const hero = document.getElementById("player-hero");
    hero.classList.toggle("is-action", isActionArt(character.sprite));
    hero.setAttribute("data-el", character.element);
    document.getElementById("player-mark").textContent = character.equipoOriginal || "";

    const positionEl = document.getElementById("player-hero-position");
    positionEl.textContent = character.position;
    positionEl.setAttribute("data-position", character.position);

    document.getElementById("player-name").textContent = character.name;
    document.getElementById("player-stars").textContent = "★".repeat(character.rarity);

    const elementIcon = PLAYER_DETAIL_ELEMENT_ICONS[character.element] || "";
    document.getElementById("player-element").textContent = `${elementIcon} ${character.element}`;

    document.getElementById("player-level").textContent = isCharacterUnlocked(character)
        ? getCharacterLevel(character.id)
        : "🔒";

    document.getElementById("player-team").textContent = character.equipoOriginal
        ? `Equipo ${character.equipoOriginal}`
        : "Sin equipo";
}

function renderStats() {
    const stats = getCharacterStatsAtLevel(character);
    document.getElementById("player-stats").innerHTML = Object.keys(PLAYER_DETAIL_STAT_LABELS).map((key) => {
        const value = stats[key] || 0;
        const width = Math.min(100, (value / STAT_BAR_MAX) * 100);
        return `<div class="pf-stat"><span>${PLAYER_DETAIL_STAT_LABELS[key]}</span><b>${value}</b><i style="--w:${width}%"></i></div>`;
    }).join("");
}

// Las habilidades con las que empieza a entrenar; la multicolor sube
// con las copias.
function renderPassives() {
    document.getElementById("player-passives").innerHTML = buildSkillListMarkup(character, {
        unique: getUniquePassiveLevel(getCharacterCopies(character.id)),
        list: getStartingSkills(character),
    });
}

// Sus cartas de apoyo y lo que mejor se le da al entrenar.
function renderTrainingInfo() {
    const practiceNames = { tiro: "Tiro a puerta", tecnica: "Conducción", resistencia: "Ida y vuelta", velocidad: "Sprints", fisico: "Gimnasio", inteligencia: "Visualización" };
    const label = (key) => TRAINED_STATS.find((s) => s.key === key).label;
    const row = (css, title, text) => `<div class="pd-card-row ${css}"><b>${title}</b><span>${text}</span></div>`;

    document.getElementById("player-cards").innerHTML = getSupportCards(character).map((card) => row(
        `${card.gold ? "is-gold" : "is-blue"}${card.owned ? "" : " is-locked"}`,
        `${card.owned ? "" : "🔒 "}${card.gold ? "Dorada" : "Azul"} · ${practiceNames[card.stat]}`,
        card.owned ? label(card.stat) : "Se consigue con la primera copia repetida",
    )).join("");

    const profile = getTrainingProfile(character);
    const bonus = getSupportStartBonus(character);
    document.getElementById("player-profile").innerHTML =
        row("", `🛡 ${label(profile.main)}`, "Estadística principal: la que más rápido sube")
        + row("", label(profile.second), "Estadística secundaria")
        + row("", `De apoyo: +${bonus.points} ${label(bonus.stat)}`, "Lo suma al jugador que entrenas, al empezar")
        + row("", `${SUPPORT_TALENTS[character.talent].icon} ${SUPPORT_TALENTS[character.talent].name}`, `Talento de apoyo: ${SUPPORT_TALENTS[character.talent].text}`)
        + CONNECTIONS.filter((link) => link.members.includes(character.id)).map((link) => {
            const others = link.members.filter((id) => id !== character.id)
                .map((id) => CHARACTERS_DATA.find((c) => c.id === id).name).join(" y ");
            return row("", `🔗 ${link.name}`, `Con ${others}: +${Math.round(CONNECTION_MATCH_BONUS * 100)}% en partido; al entrenar, +${CONNECTION_START_POINTS} ${label(link.stat)} y +${Math.round(CONNECTION_GAIN_BONUS * 100)}% en sus prácticas`);
        }).join("");

    const level = getCharacterLevel(character.id);
    const reward = (need, text) => row(level >= need ? "is-gold" : "is-locked", `${level >= need ? "✅" : "🔒"} Nivel ${need}`, text);
    document.getElementById("player-rewards").innerHTML =
        reward(LEVEL_REWARD_SLOT, "Un hueco más para aprender habilidades al entrenar")
        + reward(LEVEL_MAX, "Sus habilidades de jugada empiezan doradas y su jugada especial tiene 1 uso más");
}

// Todo lo que cambia al subir de nivel.
function refreshPlayer() {
    renderHero();
    renderStats();
    renderPassives();
    renderTrainingInfo();
    renderTechniques();
    renderLevelUpSection();
}

// Copias repetidas: no suben el nivel; mejoran su multicolor y su ayuda
// como apoyo.
function renderCopiesNote() {
    const note = document.getElementById("player-copies-note");
    note.hidden = !isCharacterUnlocked(character);
    note.textContent = `Copias repetidas: ${getCharacterCopies(character.id)}. Cada una mejora su habilidad multicolor y su bono como apoyo; la primera le da su 3ª carta.`;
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
function getAffordableLevels(level, coins) {
    let levels = 0;
    let cost = 0;
    while (level + levels < LEVEL_MAX && cost + getLevelUpCost(level + levels) <= coins) {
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

// Cualquier jugador conseguido sube con monedas, hasta LEVEL_MAX.
function renderLevelUpSection() {
    const section = document.getElementById("player-levelup-section");
    const wallet = document.getElementById("player-wallet");
    section.hidden = !isCharacterUnlocked(character);
    wallet.hidden = section.hidden;
    if (section.hidden) return;

    const level = getCharacterLevel(character.id);
    const coins = getEgoFuel();
    const btn = document.getElementById("player-levelup-btn");
    const maxBtn = document.getElementById("player-levelup-max-btn");
    const coin = `<img src="${resolveAssetPath("assets/icons/coin.svg")}" alt="monedas">`;
    const format = (n) => n.toLocaleString("es-ES");

    document.getElementById("player-levelup-fuel").textContent = `${format(coins)} monedas`;
    btn.onclick = null;
    btn.disabled = true;
    maxBtn.hidden = true;

    if (level >= LEVEL_MAX) {
        btn.textContent = "Nivel máximo";
        return;
    }

    const cost = getLevelUpCost(level);
    if (coins < cost) {
        btn.innerHTML = `Faltan ${coin} ${format(cost - coins)}`;
        return;
    }

    btn.disabled = false;
    btn.innerHTML = `+1 nivel ${coin} ${format(cost)}`;
    btn.onclick = () => levelUpBy(1, cost);

    const max = getAffordableLevels(level, coins);
    maxBtn.hidden = max.levels < 2;
    maxBtn.innerHTML = `+${max.levels} niveles ${coin} ${format(max.cost)}`;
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
            document.querySelector(".pf-body").scrollTop = 0;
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
    renderTrainingInfo();
    renderCopiesNote();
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
});
