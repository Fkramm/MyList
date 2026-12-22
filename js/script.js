
/* =========================================
   PINKSHELF ♡
   Sistema principal
========================================= */


/* 1. CONFIGURAÇÕES */

const STORAGE_KEY = "pinkshelf_collection";
const THEME_KEY = "pinkshelf_theme";

let collection = loadCollection();
let searchResults = [];
let activeType = "all";
let openLevel = null;
let hideLeveledItems = true;


/* 2. ELEMENTOS */

const sidebar = document.getElementById("sidebar");
const menuOverlay = document.getElementById("menuOverlay");
const searchInput = document.getElementById("animeSearch");
const searchResultsContainer = document.getElementById("searchResults");

/* MODAL DE INTERAÇÕES */

const formModal = document.getElementById("formModal");
const formModalContent = document.getElementById("formModalContent");
const formModalClose = document.getElementById("formModalClose");

function openFormModal(content) {
    formModalContent.innerHTML = content;
    formModal.classList.add("active");
    document.body.style.overflow = "hidden";
}

function closeFormModal() {
    formModal.classList.remove("active");
    document.body.style.overflow = document.getElementById("detailsModal").classList.contains("active")
        ? "hidden"
        : "";
}

formModalClose.addEventListener("click", closeFormModal);

formModal.addEventListener("click", event => {
    if (event.target === formModal) {
        closeFormModal();
    }
});

/* 3. ARMAZENAMENTO */

function loadCollection() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        const data = saved ? JSON.parse(saved) : [];

        if (!Array.isArray(data)) return [];

        return data.map(normalizeCollectionItem);

    } catch (error) {
        console.error("Erro ao carregar coleção:", error);
        return [];
    }
}

function normalizeCollectionItem(item) {
    const level = [1, 2, 3].includes(Number(item.level))
        ? Number(item.level)
        : 1;
    const total = item.total === null || item.total === "" || item.total === undefined
        ? null
        : Number(item.total);

    return {
        ...item,
        id: item.id || crypto.randomUUID(),
        favorite: Boolean(item.favorite),
        personalRating: item.personalRating ?? null,
        level,
        hasLevel: typeof item.hasLevel === "boolean" ? item.hasLevel : level > 1,
        current: Number(item.current) || 0,
        total: Number.isInteger(total) && total > 0 ? total : null,
        status: item.status || "want",
        link: item.link || "",
        image: item.image || "",
        synopsis: item.synopsis || "",
        history: Array.isArray(item.history) ? item.history : []
    };
}


function saveCollection() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
}


/* 4. UTILITÁRIOS */

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


function formatDate(date = new Date()) {
    return new Date(date).toLocaleDateString("pt-BR");
}


function getItem(id) {
    return collection.find(item => item.id === id);
}

function getVisibleItems(items = collection) {
    return hideLeveledItems
        ? items.filter(item => !item.hasLevel)
        : items;
}


function getProgress(item) {
    if (!item.total || item.total <= 0) return null;

    return Math.min(
        100,
        Math.round((item.current / item.total) * 100)
    );
}


function getUnit(item) {
    return item.type === "anime" ? "episódios" : "capítulos";
}


function getStatusLabel(status) {
    const labels = {
        want: "Quero começar",
        reading: "Em andamento",
        paused: "Pausado",
        completed: "Concluído",
        dropped: "Abandonado"
    };

    return labels[status] || "Quero começar";
}


function getStatusClass(status) {
    if (status === "paused") return "paused";
    if (status === "dropped") return "dropped";

    return "";
}


function getTypeLabel(type) {
    const labels = {
        manga: "Mangá",
        anime: "Anime",
        manhwa: "Manhwa"
    };

    return labels[type] || "Mangá";
}


function getRatingStars(rating) {
    if (!rating) return "☆☆☆☆☆";

    const filled = Math.round(Number(rating) / 2);

    return "★".repeat(filled) + "☆".repeat(5 - filled);
}

function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    const icon = type === "error"
        ? "fa-circle-exclamation"
        : type === "info"
            ? "fa-circle-info"
            : "fa-circle-check";

    toast.innerHTML = `
        <div class="toast-icon"><i class="fa-solid ${icon}"></i></div>
        <div class="toast-message">${escapeHTML(message)}</div>
    `;

    container.appendChild(toast);
    window.setTimeout(() => toast.remove(), 4200);
}

function showConfirm(title, message, options, callback) {
    const settings = {
        confirmText: "Confirmar",
        cancelText: "Cancelar",
        danger: false,
        ...options
    };

    openFormModal(`
        <div class="confirm-content">
            <div class="confirm-icon ${settings.danger ? "danger" : ""}">
                <i class="fa-solid ${settings.danger ? "fa-triangle-exclamation" : "fa-heart"}"></i>
            </div>
            <h2>${escapeHTML(title)}</h2>
            <p>${escapeHTML(message)}</p>
            <div class="form-actions">
                <button type="button" class="form-cancel" id="confirmCancel">${escapeHTML(settings.cancelText)}</button>
                <button type="button" class="${settings.danger ? "danger-button" : "form-save"}" id="confirmAccept">${escapeHTML(settings.confirmText)}</button>
            </div>
        </div>
    `);

    document.getElementById("confirmCancel").addEventListener("click", closeFormModal);
    document.getElementById("confirmAccept").addEventListener("click", () => {
        closeFormModal();
        callback();
    });
}


/* 5. NAVEGAÇÃO ENTRE PÁGINAS */

function showPage(pageId) {
    const page = document.getElementById(pageId);

    if (!page) return;

    document.querySelectorAll(".page").forEach(section => {
        section.classList.remove("active");
    });

    page.classList.add("active");

    document.querySelectorAll("[data-page]").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageId
        );
    });

    closeMenu();
    window.scrollTo({ top: 0, behavior: "smooth" });

    renderAll();
}


document.addEventListener("click", event => {
    const pageButton = event.target.closest("[data-page]");

    if (pageButton) {
        event.preventDefault();
        showPage(pageButton.dataset.page);
    }
});


/* 6. MENU LATERAL */

function openMenu() {
    sidebar.classList.add("active");
    menuOverlay.classList.add("active");
}

function closeMenu() {
    sidebar.classList.remove("active");
    menuOverlay.classList.remove("active");
}


document.getElementById("openMenu").addEventListener("click", openMenu);
document.getElementById("closeMenu").addEventListener("click", closeMenu);
menuOverlay.addEventListener("click", closeMenu);

const levelVisibilityToggle = document.getElementById("levelVisibilityToggle");

function updateLevelVisibilityToggle() {
    const actionLabel = hideLeveledItems
        ? "Mostrar obras com nível"
        : "Ocultar obras com nível";

    levelVisibilityToggle.setAttribute("aria-pressed", String(hideLeveledItems));
    levelVisibilityToggle.setAttribute("aria-label", actionLabel);
    levelVisibilityToggle.title = actionLabel;
    levelVisibilityToggle.innerHTML = `<i class="fa-solid ${hideLeveledItems ? "fa-eye-slash" : "fa-eye"}" aria-hidden="true"></i>`;
}

levelVisibilityToggle.addEventListener("click", () => {
    hideLeveledItems = !hideLeveledItems;
    updateLevelVisibilityToggle();
    renderAll();
});

updateLevelVisibilityToggle();


/* 7. BOTÕES DE BUSCA E ADIÇÃO */

document.getElementById("searchButton").addEventListener("click", () => {
    showPage("home");
    searchInput.focus();
});

document.getElementById("bottomAdd").addEventListener("click", () => {
    showPage("home");
    searchInput.focus();
    searchInput.scrollIntoView({ behavior: "smooth", block: "center" });
});

document.getElementById("searchAnime").addEventListener("click", searchAnime);

searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") searchAnime();
});


document.getElementById("openManualForm").addEventListener("click", openManualForm);


function openManualForm() {
    openFormModal(`
        <h2>Nova obra ♡</h2>
        <p class="form-description">
            Adicione uma história que não encontramos na busca.
        </p>

        <form id="manualItemForm">

            <div class="form-field">
                <label for="manualTitle">Nome da obra *</label>
                <input
                    type="text"
                    id="manualTitle"
                    placeholder="Nome do anime, mangá ou manhwa"
                    required
                >
            </div>

            <div class="form-field">
                <label for="manualType">Tipo *</label>
                <select id="manualType" required>
                    <option value="anime">Anime</option>
                    <option value="manga">Mangá</option>
                    <option value="manhwa">Manhwa</option>
                </select>
            </div>

            <div class="form-field">
                <label for="manualSynopsis">Sinopse (opcional)</label>
                <textarea
                    id="manualSynopsis"
                    rows="3"
                    placeholder="Sobre o que é essa obra?"
                ></textarea>
            </div>

            <div class="form-field">
                <label for="manualTotal">Total de episódios ou capítulos</label>
                <input
                    type="number"
                    id="manualTotal"
                    min="1"
                    step="1"
                    placeholder="Deixe vazio se não souber"
                >
            </div>

            <div class="form-field">
                <label for="manualLink">Link para assistir ou ler</label>
                <input
                    type="url"
                    id="manualLink"
                    placeholder="https://..."
                >
            </div>

            <div class="form-field">
                <label for="manualImage">Link da imagem da capa</label>
                <input
                    type="url"
                    id="manualImage"
                    placeholder="Cole aqui o link direto da imagem"
                >
            </div>

            <div class="manual-cover-preview">
                <img
                    id="manualImagePreview"
                    src=""
                    alt="Prévia da capa"
                    style="display: none;"
                >
                <p id="manualImagePlaceholder">
                    <i class="fa-regular fa-image"></i>
                    A prévia da capa aparecerá aqui.
                </p>
            </div>

            <div class="form-actions">
                <button type="button" class="form-cancel" id="manualCancel">
                    Cancelar
                </button>
                <button type="submit" class="form-save">
                    Adicionar à coleção
                </button>
            </div>

        </form>
    `);

    const imageInput = document.getElementById("manualImage");
    const imagePreview = document.getElementById("manualImagePreview");
    const imagePlaceholder = document.getElementById("manualImagePlaceholder");

    imageInput.addEventListener("input", () => {
        const url = imageInput.value.trim();

        if (!/^https?:\/\/.+/i.test(url)) {
            imagePreview.style.display = "none";
            imagePlaceholder.style.display = "block";
            return;
        }

        imagePreview.onload = () => {
            imagePreview.style.display = "block";
            imagePlaceholder.style.display = "none";
        };

        imagePreview.onerror = () => {
            imagePreview.style.display = "none";
            imagePlaceholder.style.display = "block";
            imagePlaceholder.textContent = "Não foi possível carregar essa imagem.";
        };

        imagePreview.src = url;
    });

    document.getElementById("manualCancel").addEventListener("click", closeFormModal);

    document.getElementById("manualItemForm").addEventListener("submit", event => {
        event.preventDefault();

        const title = document.getElementById("manualTitle").value.trim();
        const type = document.getElementById("manualType").value;
        const synopsis = document.getElementById("manualSynopsis").value.trim();
        const totalValue = document.getElementById("manualTotal").value.trim();
        const link = document.getElementById("manualLink").value.trim();
        const image = document.getElementById("manualImage").value.trim();

        const total = totalValue === "" ? null : Number(totalValue);

        if (total !== null && (!Number.isInteger(total) || total <= 0)) {
            showToast("Digite um total válido ou deixe o campo vazio.", "error");
            return;
        }

        if (link && !/^https?:\/\/.+/i.test(link)) {
            showToast("O link da obra precisa começar com http:// ou https://", "error");
            return;
        }

        if (image && !/^https?:\/\/.+/i.test(image)) {
            showToast("O link da capa precisa começar com http:// ou https://", "error");
            return;
        }

        const exists = collection.some(item =>
            item.title.trim().toLowerCase() === title.toLowerCase() &&
            item.type === type
        );

        if (exists) {
            showToast("Essa obra já está na sua coleção! ♡", "info");
            return;
        }

        const newItem = {
            id: crypto.randomUUID(),
            malId: "manual-" + crypto.randomUUID(),
            title,
            image,
            synopsis: synopsis || "Sinopse não informada.",
            type,
            originalRating: null,
            total,
            current: 0,
            favorite: false,
            personalRating: null,
            level: 1,
            hasLevel: false,
            status: "want",
            link,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            history: []
        };

        collection.unshift(newItem);

        saveCollection();
        closeFormModal();
        renderAll();
        showPage("library");
        showToast("Obra adicionada à sua coleção! ♡", "success");
    });
}


/* 8. API ANILIST */

async function searchAnime() {
    const query = searchInput.value.trim();

    if (!query) {
        showToast("Digite o nome de uma obra primeiro! ♡", "info");
        return;
    }

    searchResultsContainer.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-spinner fa-spin"></i>
            <p>Procurando suas histórias...</p>
        </div>
    `;

    document.getElementById("searchAnime").disabled = true;

    try {
        const graphQLQuery = `
            query ($search: String!) {
                anime: Page(perPage: 5) {
                    media(
                        search: $search,
                        type: ANIME,
                        isAdult: false,
                        sort: SEARCH_MATCH
                    ) {
                        id
                        idMal
                        title {
                            romaji
                            english
                            native
                        }
                        coverImage {
                            large
                            medium
                        }
                        description(asHtml: false)
                        episodes
                        chapters
                        averageScore
                        countryOfOrigin
                        format
                    }
                }

                manga: Page(perPage: 5) {
                    media(
                        search: $search,
                        type: MANGA,
                        isAdult: false,
                        sort: SEARCH_MATCH
                    ) {
                        id
                        idMal
                        title {
                            romaji
                            english
                            native
                        }
                        coverImage {
                            large
                            medium
                        }
                        description(asHtml: false)
                        episodes
                        chapters
                        averageScore
                        countryOfOrigin
                        format
                    }
                }
            }
        `;

        const response = await fetch(
            "https://graphql.anilist.co",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },

                body: JSON.stringify({
                    query: graphQLQuery,
                    variables: {
                        search: query
                    }
                })
            }
        );

        const result = await response.json();

        if (!response.ok || result.errors?.length) {
            throw new Error(
                result.errors?.[0]?.message ||
                "Erro ao consultar a AniList."
            );
        }

        const animeResults = (
            result.data?.anime?.media || []
        ).map(item => normalizeAniListItem(item, "anime"));

        const mangaResults = (
            result.data?.manga?.media || []
        ).map(item => normalizeAniListItem(item, "manga"));

        searchResults = [
            ...animeResults,
            ...mangaResults
        ];

        renderSearchResults();

    } catch (error) {
        console.error("Erro na pesquisa:", error);

        searchResultsContainer.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <h3>Ops! Não conseguimos buscar.</h3>
                <p>${escapeHTML(error.message)}</p>
                <p>Tente novamente daqui a pouco.</p>
            </div>
        `;

    } finally {
        document.getElementById("searchAnime").disabled = false;
    }
}


/* CONVERTER DADOS DA ANILIST */

function normalizeAniListItem(item, shelfType) {
    const isManhwa =
        item.countryOfOrigin === "KR" ||
        ["MANHWA", "WEBTOON"].includes(item.format);

    return {
        mal_id: item.idMal ?? `anilist-${item.id}`,

        title:
            item.title?.english ||
            item.title?.romaji ||
            item.title?.native ||
            "Sem título",

        images: {
            jpg: {
                large_image_url: item.coverImage?.large || "",
                image_url: item.coverImage?.medium || ""
            }
        },

        synopsis: item.description || "",

        score: item.averageScore
            ? Number((item.averageScore / 10).toFixed(1))
            : null,

        episodes: item.episodes,
        chapters: item.chapters,

        type: isManhwa ? "Manhwa" : "Manga",

        shelfType: shelfType === "manga"
            ? (isManhwa ? "manhwa" : "manga")
            : "anime"
    };
}


/* 9. MOSTRAR RESULTADOS DA API */

function renderSearchResults() {
    if (!searchResults.length) {
        searchResultsContainer.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-face-sad-tear"></i>
                <h3>Nenhuma obra encontrada</h3>
                <p>Tente pesquisar com outro nome.</p>
            </div>
        `;

        return;
    }

    searchResultsContainer.innerHTML = searchResults.map((item, index) => {
        const image = item.images?.jpg?.image_url || "";
        const title = item.title || "Sem título";
        const type = item.shelfType;

        const total = type === "anime"
            ? item.episodes
            : item.chapters;

        const rating = item.score || "Sem avaliação";

        return `
            <div class="search-result-card">

                <img
                    src="${escapeHTML(image)}"
                    alt="${escapeHTML(title)}"
                    loading="lazy"
                >

                <div class="search-result-info">
                    <h3>${escapeHTML(title)}</h3>
                    <p>
                        ${getTypeLabel(type)} ·
                        ${total || "Quantidade desconhecida"}
                        ${total ? getUnit({ type }) : ""}
                    </p>
                    <p>Nota original: ${rating}</p>
                </div>

                <button
                    class="icon-button"
                    data-action="save-search"
                    data-index="${index}"
                    aria-label="Adicionar à coleção"
                    title="Adicionar"
                >
                    <i class="fa-solid fa-plus"></i>
                </button>

            </div>
        `;
    }).join("");
}


/* 10. CADASTRAR UMA OBRA */

function addItem(index) {
    const item = searchResults[index];

    if (!item) return;

    const exists = collection.some(saved =>
        saved.malId === item.mal_id &&
        saved.type === item.shelfType
    );

    if (exists) {
        showToast("Essa obra já está na sua coleção! ♡", "info");
        return;
    }

    const newItem = {
        id: crypto.randomUUID(),

        malId: item.mal_id,
        title: item.title,
        image: item.images?.jpg?.large_image_url ||
               item.images?.jpg?.image_url || "",

        synopsis: item.synopsis || "Sinopse não disponível.",
        type: item.shelfType,

        originalRating: item.score || null,

        total: item.shelfType === "anime"
            ? item.episodes || null
            : item.chapters || null,

        current: 0,

        favorite: false,
        personalRating: null,
        level: 1,
        hasLevel: false,

        status: "want",
        link: "",

        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),

        history: []
    };

    collection.unshift(newItem);

    saveCollection();
    renderAll();

    showToast("Obra adicionada à sua coleção! ♡", "success");

    searchResultsContainer.innerHTML = "";
    searchInput.value = "";

    showPage("library");
}


/* 11. CRIAR CARD DE UMA OBRA */

function createItemCard(item) {
    const progress = getProgress(item);
    const unit = getUnit(item);

    const progressHTML = progress !== null
        ? `
            <div class="anime-progress-text">
                <span>${item.current} / ${item.total} ${unit}</span>
                <span>${progress}%</span>
            </div>

            <div class="progress-bar">
                <div
                    class="progress-fill"
                    style="width: ${progress}%"
                ></div>
            </div>
        `
        : `
            <div class="anime-progress-text">
                <span>${item.current} ${unit} registrados</span>
                <span>Total desconhecido</span>
            </div>

            <div class="progress-bar">
                <div class="progress-fill" style="width: 0%"></div>
            </div>
        `;

    const ownRating = item.personalRating !== null
        ? `
            <span class="anime-rating">
                <span style="color: #e89ab5">
                    ${getRatingStars(item.personalRating)}
                </span>
                ${item.personalRating}/10
            </span>
        `
        : "";

    const originalRating = item.originalRating
        ? `
            <span class="anime-rating">
                <span class="original-rating">★</span>
                ${item.originalRating}
            </span>
        `
        : "";

    return `
        <article class="anime-card" data-id="${escapeHTML(item.id)}">

            <img
                class="anime-cover"
                src="${escapeHTML(item.image)}"
                alt="${escapeHTML(item.title)}"
                loading="lazy"
            >

            <div class="anime-info">

                <h3 class="anime-title">
                    ${escapeHTML(item.title)}
                </h3>

                <span class="anime-type">
                    ${getTypeLabel(item.type)}
                </span>

                <span class="status-badge ${getStatusClass(item.status)}">
                    ${getStatusLabel(item.status)}
                </span>

                <div class="anime-rating">
                    ${originalRating}
                    ${ownRating}
                </div>

                ${item.hasLevel ? `
                    <span class="level-badge level-${item.level}">
                        Nível ${item.level}
                    </span>
                ` : ""}

                ${progressHTML}

                <div class="anime-actions">

                    <button
                        class="icon-button"
                        data-action="advance"
                        data-id="${escapeHTML(item.id)}"
                        title="Avançar ${item.type === "anime" ? "episódio" : "capítulo"}"
                    >
                        <i class="fa-solid fa-plus"></i>
                    </button>

                    <button
                        class="icon-button ${item.favorite ? "favorite" : ""}"
                        data-action="favorite"
                        data-id="${escapeHTML(item.id)}"
                        title="Favoritar"
                    >
                        <i class="fa-${item.favorite ? "solid" : "regular"} fa-heart"></i>
                    </button>

                    <button
                        class="icon-button"
                        data-action="rating"
                        data-id="${escapeHTML(item.id)}"
                        aria-label="${item.personalRating !== null ? "Alterar minha nota" : "Dar minha nota"}"
                        title="${item.personalRating !== null ? "Alterar minha nota" : "Dar minha nota"}"
                    >
                        <i class="fa-solid fa-star"></i>
                    </button>

                    <button
                        class="icon-button"
                        data-action="edit"
                        data-id="${escapeHTML(item.id)}"
                        title="Editar"
                    >
                        <i class="fa-solid fa-pen"></i>
                    </button>

                    <button
                        class="icon-button"
                        data-action="details"
                        data-id="${escapeHTML(item.id)}"
                        title="Detalhes"
                    >
                        <i class="fa-solid fa-eye"></i>
                    </button>

                </div>

            </div>

        </article>
    `;
}


/* 12. ATUALIZAR A INTERFACE */

function renderAll() {
    renderHome();
    renderLibrary();
    renderFavorites();
    renderStatistics();
    renderLevels();
    renderHistory();
}


function renderHome() {
    document.getElementById("totalItems").textContent =
        collection.length;

    document.getElementById("completedItems").textContent =
        collection.filter(item => item.status === "completed").length;

    document.getElementById("readingItems").textContent =
        collection.filter(item => item.status === "reading").length;

    document.getElementById("favoriteCount").textContent =
        collection.filter(item => item.favorite).length;

    const recent = document.getElementById("recentItems");
    const visibleItems = getVisibleItems();
    const recentItems = visibleItems.slice(0, 3);

    recent.innerHTML = recentItems.length
        ? recentItems.map(createItemCard).join("")
        : emptyMessage("Sua coleção está vazia!", "Adicione sua primeira obra.", "fa-book-open");

    const continuing = visibleItems.filter(item =>
        item.status === "reading"
    ).slice(0, 3);

    document.getElementById("continueItems").innerHTML =
        continuing.length
            ? continuing.map(createItemCard).join("")
            : emptyMessage(
                "Nenhuma obra em andamento.",
                "Suas leituras aparecerão aqui.",
                "fa-bookmark"
            );
}


/* 13. FILTROS DA COLEÇÃO */

function renderLibrary() {
    const status = document.getElementById("statusFilter").value;
    const level = document.getElementById("levelFilter").value;
    const sort = document.getElementById("sortFilter").value;

    let filtered = [...getVisibleItems()];

    if (activeType !== "all") {
        filtered = filtered.filter(item => item.type === activeType);
    }

    if (status !== "all") {
        filtered = filtered.filter(item => item.status === status);
    }

    if (level === "none") {
        filtered = filtered.filter(item => !item.hasLevel);
    } else if (level !== "all") {
        filtered = filtered.filter(item =>
            item.hasLevel && item.level === Number(level)
        );
    }

    if (sort === "name") {
        filtered.sort((a, b) => a.title.localeCompare(b.title));
    }

    if (sort === "rating") {
        filtered.sort((a, b) =>
            (b.personalRating || b.originalRating || 0) -
            (a.personalRating || a.originalRating || 0)
        );
    }

    if (sort === "recent") {
        filtered.sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        );
    }

    document.getElementById("libraryItems").innerHTML =
        filtered.length
            ? filtered.map(createItemCard).join("")
            : emptyMessage(
                "Nenhuma obra encontrada.",
                "Tente alterar os filtros ou adicionar uma nova obra.",
                "fa-books"
            );
}


document.querySelectorAll(".filter-button").forEach(button => {
    button.addEventListener("click", () => {
        activeType = button.dataset.type;

        document.querySelectorAll(".filter-button").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        renderLibrary();
    });
});


["statusFilter", "levelFilter", "sortFilter"].forEach(id => {
    document.getElementById(id).addEventListener("change", renderLibrary);
});


/* 14. FAVORITOS */

function renderFavorites() {
    const favorites = getVisibleItems().filter(item => item.favorite);

    document.getElementById("favoriteGrid").innerHTML =
        favorites.length
            ? favorites.map(createItemCard).join("")
            : emptyMessage(
                "Nenhum favorito ainda.",
                "Clique no coração de uma obra para adicioná-la aqui.",
                "fa-heart"
            );
}


function toggleFavorite(id) {
    const item = getItem(id);

    if (!item) return;

    item.favorite = !item.favorite;

    saveCollection();
    renderAll();
}


function advanceProgress(id) {
    const item = getItem(id);

    if (!item) return;

    if (item.total && item.current >= item.total) {
        openFormModal(`
            <h2>Progresso completo! ♡</h2>
            <p class="form-description">
                Você já chegou ao total registrado dessa obra!
            </p>
            <div class="form-actions">
                <button type="button" class="form-save" id="advanceClose">
                    Entendi!
                </button>
            </div>
        `);

        document.getElementById("advanceClose").addEventListener("click", closeFormModal);
        return;
    }

    const unit = item.type === "anime" ? "episódio" : "capítulo";
    const next = item.current + 1;

    openFormModal(`
        <h2>Atualizar progresso ♡</h2>
        <p class="form-description">
            Você está no ${unit} ${item.current}.
            Até qual ${unit} você chegou?
        </p>

        <form id="advanceForm">
            <div class="form-field">
                <label for="advanceCurrent">Novo progresso</label>
                <input
                    type="number"
                    id="advanceCurrent"
                    min="${next}"
                    ${item.total ? `max="${item.total}"` : ""}
                    step="1"
                    value="${next}"
                    required
                >
            </div>

            <div class="form-field">
                <label for="advanceComment">Comentário (opcional)</label>
                <textarea
                    id="advanceComment"
                    rows="3"
                    placeholder="O que achou dessa parte?"
                ></textarea>
            </div>

            <div class="form-actions">
                <button type="button" class="form-cancel" id="advanceCancel">
                    Cancelar
                </button>
                <button type="submit" class="form-save">
                    Confirmar
                </button>
            </div>
        </form>
    `);

    document.getElementById("advanceCancel").addEventListener("click", closeFormModal);

    document.getElementById("advanceForm").addEventListener("submit", event => {
        event.preventDefault();

        const newCurrent = Number(document.getElementById("advanceCurrent").value);
        const comment = document.getElementById("advanceComment").value.trim();

        if (!Number.isInteger(newCurrent) || newCurrent <= item.current) {
            showToast("Digite um progresso maior que o atual.", "error");
            return;
        }

        if (item.total && newCurrent > item.total) {
            showToast("O progresso não pode ultrapassar o total registrado!", "error");
            return;
        }

        const previous = item.current;

        item.current = newCurrent;

        if (item.status === "want") {
            item.status = "reading";
        }

        if (item.total && item.current >= item.total) {
            item.status = "completed";
        }

        item.updatedAt = new Date().toISOString();

        item.history.unshift({
            previous,
            current: newCurrent,
            comment,
            date: new Date().toISOString()
        });

        saveCollection();
        closeFormModal();
        renderAll();
    });
}

/* 16. AVALIAÇÃO PESSOAL */

function rateItem(id) {
    const item = getItem(id);

    if (!item) return;

    const options = Array.from({ length: 11 }, (_, value) => `
        <button type="button" class="rating-option ${item.personalRating === value ? "selected" : ""}" data-rating="${value}" aria-label="Nota ${value} de 10" aria-pressed="${item.personalRating === value}">
            ${value}
        </button>
    `).join("");

    openFormModal(`
        <h2>Avaliação pessoal</h2>
        <p class="form-description">Escolha uma nota de 0 a 10 para ${escapeHTML(item.title)}.</p>
        <div class="rating-options">${options}</div>
        <div class="form-actions">
            <button type="button" class="form-cancel" id="ratingRemove">Remover nota</button>
            <button type="button" class="form-save" id="ratingClose">Concluir</button>
        </div>
    `);

    document.querySelectorAll("[data-rating]").forEach(button => {
        button.addEventListener("click", () => {
            item.personalRating = Number(button.dataset.rating);
            saveCollection();
            renderAll();
            if (document.getElementById("detailsModal").classList.contains("active")) {
                openDetails(id);
            }
            document.querySelectorAll("[data-rating]").forEach(option => {
                option.classList.remove("selected");
                option.setAttribute("aria-pressed", "false");
            });
            button.classList.add("selected");
            button.setAttribute("aria-pressed", "true");
            showToast("Avaliação atualizada! ♡", "success");
        });
    });

    document.getElementById("ratingRemove").addEventListener("click", () => {
        item.personalRating = null;
        saveCollection();
        renderAll();
        closeFormModal();
        if (document.getElementById("detailsModal").classList.contains("active")) {
            openDetails(id);
        }
        showToast("Avaliação removida.", "info");
    });

    document.getElementById("ratingClose").addEventListener("click", closeFormModal);
}


function editItem(id) {
    const item = getItem(id);

    if (!item) return;

    openFormModal(`
        <h2>Editar obra ♡</h2>
        <p class="form-description">${escapeHTML(item.title)}</p>

        <form id="editItemForm">
            <div class="form-field">
                <label for="editCurrent">Progresso atual (${getUnit(item)})</label>
                <input
                    type="number"
                    id="editCurrent"
                    min="0"
                    step="1"
                    value="${item.current || 0}"
                    required
                >
            </div>

            <div class="form-field">
                <label for="editTotal">Total de ${getUnit(item)} (opcional)</label>
                <input
                    type="number"
                    id="editTotal"
                    min="1"
                    step="1"
                    value="${item.total || ""}"
                    placeholder="Não informado"
                >
            </div>

            <div class="form-field">
                <label for="editLink">Link de leitura ou visualização (opcional)</label>
                <input
                    type="url"
                    id="editLink"
                    value="${escapeHTML(item.link || "")}"
                    placeholder="https://..."
                >
            </div>

            <div class="form-field">
                <label for="editImage">Link da imagem da capa (opcional)</label>
                <input
                    type="url"
                    id="editImage"
                    value="${escapeHTML(item.image || "")}"
                    placeholder="Cole aqui o link direto da imagem"
                >
            </div>

            <div class="form-field">
                <label for="editType">Tipo da obra</label>
                <select id="editType">
                    <option value="anime" ${item.type === "anime" ? "selected" : ""}>Anime</option>
                    <option value="manga" ${item.type === "manga" ? "selected" : ""}>Mangá</option>
                    <option value="manhwa" ${item.type === "manhwa" ? "selected" : ""}>Manhwa</option>
                </select>
            </div>

            <div class="form-field">
                <label for="editStatus">Status</label>
                <select id="editStatus">
                    <option value="want" ${item.status === "want" ? "selected" : ""}>Quero começar</option>
                    <option value="reading" ${item.status === "reading" ? "selected" : ""}>Em andamento</option>
                    <option value="paused" ${item.status === "paused" ? "selected" : ""}>Pausado</option>
                    <option value="completed" ${item.status === "completed" ? "selected" : ""}>Concluído</option>
                    <option value="dropped" ${item.status === "dropped" ? "selected" : ""}>Abandonado</option>
                </select>
            </div>

            <div class="form-field">
                <label for="editLevel">Nível</label>
                <select id="editLevel">
                    <option value="none" ${!item.hasLevel ? "selected" : ""}>Sem nível</option>
                    ${[1, 2, 3].map(level => `
                        <option value="${level}" ${item.hasLevel && item.level === level ? "selected" : ""}>
                            Nível ${level}
                        </option>
                    `).join("")}
                </select>
            </div>

            <div class="form-actions">
                <button type="button" class="form-cancel" id="editCancel">
                    Cancelar
                </button>
                <button type="submit" class="form-save">
                    Salvar alterações
                </button>
            </div>
        </form>
    `);

    document.getElementById("editCancel").addEventListener("click", closeFormModal);

    document.getElementById("editItemForm").addEventListener("submit", event => {
        event.preventDefault();

        const current = Number(document.getElementById("editCurrent").value);
        const totalValue = document.getElementById("editTotal").value.trim();
        const link = document.getElementById("editLink").value.trim();
        const image = document.getElementById("editImage").value.trim();
        const type = document.getElementById("editType").value;
        const status = document.getElementById("editStatus").value;
        const selectedLevel = document.getElementById("editLevel").value;

        const total = totalValue === "" ? null : Number(totalValue);

        if (!Number.isInteger(current) || current < 0) {
            showToast("Digite um progresso válido.", "error");
            return;
        }

        if (total !== null && (!Number.isInteger(total) || total <= 0)) {
            showToast("Digite um total válido ou deixe o campo vazio.", "error");
            return;
        }

        if (total !== null && current > total) {
            showToast("O progresso não pode ser maior que o total de episódios ou capítulos!", "error");
            return;
        }

        if (link !== "" && !/^https?:\/\/.+/i.test(link)) {
            showToast("Insira um link válido começando com http:// ou https://", "error");
            return;
        }

        if (image !== "" && !/^https?:\/\/.+/i.test(image)) {
            showToast("O link da capa precisa começar com http:// ou https://", "error");
            return;
        }

        item.current = current;
        item.total = total;
        item.link = link;
        item.image = image;
        item.type = type;
        item.hasLevel = selectedLevel !== "none";
        item.level = item.hasLevel ? Number(selectedLevel) : 1;
        item.status = status === "reading" && total !== null && current >= total
            ? "completed"
            : status;
        item.updatedAt = new Date().toISOString();

        saveCollection();
        closeFormModal();
        renderAll();
    });
}

/* 19. EXCLUIR OBRA */

function deleteItem(id) {
    const item = getItem(id);

    if (!item) return;

    showConfirm(
        "Excluir obra?",
        `Deseja realmente excluir "${item.title}" da sua coleção?`,
        { confirmText: "Excluir", danger: true },
        () => {
            collection = collection.filter(saved => saved.id !== id);
            saveCollection();
            closeDetails();
            renderAll();
            showToast("Obra removida da coleção.", "success");
        }
    );
}


/* 20. DETALHES DA OBRA */

function openDetails(id) {
    const item = getItem(id);

    if (!item) return;

    const modal = document.getElementById("detailsModal");
    const content = document.getElementById("detailsContent");

    const progress = getProgress(item);
    const unit = getUnit(item);

    content.innerHTML = `
        <div class="detail-cover-container">
            <img
                src="${escapeHTML(item.image)}"
                alt="${escapeHTML(item.title)}"
                style="width: 125px; height: 175px; object-fit: cover; border-radius: 12px; margin-bottom: 18px;"
            >
        </div>

        <h2 style="font-family: 'Playfair Display', serif; margin-bottom: 8px;">
            ${escapeHTML(item.title)}
        </h2>

        <p style="color: var(--pink); font-size: 12px; margin-bottom: 12px;">
            ${getTypeLabel(item.type)}
        </p>

        <span class="status-badge ${getStatusClass(item.status)}">
            ${getStatusLabel(item.status)}
        </span>

        <h3 style="margin-top: 22px; margin-bottom: 9px; font-size: 14px;">
            Sinopse
        </h3>

        <p style="color: var(--text-secondary); font-size: 12px; line-height: 1.7;">
            ${escapeHTML(item.synopsis)}
        </p>

        <div style="margin-top: 22px;">
            <h3 style="font-size: 14px; margin-bottom: 10px;">Meu progresso</h3>

            <p style="font-size: 12px; color: var(--text-secondary); margin-bottom: 9px;">
                ${item.current} / ${item.total || "?"} ${unit}
            </p>

            <div class="progress-bar">
                <div class="progress-fill" style="width: ${progress ?? 0}%"></div>
            </div>

            <p style="color: var(--pink); font-size: 11px; margin-top: 7px;">
                ${progress !== null ? progress + "% concluído" : "Total desconhecido"}
            </p>
        </div>

        <section class="detail-rating" aria-label="Minha avaliação">
            <div>
                <h3>Minha nota</h3>
                <p>${item.personalRating !== null ? `${item.personalRating}/10` : "Ainda não avaliada"}</p>
            </div>

            <button class="primary-button" data-action="rating" data-id="${escapeHTML(item.id)}">
                <i class="fa-solid fa-star" aria-hidden="true"></i>
                ${item.personalRating !== null ? "Alterar minha nota" : "Dar minha nota"}
            </button>
        </section>

        <div style="margin-top: 20px;">
            <p style="font-size: 12px; margin-bottom: 8px;">
                Nota original: ${item.originalRating ?? "Não disponível"}
            </p>

            <p style="font-size: 12px;">
                Nível: ${item.hasLevel ? item.level : "Sem nível"}
            </p>
        </div>

        ${item.link ? `
            <a
                href="${escapeHTML(item.link)}"
                target="_blank"
                rel="noopener noreferrer"
                style="display: block; margin-top: 20px; color: var(--pink); font-size: 12px;"
            >
                <i class="fa-solid fa-link"></i> Abrir link da obra
            </a>
        ` : ""}

        <div style="margin-top: 22px; display: flex; flex-wrap: wrap; gap: 8px;">

            <button class="primary-button" data-action="advance" data-id="${escapeHTML(item.id)}">
                +1 ${item.type === "anime" ? "episódio" : "capítulo"}
            </button>

            <button class="primary-button" data-action="edit" data-id="${escapeHTML(item.id)}">
                Editar
            </button>

            <button class="danger-button" data-action="delete" data-id="${escapeHTML(item.id)}">
                Excluir
            </button>

        </div>

        <h3 style="font-family: 'Playfair Display', serif; margin-top: 28px; margin-bottom: 15px;">
            Histórico de progresso
        </h3>

        <div>
            ${item.history.length
                ? item.history.map(entry => `
                    <div class="history-card" style="margin-bottom: 10px;">
                        <h3>${entry.previous} → ${entry.current} ${unit}</h3>
                        <p>${formatDate(entry.date)}</p>
                        ${entry.comment ? `
                            <p style="margin-top: 8px;">${escapeHTML(entry.comment)}</p>
                        ` : ""}
                    </div>
                `).join("")
                : `<p style="color: var(--text-secondary); font-size: 11px;">Nenhum registro ainda.</p>`
            }
        </div>
    `;

    modal.classList.add("active");
    document.body.style.overflow = "hidden";
}


function closeDetails() {
    document.getElementById("detailsModal").classList.remove("active");
    document.body.style.overflow = "";
}


document.getElementById("closeDetails").addEventListener("click", closeDetails);

document.getElementById("detailsModal").addEventListener("click", event => {
    if (event.target.id === "detailsModal") closeDetails();
});


/* 21. HISTÓRICO GERAL */

function renderHistory() {
    const history = collection.flatMap(item =>
        item.history.map(entry => ({
            ...entry,
            title: item.title,
            type: item.type
        }))
    );

    history.sort((a, b) =>
        new Date(b.date) - new Date(a.date)
    );

    document.getElementById("historyItems").innerHTML =
        history.length
            ? history.map(entry => `
                <div class="history-card">
                    <h3>${escapeHTML(entry.title)}</h3>

                    <p>
                        ${entry.previous} → ${entry.current}
                        ${getUnit({ type: entry.type })}
                    </p>

                    <p style="margin-top: 5px;">
                        ${formatDate(entry.date)}
                    </p>

                    ${entry.comment ? `
                        <p style="margin-top: 8px;">
                            ${escapeHTML(entry.comment)}
                        </p>
                    ` : ""}
                </div>
            `).join("")
            : emptyMessage(
                "Seu histórico está vazio.",
                "Avance um capítulo ou episódio para começar!",
                "fa-clock-rotate-left"
            );
}


/* 22. ESTATÍSTICAS */

function renderStatistics() {
    const completed = collection.filter(item =>
        item.status === "completed"
    ).length;

    const chapters = collection.reduce((total, item) =>
        item.type === "manga" || item.type === "manhwa"
            ? total + item.current
            : total,
        0
    );

    const episodes = collection.reduce((total, item) =>
        item.type === "anime"
            ? total + item.current
            : total,
        0
    );

    const ratings = collection
        .filter(item => item.personalRating !== null)
        .map(item => item.personalRating);

    const average = ratings.length
        ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
        : "0.0";

    document.getElementById("statsCompleted").textContent = completed;
    document.getElementById("statsChapters").textContent = chapters;
    document.getElementById("statsEpisodes").textContent = episodes;
    document.getElementById("statsRating").textContent = average;

    const types = {
        manga: collection.filter(item => item.type === "manga").length,
        anime: collection.filter(item => item.type === "anime").length,
        manhwa: collection.filter(item => item.type === "manhwa").length
    };

    const total = collection.length;

    document.getElementById("typeStatistics").innerHTML =
        Object.entries(types).map(([type, amount]) => {
            const percentage = total
                ? Math.round((amount / total) * 100)
                : 0;

            return `
                <div style="margin-bottom: 17px;">
                    <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 7px;">
                        <span>${getTypeLabel(type)}</span>
                        <span style="color: var(--pink);">${amount} (${percentage}%)</span>
                    </div>

                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${percentage}%"></div>
                    </div>
                </div>
            `;
        }).join("");
}


/* 23. NÍVEIS */

function renderLevels() {
    const levels = [1, 2, 3];

    document.getElementById("levelItems").innerHTML =
        levels.map(level => {
            const items = collection.filter(item => item.hasLevel && item.level === level);
            const isOpen = openLevel === level;

            return `
                <div class="level-card ${isOpen ? "open" : ""}" data-level-card="${level}">
                    <button class="level-toggle" type="button" data-level-toggle="${level}"
                        aria-expanded="${isOpen}" aria-controls="levelContent${level}">
                        <span>
                            <span class="level-name">♡ Nível ${level}</span>
                            <span class="level-count">${items.length} ${items.length === 1 ? "obra" : "obras"}</span>
                        </span>
                        <i class="fas fa-chevron-down level-chevron" aria-hidden="true"></i>
                    </button>

                    <div class="level-content" id="levelContent${level}">
                        ${items.length
                            ? items.map(createItemCard).join("")
                            : `<p style="font-size: 11px; color: var(--text-muted);">Nenhuma obra neste nível.</p>`
                        }
                    </div>
                </div>
            `;
        }).join("");

    document.querySelectorAll("[data-level-toggle]").forEach(button => {
        button.addEventListener("click", () => {
            const level = Number(button.dataset.levelToggle);
            openLevel = openLevel === level ? null : level;
            renderLevels();
        });
    });
}


/* 24. EXPORTAR BACKUP */

document.getElementById("exportBackup").addEventListener("click", () => {
    const backup = {
        application: "PinkShelf",
        version: 1,
        exportedAt: new Date().toISOString(),
        collection
    };

    const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = `pinkshelf-backup-${new Date().toISOString().slice(0, 10)}.json`;

    link.click();

    URL.revokeObjectURL(url);
});


/* 25. IMPORTAR BACKUP */

document.getElementById("importBackup").addEventListener("change", event => {
    const file = event.target.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const backup = JSON.parse(reader.result);

            const imported = Array.isArray(backup)
                ? backup
                : backup.collection;

            if (!Array.isArray(imported)) {
                throw new Error("Formato inválido.");
            }

            showConfirm(
                "Importar backup?",
                "Importar este backup substituirá sua coleção atual.",
                { confirmText: "Importar", danger: true },
                () => {
                    const normalized = imported.map(normalizeCollectionItem);

                    collection = normalized;
                    saveCollection();
                    renderAll();
                    showToast("Backup restaurado com sucesso! ♡", "success");
                }
            );

        } catch (error) {
            console.error(error);
            showToast("Não foi possível importar esse arquivo. Verifique se é um backup válido.", "error");
        }

        event.target.value = "";
    };

    reader.readAsText(file);
});


/* 26. LIMPAR COLEÇÃO */

document.getElementById("clearAll").addEventListener("click", () => {
    showConfirm(
        "Limpar coleção?",
        "Isso apagará todas as suas obras e históricos.",
        { confirmText: "Continuar", danger: true },
        () => {
            showConfirm(
                "Tem certeza?",
                "Essa ação não pode ser desfeita sem um backup.",
                { confirmText: "Limpar tudo", danger: true },
                () => {
                    collection = [];
                    saveCollection();
                    renderAll();
                    showToast("Sua coleção foi limpa.", "success");
                }
            );
        }
    );
});


/* 27. TEMA */

document.getElementById("darkMode").addEventListener("change", event => {
    const lightMode = !event.target.checked;

    document.body.classList.toggle("light-mode", lightMode);
    localStorage.setItem(THEME_KEY, lightMode ? "light" : "dark");
});

const savedTheme = localStorage.getItem(THEME_KEY);
const useLightTheme = savedTheme === "light";

document.body.classList.toggle("light-mode", useLightTheme);
document.getElementById("darkMode").checked = !useLightTheme;


/* 28. AÇÕES DOS CARDS */

document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");

    if (!button) {
        const card = event.target.closest(".anime-card[data-id]");

        if (card) openDetails(card.dataset.id);
        return;
    }

    const action = button.dataset.action;
    const id = button.dataset.id;

    if (action === "save-search") {
        addItem(Number(button.dataset.index));
        return;
    }

    if (!id) return;

    switch (action) {
        case "advance":
            advanceProgress(id);
            break;

        case "favorite":
            toggleFavorite(id);
            break;

        case "rating":
            rateItem(id);
            break;

        case "edit":
            editItem(id);
            break;

        case "details":
            openDetails(id);
            break;

        case "delete":
            deleteItem(id);
            break;

    }
});


/* 29. FUNÇÃO DE ESTADO VAZIO */

function emptyMessage(title, description, icon) {
    return `
        <div class="empty-state">
            <i class="fa-solid ${icon}"></i>
            <h3>${escapeHTML(title)}</h3>
            <p>${escapeHTML(description)}</p>
        </div>
    `;
}


/* 30. INICIALIZAÇÃO */

function initializePinkShelf() {
    renderAll();
}

initializePinkShelf();
