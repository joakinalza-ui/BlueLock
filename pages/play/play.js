function updateCurrencyCounters() {
    document.getElementById("diamond-count").textContent = getDiamonds().toLocaleString("es-ES");
    document.getElementById("points-count").textContent = getRecruitPoints().toLocaleString("es-ES");
}

function updateFichajesProgress() {
    const valueEl = document.getElementById("fichajes-progress-value");
    if (!valueEl) return;
    valueEl.textContent = `${getTransferOverallProgressPercent()}%`;
}

function updateDesafiosProgress() {
    const valueEl = document.getElementById("desafios-progress-value");
    if (!valueEl) return;
    const progress = getChallengeOverallProgress();
    valueEl.textContent = `${progress.wins}/${progress.total}`;
}

function updateHistoriaProgress() {
    const valueEl = document.getElementById("historia-progress-value");
    if (!valueEl) return;
    const progress = getStoryOverallProgress();
    valueEl.textContent = `${progress.done}/${progress.total}`;
}

function updateEventoCard() {
    const name = document.getElementById("evento-name");
    const time = document.getElementById("evento-time");
    if (name) name.textContent = EVENT.name;
    if (time) time.textContent = isEventActive() ? `⏱ ${getEventTimeLeftText()}` : getEventTimeLeftText();
}

document.addEventListener("DOMContentLoaded", () => {
    updateCurrencyCounters();
    updateEventoCard();
    updateFichajesProgress();
    updateDesafiosProgress();
    updateHistoriaProgress();
});
