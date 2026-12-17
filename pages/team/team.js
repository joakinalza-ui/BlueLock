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
            ${owned ? "" : '<span class="player-card-lock">🔒</span>'}
        </span>
        ${upgradeBadge}
        <span class="player-card-stars">${buildStars(character.rarity)}</span>
        <span class="player-card-name">${character.name}</span>
        <span class="player-card-level">${owned ? `Nv. ${level}` : "Bloqueado"}</span>
    `;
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
        </span>
        ${buildTileStars(character)}
        ${buildTypeBadge(character, "tile-type")}
        ${opts.rank ? `<span class="tile-rank">${opts.rank}</span>` : ""}
        ${opts.upgrade ? '<span class="player-card-upgrade-badge"></span>' : ""}
        ${opts.tag ? `<span class="quinteto-tag">${opts.tag}</span>` : ""}
    `;
}

// Los 59 jugadores: conseguidos primero y bloqueados al final.
function getFilteredSortedCollection() {
    const search = document.getElementById("collection-search").value.trim().toLowerCase();
    const teamFilter = document.getElementById("collection-team-filter").value;
    const rarityFilter = document.getElementById("collection-rarity-filter").value;
    const ownedFilter = document.getElementById("collection-owned-filter").value;
    const sortBy = document.getElementById("collection-sort").value;

    const list = CHARACTERS_DATA.filter((c) => {
        const owned = isCharacterUnlocked(c);
        const matchesSearch = !search || c.name.toLowerCase().includes(search);
        // Los personajes sin equipoOriginal (null) solo aparecen sin filtro.
        const matchesTeam = teamFilter === "all" || c.equipoOriginal === teamFilter;
        const matchesRarity = rarityFilter === "all" || c.rarity === Number(rarityFilter);
        const matchesOwned = ownedFilter === "all" || (ownedFilter === "owned") === owned;
        return matchesSearch && matchesTeam && matchesRarity && matchesOwned;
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
        card.className = "player-tile" + (owned ? "" : " is-locked");
        card.setAttribute("data-character-id", character.id);
        card.setAttribute("aria-label", character.name + (owned ? "" : " (bloqueado)"));
        card.innerHTML = buildPlayerTileMarkup(
            character,
            character.sprite ? getCharacterThumbSprite(character) : PLACEHOLDER_PORTRAIT,
            { locked: !owned, upgrade: owned && (hasCharacterUpgradeAvailable(character) || getStarUpgradesAvailable(character) > 0), tag: inF5 ? "F5" : "" }
        );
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
        card.className = "player-tile";
        card.setAttribute("aria-label", member.name);
        card.innerHTML = buildPlayerTileMarkup(member, spritePath, {
            rank: getTrainedRank(getTrainedAverage(member.trained.six)),
            tag: tags,
        });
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
// sesiones -- el resto de filtros (búsqueda, equipo) sí se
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

    ["collection-search", "collection-team-filter", "collection-rarity-filter", "collection-owned-filter", "collection-sort"].forEach((id) => {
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
