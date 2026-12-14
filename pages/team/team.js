const PLACEHOLDER_PORTRAIT = "assets/characters/portraits/placeholder.webp";

function getUnlockedCharacters() {
    return CHARACTERS_DATA.filter(isCharacterUnlocked);
}

function buildStars(rarity) {
    return "★".repeat(rarity);
}

function buildPlayerCardMarkup(character) {
    const owned = isCharacterUnlocked(character);
    const level = getCharacterLevel(character.id);
    const hasRealSprite = !!character.sprite;
    const spritePath = hasRealSprite ? getCharacterThumbSprite(character) : PLACEHOLDER_PORTRAIT;
    const upgradeBadge = hasCharacterUpgradeAvailable(character)
        ? '<span class="player-card-upgrade-badge" title="Puede subir de nivel"></span>'
        : "";
    return `
        <span class="player-card-thumb">
            <img src="${resolveAssetPath(spritePath)}" alt="${character.name}" data-real-sprite="${hasRealSprite}" draggable="false">
            ${owned ? buildCopyBadgeMarkup(character.id) : '<span class="player-card-lock">🔒</span>'}
            <span class="player-card-position" data-position="${character.position}">${character.position}</span>
        </span>
        ${upgradeBadge}
        <span class="player-card-stars">${buildStars(character.rarity)}</span>
        <span class="player-card-name">${character.name}</span>
        <span class="player-card-level">${owned ? `Nv. ${level}` : "Bloqueado"}</span>
    `;
}

// Los 59 jugadores: conseguidos primero y bloqueados al final.
function getFilteredSortedCollection() {
    const search = document.getElementById("collection-search").value.trim().toLowerCase();
    const positionFilter = document.getElementById("collection-position-filter").value;
    const teamFilter = document.getElementById("collection-team-filter").value;
    const rarityFilter = document.getElementById("collection-rarity-filter").value;
    const ownedFilter = document.getElementById("collection-owned-filter").value;
    const sortBy = document.getElementById("collection-sort").value;

    const list = CHARACTERS_DATA.filter((c) => {
        const owned = isCharacterUnlocked(c);
        const matchesSearch = !search || c.name.toLowerCase().includes(search);
        const matchesPosition = positionFilter === "all" || c.position === positionFilter;
        // Los personajes sin equipoOriginal (null) solo aparecen sin filtro.
        const matchesTeam = teamFilter === "all" || c.equipoOriginal === teamFilter;
        const matchesRarity = rarityFilter === "all" || c.rarity === Number(rarityFilter);
        const matchesOwned = ownedFilter === "all" || (ownedFilter === "owned") === owned;
        return matchesSearch && matchesPosition && matchesTeam && matchesRarity && matchesOwned;
    });

    // Conseguidos delante; luego el orden elegido.
    return list.sort((a, b) => {
        const ownedDiff = Number(isCharacterUnlocked(b)) - Number(isCharacterUnlocked(a));
        if (ownedDiff) return ownedDiff;

        if (sortBy === "level") {
            const diff = getCharacterLevel(b.id) - getCharacterLevel(a.id);
            if (diff) return diff;
        }
        if (sortBy === "rarity") {
            const diff = b.rarity - a.rarity;
            if (diff) return diff;
        }
        return a.name.localeCompare(b.name);
    });
}

function renderCollectionGrid() {
    const grid = document.getElementById("collection-grid");
    const counter = document.getElementById("collection-counter");
    if (!grid) return;

    counter.textContent = `${getUnlockedCharacters().length} / ${TOTAL_ROSTER_SIZE} conseguidos`;

    const list = getFilteredSortedCollection();
    grid.innerHTML = "";

    if (!list.length) {
        grid.innerHTML = '<p class="collection-empty">Ningún jugador coincide con la búsqueda.</p>';
        return;
    }

    list.forEach((character) => {
        const owned = isCharacterUnlocked(character);
        const inF5 = owned && isInQuinteto(character.id);
        const card = document.createElement("button");
        card.type = "button";
        card.className = "player-card" + (owned ? "" : " is-locked");
        card.setAttribute("data-character-id", character.id);
        card.innerHTML = buildPlayerCardMarkup(character)
            + (inF5 ? '<span class="quinteto-tag">F5</span>' : "");
        if (owned) attachLongPressPreview(card, character);
        card.addEventListener("click", () => navigateToPlayerDetail(character.id, null, {}));
        grid.appendChild(card);
    });
}

// Pestaña Entrenados: del más fuerte al más flojo.
function renderTrainedGrid() {
    const grid = document.getElementById("trained-grid");
    const members = getAllTrainedMembers();
    document.getElementById("trained-counter").textContent = members.length;
    document.getElementById("trained-empty").hidden = members.length > 0;
    grid.innerHTML = "";

    const f5 = getQuinteto();
    const f11 = getOnce();
    members.forEach((member) => {
        const uid = member.trained.uid;
        const spritePath = member.sprite ? getCharacterThumbSprite(member) : PLACEHOLDER_PORTRAIT;
        const tags = [f5.includes(uid) ? "F5" : "", f11.includes(uid) ? "F11" : ""].filter(Boolean).join(" · ");
        const card = document.createElement("button");
        card.type = "button";
        card.className = "player-card";
        card.innerHTML = `
            <span class="player-card-thumb">
                <img src="${resolveAssetPath(spritePath)}" alt="${member.name}" data-real-sprite="${!!member.sprite}" draggable="false">
                <span class="player-card-position" data-position="${member.position}">${member.position}</span>
            </span>
            <span class="player-card-stars">${buildStars(member.rarity)}</span>
            <span class="player-card-name">${member.name}</span>
            <span class="player-card-level">${getMemberSubtitle(member)}</span>
            ${tags ? `<span class="quinteto-tag">${tags}</span>` : ""}
        `;
        card.addEventListener("click", () => openTrainedPreview(uid, {
            onDelete: () => {
                renderTrainedGrid();
                renderCollectionGrid();
            },
        }));
        grid.appendChild(card);
    });
}

// Pestañas Colección / Entrenados. Se recuerda la elegida
// mientras dure la sesión, para volver a ella desde la ficha.
const TEAM_TAB_KEY = "bl_team_tab";

function showTeamTab(tab) {
    document.querySelectorAll("[data-team-tab]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.teamTab === tab);
    });
    document.querySelectorAll("[data-team-panel]").forEach((panel) => {
        panel.hidden = panel.dataset.teamPanel !== tab;
    });
    sessionStorage.setItem(TEAM_TAB_KEY, tab);
}

function initTeamTabs() {
    document.querySelectorAll("[data-team-tab]").forEach((btn) => {
        btn.addEventListener("click", () => showTeamTab(btn.dataset.teamTab));
    });
    const saved = sessionStorage.getItem(TEAM_TAB_KEY);
    showTeamTab(saved === "entrenados" ? saved : "coleccion");
}

// El orden de la Colección (Nombre/Nivel/Rareza) se recuerda entre
// sesiones -- el resto de filtros (búsqueda, puesto, equipo) sí se
// reinician al volver a entrar, solo el orden persiste porque es el
// que se deja fijo una vez elegido.
const COLLECTION_SORT_KEY = "bl_collection_sort";

function getSavedCollectionSort() {
    return localStorage.getItem(COLLECTION_SORT_KEY) || "name";
}

function setSavedCollectionSort(value) {
    localStorage.setItem(COLLECTION_SORT_KEY, value);
}

function initFilters() {
    const sortEl = document.getElementById("collection-sort");
    if (sortEl) sortEl.value = getSavedCollectionSort();

    ["collection-search", "collection-position-filter", "collection-team-filter", "collection-rarity-filter", "collection-owned-filter", "collection-sort"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", renderCollectionGrid);
        el.addEventListener("change", () => {
            if (id === "collection-sort") setSavedCollectionSort(el.value);
            renderCollectionGrid();
        });
    });
}

// Al volver de la Ficha de Jugador (pages/player/) se repinta la
// colección. En pageshow (no solo DOMContentLoaded) para que funcione
// también si el navegador restaura la página desde su caché de "atrás"
// sin re-ejecutar los scripts.
function restorePlayerDetailReturnContext() {
    if (consumePlayerDetailReturnContext()) renderCollectionGrid();
}

document.addEventListener("DOMContentLoaded", () => {
    initFilters();
    initTeamTabs();
    renderCollectionGrid();
    renderTrainedGrid();
});

window.addEventListener("pageshow", restorePlayerDetailReturnContext);
// Al volver de entrenar, aparece el nuevo.
window.addEventListener("pageshow", (event) => {
    if (event.persisted) renderTrainedGrid();
});
