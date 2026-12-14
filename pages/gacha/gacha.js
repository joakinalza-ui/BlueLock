const PLACEHOLDER_PORTRAIT = "assets/characters/portraits/placeholder.webp";

// Probabilidades por rareza en una tirada normal (antes de que el
// pity fuerce un ★3). El pool solo llega hasta ★3 en este juego.
const GACHA_RARITY_WEIGHTS = { 1: 75, 2: 22, 3: 3 };
const GACHA_COST_X1 = 150;
const GACHA_COST_X10 = 1500;
// Esencias recibidas al sacar en una tirada (x1/x10) un personaje que
// ya estaba desbloqueado: siempre 1 fija, sin importar su rareza (esto
// es distinto de las Esencias variables por rareza que da el Mapa de
// Fichajes en victorias 2ª-11ª — esa tabla no cambia). No se usa si ese
// personaje ya está en Despertar máximo -- ver resolvePullResult.
const GACHA_PULL_DUPLICATE_ESSENCE = 1;

const GACHA_BANNER_NAME = "Convocatoria: Selección Blue Lock";
// Canje de Tickets de Gacha: 1 ticket cubre una tirada x1 gratis, 10
// tickets cubren una tirada x10 gratis — ambas opciones coexisten, se
// eligen solas según qué botón se pulse.
const GACHA_TICKETS_FOR_X1 = 1;
const GACHA_TICKETS_FOR_X10 = 10;

function buildStars(rarity) {
    return "★".repeat(rarity);
}

// Personaje ★3 destacado del banner: rota cada semana entre los ★3 del
// pool (orden fijo por id, así todos ven el mismo). La mitad de los ★3
// que salen son el destacado.
const GACHA_FEATURED_SHARE = 0.5;

function getFeaturedCharacter() {
    const pool = CHARACTERS_DATA
        .filter((c) => c.rarity === 3 && !c.gachaExcluded)
        .slice()
        .sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (!pool.length) return null;
    const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
    return pool[week % pool.length];
}

function renderBannerFeatured() {
    const featured = getFeaturedCharacter();
    const hero = document.getElementById("banner-hero");
    const label = document.getElementById("banner-featured");
    if (!featured) return;
    const spritePath = featured.sprite ? getCharacterThumbSprite(featured) : PLACEHOLDER_PORTRAIT;
    document.getElementById("banner-hero-img").src = resolveAssetPath(spritePath);
    hero.hidden = false;
    label.textContent = `★3 destacado: ${featured.name}`;
}

// Elige una rareza al azar según GACHA_RARITY_WEIGHTS, repartiendo el
// peso solo entre las rarezas que de verdad tienen personajes en el
// pool (por si algún tier se queda sin nadie). Si forceGuaranteed3 es
// true (pity al máximo), siempre devuelve 3.
function pickRarityTier(forceGuaranteed3) {
    if (forceGuaranteed3) return 3;
    const availableTiers = Object.keys(GACHA_RARITY_WEIGHTS)
        .map(Number)
        .filter((rarity) => CHARACTERS_DATA.some((c) => c.rarity === rarity && !c.gachaExcluded));
    if (!availableTiers.length) return null;
    const totalWeight = availableTiers.reduce((sum, r) => sum + GACHA_RARITY_WEIGHTS[r], 0);
    let roll = Math.random() * totalWeight;
    for (const rarity of availableTiers) {
        roll -= GACHA_RARITY_WEIGHTS[rarity];
        if (roll <= 0) return rarity;
    }
    return availableTiers[availableTiers.length - 1];
}

// Elige un personaje al azar dentro de una rareza ya decidida y
// resuelve si es nuevo (se desbloquea) o duplicado (se convierte en
// Esencias del propio personaje). No decide la rareza ni toca el
// pity — eso es cosa de quien la llame (pullOnce con las probabilidades
// normales, o el sobre de bienvenida con rarezas fijas). Si ese
// personaje YA está en Despertar máximo, su Esencia no tendría ningún
// uso -- en vez de dársela a él se convierte en Esencia de Intercambio
// (saldo compartido, ver getEssenceValueForRarity en main.js).
function resolvePullResult(rarity) {
    const pool = CHARACTERS_DATA.filter((c) => c.rarity === rarity && !c.gachaExcluded);
    let character = pool[Math.floor(Math.random() * pool.length)];
    // Personaje destacado del banner: la mitad de los ★3 son él.
    const featured = getFeaturedCharacter();
    if (rarity === 3 && featured && Math.random() < GACHA_FEATURED_SHARE) character = featured;

    const wasUnlocked = isCharacterUnlocked(character);
    if (wasUnlocked) {
        if (getCharacterAwakening(character.id) >= AWAKENING_MAX) {
            const exchangeEssenceGained = getEssenceValueForRarity(character.rarity);
            addExchangeEssence(exchangeEssenceGained);
            return { character, isNew: false, essenceGained: 0, exchangeEssenceGained };
        }
        addEssence(character.id, GACHA_PULL_DUPLICATE_ESSENCE);
        return { character, isNew: false, essenceGained: GACHA_PULL_DUPLICATE_ESSENCE, exchangeEssenceGained: 0 };
    }
    unlockCharacter(character.id);
    return { character, isNew: true, essenceGained: 0, exchangeEssenceGained: 0 };
}

// Una tirada normal: elige rareza respetando el pity y resuelve el
// resultado sobre esa rareza.
function pullOnce() {
    const pityCount = getPityCount();
    const forceGuaranteed3 = pityCount + 1 >= PITY_THRESHOLD;
    const rarity = pickRarityTier(forceGuaranteed3);
    setPityCount(rarity === 3 ? 0 : pityCount + 1);
    return resolvePullResult(rarity);
}

function pullMultiple(count) {
    const results = [];
    for (let i = 0; i < count; i++) {
        results.push(pullOnce());
    }
    return results;
}

function updatePullX1CostDisplay() {
    const costEl = document.getElementById("pull-x1-cost");
    if (getGachaTickets() >= GACHA_TICKETS_FOR_X1) {
        costEl.innerHTML = '<span class="ticket-icon">🎫</span> GRATIS';
    } else {
        costEl.innerHTML = '<span class="diamond-icon"><img src="../../assets/ui/diamond-icon.webp" alt=""></span> 150';
    }
}

function updatePullX10CostDisplay() {
    const costEl = document.getElementById("pull-x10-cost");
    if (getGachaTickets() >= GACHA_TICKETS_FOR_X10) {
        costEl.innerHTML = `<span class="ticket-icon">🎫</span> ${GACHA_TICKETS_FOR_X10} tickets — GRATIS`;
    } else {
        costEl.innerHTML = '<span class="diamond-icon"><img src="../../assets/ui/diamond-icon.webp" alt=""></span> 1.500';
    }
}

function updateHeaderCounters() {
    const diamonds = getDiamonds();
    const tickets = getGachaTickets();
    document.getElementById("diamond-count").textContent = diamonds.toLocaleString("es-ES");
    document.getElementById("ticket-count").textContent = tickets.toLocaleString("es-ES");
    const pity = getPityCount();
    document.getElementById("pity-fraction").textContent = `${pity} / ${PITY_THRESHOLD}`;
    document.getElementById("pity-fill").style.width = Math.min(100, (pity / PITY_THRESHOLD) * 100) + "%";
    updateExchangeShopButtonCount();

    updatePullX1CostDisplay();
    updatePullX10CostDisplay();
    document.getElementById("pull-x1-btn").disabled = tickets < GACHA_TICKETS_FOR_X1 && diamonds < GACHA_COST_X1;
    document.getElementById("pull-x10-btn").disabled = tickets < GACHA_TICKETS_FOR_X10 && diamonds < GACHA_COST_X10;

    // Solo se avisa de "★3 garantizado" cuando de verdad va a tocar
    // dentro de esa tirada — el pity nunca se resetea salvo al sacar un
    // ★3, así que si ya está a 10 o menos del umbral, el x10 SÍ o SÍ
    // incluye uno garantizado.
    document.getElementById("pull-x10-guarantee").hidden = pity + 10 < PITY_THRESHOLD;

    updatePointsShopButtonCount();
}

function showInsufficientFundsToast() {
    const toast = document.getElementById("insufficient-funds-toast");
    toast.hidden = false;
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => { toast.hidden = true; }, 2200);
}

// ===================================================================
// Invocación: confirmación → balones → cartas (estilo Scout de PWC).
// ===================================================================

// Cuánto cuesta y con qué se paga una tirada de `count`: tickets si hay
// suficientes, diamantes si no (x1 y x10 coexisten, cada botón elige).
function getPullPayment(count) {
    const cost = count === 1 ? GACHA_COST_X1 : GACHA_COST_X10;
    const ticketsNeeded = count === 1 ? GACHA_TICKETS_FOR_X1 : count === 10 ? GACHA_TICKETS_FOR_X10 : null;
    const useTicket = ticketsNeeded !== null && getGachaTickets() >= ticketsNeeded;
    return { cost, ticketsNeeded, useTicket };
}

function canAffordPull(count) {
    const payment = getPullPayment(count);
    return payment.useTicket || getDiamonds() >= payment.cost;
}

let pendingPullCount = 0;
let revealTimers = [];
let revealOpened = false;

// Punto de millar siempre (toLocaleString("es-ES") no lo pone en 4 cifras).
function formatNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Paso 1: pregunta antes de gastar, con el saldo antes y después.
function requestPull(count) {
    if (!canAffordPull(count)) {
        showInsufficientFundsToast();
        return;
    }
    const payment = getPullPayment(count);
    pendingPullCount = count;
    const noun = count === 1 ? "1 invocación" : `${count} invocaciones`;
    document.getElementById("pull-confirm-title").textContent = count === 1 ? "Invocar x1" : `Invocar x${count}`;
    if (payment.useTicket) {
        const tickets = getGachaTickets();
        document.getElementById("pull-confirm-text").textContent =
            `Gastarás ${payment.ticketsNeeded} ${payment.ticketsNeeded === 1 ? "ticket" : "tickets"} en ${noun}. ¿De acuerdo?`;
        document.getElementById("pull-confirm-before").textContent = `🎫 ${formatNumber(tickets)}`;
        document.getElementById("pull-confirm-after").textContent = `🎫 ${formatNumber(tickets - payment.ticketsNeeded)}`;
    } else {
        const diamonds = getDiamonds();
        document.getElementById("pull-confirm-text").textContent =
            `Gastarás ${formatNumber(payment.cost)} diamantes en ${noun}. ¿De acuerdo?`;
        document.getElementById("pull-confirm-before").textContent = `💎 ${formatNumber(diamonds)}`;
        document.getElementById("pull-confirm-after").textContent = `💎 ${formatNumber(diamonds - payment.cost)}`;
    }
    document.getElementById("pull-confirm-overlay").hidden = false;
}

function closePullConfirm() {
    document.getElementById("pull-confirm-overlay").hidden = true;
}

// Paso 2: cobra, tira y enseña el resultado.
// Salvo el pago, una tirada con tickets es IDÉNTICA a una de pago
// normal: mismo pity/garantía de ★3, y también da Puntos de
// Reclutamiento (a diferencia del Sobre de Bienvenida, que es un
// regalo único aparte y no los da — ver claimWelcomePull).
function executePull(count) {
    const payment = getPullPayment(count);
    if (payment.useTicket) {
        if (!spendGachaTickets(payment.ticketsNeeded)) {
            showInsufficientFundsToast();
            return;
        }
    } else if (!spendDiamonds(payment.cost)) {
        showInsufficientFundsToast();
        return;
    }
    const results = pullMultiple(count);
    // 1 Punto de Reclutamiento por cada tirada individual (x1 = 1,
    // x10 = 10), pase lo que pase en el resultado y se pague como se
    // pague. No usa `cost` porque el precio y los puntos ganados son
    // cosas independientes.
    addRecruitPoints(count);
    updateHeaderCounters();
    showPullResults(results, count);
}

function buildResultCardMarkup(result) {
    const character = result.character;
    const hasRealSprite = !!character.sprite;
    const spritePath = hasRealSprite ? getCharacterThumbSprite(character) : PLACEHOLDER_PORTRAIT;
    const badge = result.isNew
        ? '<span class="result-card-badge badge-new">¡NUEVO!</span>'
        : result.exchangeEssenceGained
            ? `<span class="result-card-badge badge-exchange">+${result.exchangeEssenceGained} Interc.</span>`
            : `<span class="result-card-badge badge-essence">+${result.essenceGained} Esen.</span>`;
    return `
        <span class="result-card-thumb">
            <img src="${resolveAssetPath(spritePath)}" alt="${character.name}" data-real-sprite="${hasRealSprite}">
        </span>
        <span class="result-card-position" data-position="${character.position}">${character.position}</span>
        ${badge}
        <span class="result-card-stars">${buildStars(character.rarity)}</span>
        <span class="result-card-name">${character.name}</span>
    `;
}

// Reparto de los balones en filas: 10 → 3-4-3, 3 → una fila, 1 → uno.
function getRevealRows(n) {
    if (n === 10) return [3, 4, 3];
    if (n <= 5) return [n];
    const rows = [];
    for (let left = n; left > 0; left -= 4) rows.push(Math.min(4, left));
    return rows;
}

function clearRevealTimers() {
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
}

function openRevealCell(cell) {
    cell.classList.add("is-open");
}

function finishReveal() {
    revealOpened = true;
    clearRevealTimers();
    document.querySelectorAll("#pull-reveal-stage .reveal-cell").forEach(openRevealCell);
    document.getElementById("pull-reveal-hint").hidden = true;
    document.getElementById("pull-reveal-actions").hidden = false;
}

function closeReveal() {
    clearRevealTimers();
    document.getElementById("pull-reveal").hidden = true;
}

// `again`: cuántas tiradas repetir con «Tirar otra vez» (0/undefined =
// sin botón, p. ej. el Sobre de Bienvenida, que es de un solo uso).
function showPullResults(results, again) {
    clearRevealTimers();
    revealOpened = false;
    const overlay = document.getElementById("pull-reveal");
    const stage = document.getElementById("pull-reveal-stage");
    const intro = document.getElementById("pull-reveal-intro");
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    stage.innerHTML = "";
    stage.classList.toggle("is-single", results.length === 1);
    stage.classList.toggle("is-few", results.length > 1 && results.length <= 5);
    let index = 0;
    getRevealRows(results.length).forEach((rowSize) => {
        const row = document.createElement("div");
        row.className = "reveal-row";
        for (let i = 0; i < rowSize; i++) {
            const result = results[index];
            const cell = document.createElement("div");
            cell.className = "reveal-cell";
            cell.style.setProperty("--i", String(index));
            cell.innerHTML = `
                <span class="reveal-ball r${result.character.rarity}"></span>
                <div class="result-card r${result.character.rarity}${result.isNew ? " is-new" : ""}">${buildResultCardMarkup(result)}</div>
            `;
            row.appendChild(cell);
            index++;
        }
        stage.appendChild(row);
    });

    const againBtn = document.getElementById("pull-reveal-again");
    againBtn.hidden = !again;
    if (again) {
        againBtn.dataset.count = String(again);
        againBtn.textContent = `Tirar otra vez (x${again})`;
    }
    document.getElementById("pull-reveal-back").textContent = "Volver";
    document.getElementById("pull-reveal-hint").hidden = false;
    document.getElementById("pull-reveal-actions").hidden = true;

    overlay.classList.toggle("no-motion", reduceMotion);
    overlay.classList.remove("is-playing");
    intro.hidden = reduceMotion;
    overlay.hidden = false;
    // Reinicia las animaciones CSS de la entrada de balones.
    void overlay.offsetWidth;
    overlay.classList.add("is-playing");

    const introMs = reduceMotion ? 0 : 900;
    const popMs = reduceMotion ? 0 : 700 + results.length * 60;
    const cells = Array.from(stage.querySelectorAll(".reveal-cell"));
    revealTimers.push(setTimeout(() => { intro.hidden = true; }, introMs));
    cells.forEach((cell, i) => {
        revealTimers.push(setTimeout(() => {
            openRevealCell(cell);
            if (i === cells.length - 1) finishReveal();
        }, introMs + popMs + 250 + i * 280));
    });
}

function initPullButtons() {
    document.getElementById("pull-x1-btn").addEventListener("click", () => requestPull(1));
    document.getElementById("pull-x10-btn").addEventListener("click", () => requestPull(10));

    const confirmOverlay = document.getElementById("pull-confirm-overlay");
    document.getElementById("pull-confirm-cancel").addEventListener("click", closePullConfirm);
    document.getElementById("pull-confirm-ok").addEventListener("click", () => {
        closePullConfirm();
        executePull(pendingPullCount);
    });
    confirmOverlay.addEventListener("click", (event) => {
        if (event.target === confirmOverlay) closePullConfirm();
    });

    // Tocar la pantalla mientras se abren los balones abre todo de golpe.
    document.getElementById("pull-reveal").addEventListener("click", (event) => {
        if (event.target.closest("button")) return;
        if (!revealOpened) finishReveal();
    });
    document.getElementById("pull-reveal-back").addEventListener("click", closeReveal);
    document.getElementById("pull-reveal-again").addEventListener("click", (event) => {
        const count = Number(event.currentTarget.dataset.count);
        closeReveal();
        requestPull(count);
    });
}

function renderBannerDetails() {
    const list = document.getElementById("banner-details-list");
    list.innerHTML = "";
    const featured = getFeaturedCharacter();
    if (featured) {
        const note = document.createElement("p");
        note.className = "banner-featured-note";
        note.textContent = `Destacado de esta semana: ${featured.name}. La mitad de los ★3 que salgan serán él.`;
        list.appendChild(note);
    }
    [3, 2, 1].forEach((rarity) => {
        const characters = CHARACTERS_DATA.filter((c) => c.rarity === rarity && !c.gachaExcluded);
        if (!characters.length) return;
        const tier = document.createElement("div");
        tier.className = "banner-tier";
        tier.innerHTML = `<span class="banner-tier-title">${buildStars(rarity)}</span>`;
        characters
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach((character) => {
                const locked = !isCharacterUnlocked(character);
                const row = document.createElement("div");
                row.className = "banner-character-row" + (locked ? " is-locked" : "");
                row.innerHTML = `
                    <span class="banner-character-position">${character.position}</span>
                    <span>${character.name}</span>
                    <span>${locked ? "🔒" : "✓"}</span>
                `;
                tier.appendChild(row);
            });
        list.appendChild(tier);
    });
}

function initBannerDetails() {
    const overlay = document.getElementById("banner-details-overlay");
    document.getElementById("banner-details-btn").addEventListener("click", () => {
        renderBannerDetails();
        overlay.hidden = false;
    });
    document.getElementById("banner-details-close").addEventListener("click", () => { overlay.hidden = true; });
    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) overlay.hidden = true;
    });
}

// ===================================================================
// Tienda de Puntos de Reclutamiento: modal (mismo patrón que el resto
// de modales de Gacha) donde se cambian Puntos de Reclutamiento por
// cualquier personaje ★3 del roster, esté ya desbloqueado o no. Si ya
// se tiene, el canje da Esencias en vez de un duplicado inútil, misma
// lógica que una tirada normal.
// ===================================================================

function updatePointsShopButtonCount() {
    const el = document.getElementById("points-shop-btn-count");
    if (el) el.textContent = getRecruitPoints().toLocaleString("es-ES");
}

function buildPointsShopRowMarkup(character) {
    const canAfford = getRecruitPoints() >= RECRUIT_POINTS_REDEEM_COST;
    const hasRealSprite = !!character.sprite;
    const spritePath = hasRealSprite ? getCharacterThumbSprite(character) : PLACEHOLDER_PORTRAIT;
    const owned = isCharacterUnlocked(character);

    return `
        <div class="points-shop-row">
            <span class="points-shop-row-thumb">
                <img src="${resolveAssetPath(spritePath)}" alt="${character.name}" data-real-sprite="${hasRealSprite}">
            </span>
            <div class="points-shop-row-info">
                <span class="points-shop-row-name">${character.name}${owned ? ' <span class="points-shop-row-owned">(ya desbloqueado)</span>' : ""}</span>
                <span class="points-shop-row-position">${character.position} · ${buildStars(character.rarity)}</span>
            </div>
            <button class="points-shop-redeem-btn" type="button" data-character="${character.id}" ${canAfford ? "" : "disabled"}>Canjear (${RECRUIT_POINTS_REDEEM_COST} puntos)</button>
        </div>
    `;
}

function renderPointsShop() {
    document.getElementById("points-shop-balance-value").textContent = getRecruitPoints().toLocaleString("es-ES");

    const list = document.getElementById("points-shop-list");
    const threeStarRoster = CHARACTERS_DATA
        .filter((c) => c.rarity === 3 && !c.gachaExcluded)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name));
    list.innerHTML = threeStarRoster.map(buildPointsShopRowMarkup).join("");
}

function showPointsShopToast(text) {
    const toast = document.getElementById("points-shop-toast");
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => { toast.hidden = true; }, 2200);
}

function openPointsShop() {
    renderPointsShop();
    document.getElementById("points-shop-overlay").hidden = false;
}

function closePointsShop() {
    document.getElementById("points-shop-overlay").hidden = true;
}

function handlePointsShopRedeem(characterId) {
    const character = CHARACTERS_DATA.find((c) => c.id === characterId);
    if (!character) return;

    const wasUnlocked = isCharacterUnlocked(character);
    if (!spendRecruitPoints(RECRUIT_POINTS_REDEEM_COST)) return;

    if (wasUnlocked) {
        if (getCharacterAwakening(character.id) >= AWAKENING_MAX) {
            const exchangeEssenceGained = getEssenceValueForRarity(character.rarity);
            addExchangeEssence(exchangeEssenceGained);
            showPointsShopToast(`+${exchangeEssenceGained} Esencia de Intercambio`);
        } else {
            addEssence(character.id, GACHA_PULL_DUPLICATE_ESSENCE);
            showPointsShopToast(`+${GACHA_PULL_DUPLICATE_ESSENCE} Esencias de ${character.name}`);
        }
    } else {
        unlockCharacter(character.id);
        showPointsShopToast(`¡${character.name} desbloqueado!`);
    }

    renderPointsShop();
    updatePointsShopButtonCount();
    updateExchangeShopButtonCount();
}

function initPointsShop() {
    updatePointsShopButtonCount();

    document.getElementById("points-shop-btn").addEventListener("click", openPointsShop);
    document.getElementById("points-shop-close").addEventListener("click", closePointsShop);

    const overlay = document.getElementById("points-shop-overlay");
    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closePointsShop();
    });

    document.getElementById("points-shop-list").addEventListener("click", (event) => {
        const btn = event.target.closest(".points-shop-redeem-btn");
        if (!btn || btn.disabled) return;
        handlePointsShopRedeem(btn.dataset.character);
    });
}

// ===================================================================
// Tienda de Intercambio: gasta la Esencia de Intercambio (saldo
// COMPARTIDO, ver getExchangeEssence en main.js -- solo se gana cuando
// un duplicado sería de alguien ya en Despertar máximo, ver
// resolvePullResult/handlePointsShopRedeem) regalándosela a CUALQUIER
// otro personaje desbloqueado que todavía no esté al máximo, de
// cualquier rareza (sin restricción, a diferencia de la Esencia normal
// que cada uno tiene por su cuenta). Un solo botón por fila: tocarlo da
// TODO el saldo actual de una vez a ese personaje.
// ===================================================================

function getExchangeShopTargetCandidates() {
    return CHARACTERS_DATA
        .filter((c) => !c.gachaExcluded && isCharacterUnlocked(c) && getCharacterAwakening(c.id) < AWAKENING_MAX)
        .sort((a, b) => a.name.localeCompare(b.name));
}

function updateExchangeShopButtonCount() {
    const el = document.getElementById("exchange-shop-btn-count");
    if (el) el.textContent = getExchangeEssence().toLocaleString("es-ES");
}

function buildExchangeShopRowMarkup(character, balance) {
    const hasRealSprite = !!character.sprite;
    const spritePath = hasRealSprite ? getCharacterThumbSprite(character) : PLACEHOLDER_PORTRAIT;
    const canGive = balance > 0;
    return `
        <div class="essence-shop-row essence-shop-target-row">
            <span class="essence-shop-row-thumb">
                <img src="${resolveAssetPath(spritePath)}" alt="${character.name}" data-real-sprite="${hasRealSprite}">
            </span>
            <span class="essence-shop-row-name">${character.name}${" · " + buildStars(character.rarity)}</span>
            <span class="essence-shop-row-essence">✨ ${getEssenceBalance(character.id).toLocaleString("es-ES")}</span>
            <button class="essence-shop-give-btn" type="button" data-target="${character.id}" ${canGive ? "" : "disabled"}>+1 Esencia</button>
        </div>
    `;
}

function renderExchangeShop() {
    const balance = getExchangeEssence();
    document.getElementById("exchange-shop-balance-value").textContent = balance.toLocaleString("es-ES");

    const list = document.getElementById("exchange-shop-list");
    const targets = getExchangeShopTargetCandidates();
    list.innerHTML = targets.length
        ? targets.map((c) => buildExchangeShopRowMarkup(c, balance)).join("")
        : '<p class="essence-shop-empty">No hay nadie que pueda aprovecharla ahora mismo.</p>';
}

// De 1 en 1 (no todo el saldo de golpe) para que se pueda repartir entre
// varios personajes y quede claro en todo momento cuánto se ha dado a
// cada uno -- antes un solo toque vaciaba todo el saldo en un único
// personaje sin posibilidad de repartir.
const EXCHANGE_SHOP_GIVE_STEP = 1;

function handleExchangeShopGive(targetId) {
    const targetChar = CHARACTERS_DATA.find((c) => c.id === targetId);
    if (!targetChar) return;
    if (!spendExchangeEssence(EXCHANGE_SHOP_GIVE_STEP)) return;
    addEssence(targetId, EXCHANGE_SHOP_GIVE_STEP);
    showExchangeShopToast(`+${EXCHANGE_SHOP_GIVE_STEP} Esencia para ${targetChar.name}`);
    renderExchangeShop();
    updateExchangeShopButtonCount();
}

function showExchangeShopToast(text) {
    const toast = document.getElementById("exchange-shop-toast");
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => { toast.hidden = true; }, 2200);
}

function openExchangeShop() {
    renderExchangeShop();
    document.getElementById("exchange-shop-overlay").hidden = false;
}

function closeExchangeShop() {
    document.getElementById("exchange-shop-overlay").hidden = true;
}

function initExchangeShop() {
    updateExchangeShopButtonCount();

    document.getElementById("exchange-shop-btn").addEventListener("click", openExchangeShop);
    document.getElementById("exchange-shop-close").addEventListener("click", closeExchangeShop);

    const overlay = document.getElementById("exchange-shop-overlay");
    overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closeExchangeShop();
    });

    document.getElementById("exchange-shop-list").addEventListener("click", (event) => {
        const btn = event.target.closest("[data-target]");
        if (!btn || btn.disabled) return;
        handleExchangeShopGive(btn.dataset.target);
    });
}

// ===================================================================
// Sobre de Bienvenida: tirada gratuita de un solo uso (1×★3 + 2×★2
// garantizados). A diferencia de una tirada normal: no cuesta
// diamantes, no toca el pity (no son tiradas "normales") y — a
// diferencia del resto del Gacha — NO otorga Puntos de Reclutamiento,
// que solo se ganan con tiradas pagadas.
// ===================================================================

const WELCOME_PULL_CLAIMED_KEY = "bl_welcome_pull_claimed";

function hasClaimedWelcomePull() {
    return localStorage.getItem(WELCOME_PULL_CLAIMED_KEY) === "1";
}

function renderWelcomePullCard() {
    const card = document.getElementById("welcome-pull-card");
    if (!card) return;
    card.hidden = hasClaimedWelcomePull();
}

function claimWelcomePull() {
    if (hasClaimedWelcomePull()) return;
    localStorage.setItem(WELCOME_PULL_CLAIMED_KEY, "1");

    const results = [resolvePullResult(3), resolvePullResult(2), resolvePullResult(2)];
    updateHeaderCounters();
    showPullResults(results);
    renderWelcomePullCard();
}

function initWelcomePull() {
    renderWelcomePullCard();
    document.getElementById("welcome-pull-btn").addEventListener("click", claimWelcomePull);
}

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("banner-name").textContent = GACHA_BANNER_NAME;
    renderBannerFeatured();
    updateHeaderCounters();
    initPullButtons();
    initBannerDetails();
    initPointsShop();
    initExchangeShop();
    initWelcomePull();
});
