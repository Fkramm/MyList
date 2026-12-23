
/* =========================================
   PINKSHELF ♡
   Sistema principal
========================================= */


/* 1. CONFIGURAÇÕES */

const STORAGE_KEY = "pinkshelf_collection";

const TAG_COLORS = [
    { id: "pink-baby", label: "Rosa-bebê", color: "#ea8b8b", background: "rgba(238, 181, 200, 0.16)" },
    { id: "peach", label: "Pêssego", color: "#ecb08d", background: "rgba(234, 191, 166, 0.16)" },
    { id: "butter-yellow", label: "Amarelo-manteiga", color: "#eadb9d", background: "rgba(234, 219, 157, 0.16)" },
    { id: "mint", label: "Verde-menta", color: "#93d4b2", background: "rgba(169, 210, 189, 0.16)" },
    { id: "blue-baby", label: "Azul-bebê", color: "#93e2eb", background: "rgba(168, 201, 230, 0.16)" },
    { id: "lavender-blue", label: "Azul-lavanda", color: "#8aa9ec", background: "rgba(170, 182, 223, 0.16)" },
    { id: "lilac", label: "Lilás", color: "#ae8fda", background: "rgba(187, 168, 214, 0.16)" }
];

const coverColorCache = new Map();
let collection = loadCollection();
let searchResults = [];
let activeType = "all";
let openLevel = null;
let hideLeveledItems = true;
let editingDetailItemId = null;
let editingDetailField = null;
let manualDraft = null;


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
    const tags = Array.isArray(item.tags)
        ? item.tags.map(tag => {
            if (typeof tag === "string") {
                return { name: tag, color: "pink-baby" };
            }
            return {
                name: String(tag.name || "").trim(),
                color: tag.color === "success"
                    ? "mint"
                    : tag.color === "danger"
                        ? "peach"
                        : ["pink", "pink-dark", "pink-light", "blue-light", "blue", "blue-dark", "lavender", "orange", "gold"].includes(tag.color)
                            ? "pink-baby"
                            : (TAG_COLORS.some(option => option.id === tag.color) ? tag.color : "pink-baby")
            };
        }).filter(tag => tag.name)
        : [];

    return {
        ...item,
        id: item.id || crypto.randomUUID(),
        favorite: Boolean(item.favorite),
        personalRating: item.personalRating ?? null,
        level,
        hasLevel: typeof item.hasLevel === "boolean" ? item.hasLevel : level > 1,
        tags,
        language: ["br", "en"].includes(item.language) ? item.language : "",
        current: Number(item.current) || 0,
        total: Number.isInteger(total) && total > 0 ? total : null,
        status: item.status || "want",
        link: item.link || "",
        image: item.image || "",
        synopsis: cleanSynopsis(item.synopsis || ""),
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

function cleanSynopsis(value = "") {
    return String(value)
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/\s*\(Source:\s*MAL Rewrite\)\s*$/i, "")
        .trim();
}

function getDominantCoverColor(url) {
    if (coverColorCache.has(url)) {
        return coverColorCache.get(url);
    }

    const colorPromise = new Promise(resolve => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => {
            const sampleSize = 24;
            const canvas = document.createElement("canvas");
            canvas.width = sampleSize;
            canvas.height = sampleSize;

            const context = canvas.getContext("2d");
            if (!context || !image.naturalWidth || !image.naturalHeight) {
                resolve(null);
                return;
            }

            try {
                const scale = Math.max(
                    sampleSize / image.naturalWidth,
                    sampleSize / image.naturalHeight
                );
                const width = image.naturalWidth * scale;
                const height = image.naturalHeight * scale;

                context.drawImage(
                    image,
                    (sampleSize - width) / 2,
                    (sampleSize - height) / 2,
                    width,
                    height
                );

                const pixels = context.getImageData(0, 0, sampleSize, sampleSize).data;
                const colors = new Map();
                let fallback = null;

                for (let index = 0; index < pixels.length; index += 4) {
                    if (pixels[index + 3] < 128) continue;

                    const red = pixels[index];
                    const green = pixels[index + 1];
                    const blue = pixels[index + 2];
                    const saturation = Math.max(red, green, blue) - Math.min(red, green, blue);
                    const key = `${red >> 3},${green >> 3},${blue >> 3}`;
                    const color = colors.get(key) || {
                        count: 0,
                        red: 0,
                        green: 0,
                        blue: 0,
                        saturation: 0,
                        score: 0
                    };

                    color.count += 1;
                    color.red += red;
                    color.green += green;
                    color.blue += blue;
                    color.saturation += saturation;
                    color.score = color.count * (
                        1 + color.saturation / color.count / 255 * 0.2
                    );
                    colors.set(key, color);

                    if (!fallback || color.count > fallback.count) {
                        fallback = color;
                    }

                }

                const color = Array.from(colors.values())
                    .filter(candidate => {
                        const brightness = (
                            candidate.red + candidate.green + candidate.blue
                        ) / (candidate.count * 3);
                        return brightness >= 28 && brightness <= 238;
                    })
                    .sort((first, second) => second.score - first.score)[0] || fallback;

                resolve(color
                    ? `rgb(${Math.round(color.red / color.count)}, ${Math.round(color.green / color.count)}, ${Math.round(color.blue / color.count)})`
                    : null);
            } catch {
                resolve(null);
            }
        };
        image.onerror = () => resolve(null);
        image.src = url;
    });

    coverColorCache.set(url, colorPromise);
    return colorPromise;
}

document.addEventListener("load", event => {
    const cover = event.target;
    if (!(cover instanceof HTMLImageElement) || !cover.matches(".anime-cover")) return;

    const card = cover.closest(".anime-card");
    if (!card) return;

    const source = cover.currentSrc || cover.src;
    getDominantCoverColor(source).then(color => {
        if (!color || !card.isConnected || (cover.currentSrc || cover.src) !== source) return;

        card.style.setProperty("--cover-color", color);
        card.classList.add("has-cover-color");
    });
}, true);


function formatDate(date = new Date()) {
    return new Date(date).toLocaleDateString("pt-BR");
}


function getItem(id) {
    if (manualDraft && manualDraft.id === id) return manualDraft;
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


function getTagColor(colorId) {
    return TAG_COLORS.find(option => option.id === colorId) || TAG_COLORS[0];
}


function renderTagList(item, emptyText = "") {
    if (!item.tags?.length) {
        return emptyText ? `<span class="tags-empty">${escapeHTML(emptyText)}</span>` : "";
    }

    return `
        <div class="tag-list" aria-label="Tags da obra">
            ${item.tags.map(tag => {
                const option = getTagColor(tag.color);
                return `
                    <span
                        class="work-tag"
                        style="--tag-color: ${option.color}; --tag-background: ${option.background}"
                    >${escapeHTML(tag.name)}</span>
                `;
            }).join("")}
        </div>
    `;
}


function getLanguageFlag(language) {
    if (language === "br") {
        return `
            <svg class="language-flag" viewBox="0 0 20 14" aria-hidden="true" focusable="false">
                <rect width="20" height="14" fill="#93d4b2"/>
                <path d="M10 1.2 18.4 7 10 12.8 1.6 7Z" fill="#fff0a6"/>
                <circle cx="10" cy="7" r="3.35" fill="#5c9c7d"/>
                <path d="M6.8 6.4c2.1-.9 4.5-1 6.6-.4" fill="none" stroke="#f5c5d7" stroke-width=".5"/>
            </svg>
        `;
    }

    if (language === "en") {
        return `
            <svg class="language-flag" viewBox="0 0 20 14" aria-hidden="true" focusable="false">
                <rect width="20" height="14" fill="#f5c5d7"/>
                <path fill="#ea8b8b" d="M0 0h20v1.1H0z M0 2.15h20v1.1H0z M0 4.3h20v1.1H0z M0 6.45h20v1.1H0z M0 8.6h20v1.1H0z M0 10.75h20v1.1H0z M0 12.9h20v1.1H0z"/>
                <rect width="8" height="7.5" fill="#5c9c7d"/>
                <g fill="#f5c5d7">
                    <circle cx="1.2" cy="1" r=".3"/><circle cx="3" cy="1" r=".3"/><circle cx="4.8" cy="1" r=".3"/><circle cx="6.6" cy="1" r=".3"/>
                    <circle cx="2.1" cy="2.5" r=".3"/><circle cx="3.9" cy="2.5" r=".3"/><circle cx="5.7" cy="2.5" r=".3"/>
                    <circle cx="1.2" cy="4" r=".3"/><circle cx="3" cy="4" r=".3"/><circle cx="4.8" cy="4" r=".3"/><circle cx="6.6" cy="4" r=".3"/>
                    <circle cx="2.1" cy="5.5" r=".3"/><circle cx="3.9" cy="5.5" r=".3"/><circle cx="5.7" cy="5.5" r=".3"/>
                </g>
            </svg>
        `;
    }

    return "";
}


function renderLanguageTag(item, interactive = false) {
    const language = item.language;
    const flag = getLanguageFlag(language);
    const label = language === "br"
        ? "Português (BR)"
        : language === "en"
            ? "English (EN)"
            : "Definir idioma";

    if (!interactive && !language) return "";

    const content = flag || '<i class="fa-solid fa-globe" aria-hidden="true"></i>';

    return interactive
        ? `
            <button
                type="button"
                class="language-tag"
                data-action="toggle-language"
                data-language="${language}"
                data-id="${escapeHTML(item.id)}"
                aria-label="${language ? `Idioma: ${label}. Alternar idioma` : "Definir idioma da obra"}"
                title="${language ? `Idioma: ${label}. Clique para alternar` : "Definir idioma"}"
            >${content}</button>
        `
        : `<span class="language-tag" data-language="${language}" role="img" aria-label="Idioma: ${label}" title="Idioma: ${label}">${content}</span>`;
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

function showPage(pageId, statusFilter = null) {
    const page = document.getElementById(pageId);

    if (!page) return;

    if (pageId === "library") {
        const statusSelect = document.getElementById("statusFilter");
        if (statusSelect) {
            statusSelect.value = statusFilter || "all";
        }
    }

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
        showPage(
            pageButton.dataset.page,
            pageButton.dataset.statusFilter || null
        );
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
    manualDraft = {
        id: "manual-draft-" + crypto.randomUUID(),
        malId: "manual-" + crypto.randomUUID(),
        title: "Nova obra",
        image: "",
        synopsis: "",
        type: "manga",
        originalRating: null,
        total: null,
        current: 0,
        favorite: false,
        personalRating: null,
        level: 1,
        hasLevel: false,
        tags: [],
        language: "",
        status: "want",
        link: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        history: []
    };
    editingDetailItemId = manualDraft.id;
    editingDetailField = "title";
    openManualDetails(manualDraft);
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

        synopsis: cleanSynopsis(item.synopsis || "Sinopse não disponível."),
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
        tags: [],
        language: "",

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
            ${item.image ? `
                <img
                    class="anime-cover"
                    src="${escapeHTML(item.image)}"
                    alt="${escapeHTML(item.title)}"
                    loading="lazy"
                    data-action="change-cover"
                    data-id="${escapeHTML(item.id)}"
                    title="Clique para alterar a capa"
                >
            ` : `
                <button
                    type="button"
                    class="anime-cover anime-cover-placeholder"
                    data-action="change-cover"
                    data-id="${escapeHTML(item.id)}"
                    aria-label="Adicionar capa para ${escapeHTML(item.title)}"
                    title="Adicionar capa"
                >
                    <i class="fa-regular fa-image" aria-hidden="true"></i>
                    <span>Adicionar capa</span>
                </button>
            `}

            <div class="anime-info">
                <div class="anime-card-heading">
                    <h3 class="anime-title">
                        ${escapeHTML(item.title)}
                    </h3>

                    <div class="anime-card-subtitle">
                        <span class="anime-type">
                            ${getTypeLabel(item.type)}
                        </span>

                        ${renderDetailField(
                            item,
                            "status",
                            "",
                            `<span class="status-badge ${getStatusClass(item.status)}">${getStatusLabel(item.status)}</span>`,
                            `<select id="detailEdit-status" aria-label="Status">
                                <option value="want" ${item.status === "want" ? "selected" : ""}>Quero começar</option>
                                <option value="reading" ${item.status === "reading" ? "selected" : ""}>Em andamento</option>
                                <option value="paused" ${item.status === "paused" ? "selected" : ""}>Pausado</option>
                                <option value="completed" ${item.status === "completed" ? "selected" : ""}>Concluído</option>
                                <option value="dropped" ${item.status === "dropped" ? "selected" : ""}>Abandonado</option>
                            </select>`
                        )}
                    </div>
                </div>

                <div class="anime-card-meta">
                    <div class="anime-card-ratings">
                        ${originalRating}
                        ${ownRating}
                    </div>

                    <div class="anime-card-labels">
                        ${item.hasLevel ? `
                            <span class="level-badge level-${item.level}">
                                Nível ${item.level}
                            </span>
                        ` : ""}

                        ${renderLanguageTag(item)}
                        ${renderTagList(item)}
                    </div>
                </div>

                <div class="anime-progress">
                    ${progressHTML}
                </div>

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


function openTagsEditor(id) {
    const item = getItem(id);
    if (!item) return;

    openFormModal(`
        <h2>Tags da obra ♡</h2>
        <p class="form-description">Crie suas próprias etiquetas e escolha uma cor.</p>

        <div class="tag-editor-existing" id="tagEditorExisting">
            ${item.tags?.length ? item.tags.map((tag, index) => {
                const option = getTagColor(tag.color);
                return `
                    <div class="tag-editor-row">
                        <span class="work-tag" style="--tag-color: ${option.color}; --tag-background: ${option.background}">
                            ${escapeHTML(tag.name)}
                        </span>
                        <button type="button" class="tag-remove" data-tag-remove="${index}" aria-label="Remover tag ${escapeHTML(tag.name)}">
                            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                        </button>
                    </div>
                `;
            }).join("") : `<p class="tags-empty">Nenhuma tag criada ainda.</p>`}
        </div>

        <div class="tag-editor-form">
            <div class="form-field">
                <label for="tagName">Nova tag</label>
                <input type="text" id="tagName" maxlength="24" placeholder="Ex.: favorito da temporada">
            </div>

            <div class="form-field">
                <span class="tag-color-label">Cor da tag</span>
                <div class="tag-color-options" role="radiogroup" aria-label="Cor da tag">
                    ${TAG_COLORS.map((option, index) => `
                        <button
                            type="button"
                            class="tag-color-option ${index === 0 ? "selected" : ""}"
                            data-tag-color="${option.id}"
                            style="--tag-color: ${option.color}; --tag-background: ${option.background}"
                            role="radio"
                            aria-checked="${index === 0}"
                            aria-label="${option.label}"
                            title="${option.label}"
                        ></button>
                    `).join("")}
                </div>
            </div>

            <button type="button" class="primary-button" id="tagAdd">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
                Adicionar tag
            </button>
        </div>

        <div class="form-actions">
            <button type="button" class="form-save" id="tagEditorDone">Concluir</button>
        </div>
    `);

    let selectedColor = "pink-baby";

    document.querySelectorAll("[data-tag-color]").forEach(button => {
        button.addEventListener("click", () => {
            selectedColor = button.dataset.tagColor;
            document.querySelectorAll("[data-tag-color]").forEach(option => {
                option.classList.remove("selected");
                option.setAttribute("aria-checked", "false");
            });
            button.classList.add("selected");
            button.setAttribute("aria-checked", "true");
        });
    });

    document.querySelectorAll("[data-tag-remove]").forEach(button => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.tagRemove);
            item.tags.splice(index, 1);
            if (manualDraft && manualDraft.id === id) {
                openTagsEditor(id);
            } else {
                saveCollection();
                renderAll();
                openTagsEditor(id);
                if (document.getElementById("detailsModal").classList.contains("active")) {
                    openDetails(id);
                }
            }
        });
    });

    document.getElementById("tagAdd").addEventListener("click", () => {
        const input = document.getElementById("tagName");
        const name = input.value.trim();

        if (!name) {
            showToast("Digite o nome da tag.", "error");
            input.focus();
            return;
        }

        const duplicate = item.tags.some(tag =>
            tag.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR")
        );

        if (duplicate) {
            showToast("Essa tag já existe nesta obra.", "info");
            input.focus();
            return;
        }

        item.tags.push({ name, color: selectedColor });

        if (!(manualDraft && manualDraft.id === id)) {
            saveCollection();
            renderAll();
        }

        openTagsEditor(id);

        if (document.getElementById("detailsModal").classList.contains("active")) {
            openDetails(id);
        }
    });

    document.getElementById("tagEditorDone").addEventListener("click", () => {
        if (!(manualDraft && manualDraft.id === id)) {
            saveCollection();
            renderAll();
        }
        closeFormModal();
        if (document.getElementById("detailsModal").classList.contains("active")) {
            openDetails(id);
        }
    });
}


function changeCover(id) {
    const item = getItem(id);

    if (!item) return;

    const image = window.prompt(
        "Cole o link direto da nova imagem da capa:",
        item.image || ""
    );

    if (image === null) return;

    const imageUrl = image.trim();

    if (imageUrl !== "" && !/^https?:\/\/.+/i.test(imageUrl)) {
        showToast("O link da capa precisa começar com http:// ou https://", "error");
        return;
    }

    item.image = imageUrl;
    item.updatedAt = new Date().toISOString();

    if (manualDraft && manualDraft.id === id) {
        openManualDetails(item);
        showToast(imageUrl ? "Capa atualizada! ♡" : "Capa removida.", "success");
        return;
    }

    saveCollection();
    renderAll();

    if (document.getElementById("detailsModal").classList.contains("active")) {
        openDetails(id);
    }

    showToast(imageUrl ? "Capa atualizada! ♡" : "Capa removida.", "success");
}


function editItem(id) {
    const item = getItem(id);

    if (!item) return;

    openFormModal(`
        <h2>Editar obra ♡</h2>
        <p class="form-description">Atualize todas as informações da obra.</p>

        <form id="editItemForm">
            <div class="form-field">
                <label for="editTitle">Nome da obra</label>
                <input
                    type="text"
                    id="editTitle"
                    value="${escapeHTML(item.title)}"
                    required
                >
            </div>

            <div class="form-field">
                <label for="editSynopsis">Sinopse</label>
                <textarea
                    id="editSynopsis"
                    rows="4"
                    placeholder="Sobre o que é essa obra?"
                >${escapeHTML(item.synopsis || "")}</textarea>
            </div>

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
                <label for="editLanguage">Idioma da obra</label>
                <select id="editLanguage">
                    <option value="" ${!item.language ? "selected" : ""}>Não definido</option>
                    <option value="br" ${item.language === "br" ? "selected" : ""}>Português (BR)</option>
                    <option value="en" ${item.language === "en" ? "selected" : ""}>English (EN)</option>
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

        const title = document.getElementById("editTitle").value.trim();
        const synopsis = document.getElementById("editSynopsis").value.trim();
        const current = Number(document.getElementById("editCurrent").value);
        const totalValue = document.getElementById("editTotal").value.trim();
        const link = document.getElementById("editLink").value.trim();
        const image = document.getElementById("editImage").value.trim();
        const type = document.getElementById("editType").value;
        const language = document.getElementById("editLanguage").value;
        const status = document.getElementById("editStatus").value;
        const selectedLevel = document.getElementById("editLevel").value;

        const total = totalValue === "" ? null : Number(totalValue);

        if (!title) {
            showToast("Digite o nome da obra.", "error");
            return;
        }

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

        item.title = title;
        item.synopsis = synopsis;
        item.current = current;
        item.total = total;
        item.link = link;
        item.image = image;
        item.type = type;
        item.language = language;
        item.hasLevel = selectedLevel !== "none";
        item.level = item.hasLevel ? Number(selectedLevel) : 1;
        item.status = status === "reading" && total !== null && current >= total
            ? "completed"
            : status;
        item.updatedAt = new Date().toISOString();

        saveCollection();
        closeFormModal();
        renderAll();
        if (document.getElementById("detailsModal").classList.contains("active")) {
            openDetails(id);
        }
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

function renderDetailField(item, field, label, display, editor) {
    const isEditing = editingDetailItemId === item.id && editingDetailField === field;
    const accessibleLabel = label || {
        title: "nome da obra",
        type: "tipo",
        level: "nível",
        status: "status",
        current: "progresso",
        synopsis: "sinopse"
    }[field];

    return `
        <div class="detail-inline-field detail-inline-${field}">
            ${label ? `<span class="detail-inline-label">${label}</span>` : ""}
            <div class="detail-inline-content">
                ${isEditing ? `
                    <div class="detail-inline-editor">
                        ${editor}
                        <div class="detail-inline-actions">
                            <button
                                type="button"
                                class="detail-inline-action detail-inline-save"
                                data-action="save-detail-field"
                                data-id="${escapeHTML(item.id)}"
                                data-field="${field}"
                                aria-label="Salvar ${accessibleLabel}"
                                title="Salvar"
                            >
                                <i class="fa-solid fa-check" aria-hidden="true"></i>
                            </button>
                            <button
                                type="button"
                                class="detail-inline-action detail-inline-cancel"
                                data-action="cancel-detail-field"
                                data-id="${escapeHTML(item.id)}"
                                aria-label="Cancelar edição"
                                title="Cancelar"
                            >
                                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                            </button>
                        </div>
                    </div>
                ` : `
                    <div
                        class="detail-inline-display"
                        data-action="edit-detail-field"
                        data-id="${escapeHTML(item.id)}"
                        data-field="${field}"
                        role="button"
                        tabindex="0"
                        aria-label="Editar ${accessibleLabel}"
                    >
                        ${display}
                    </div>
                `}
            </div>
        </div>
    `;
}


function renderDetailNumber(item, field, value, label) {
    const isEditing = editingDetailItemId === item.id && editingDetailField === field;
    const valueText = value === null ? "" : String(value);

    if (!isEditing) {
        return `
            <button
                type="button"
                class="detail-progress-number"
                data-action="edit-detail-field"
                data-id="${escapeHTML(item.id)}"
                data-field="${field}"
                aria-label="Editar ${label}"
                title="Editar ${label}"
            >${value === null ? "?" : value}</button>
        `;
    }

    return `
        <span class="detail-number-editor">
            <input
                type="number"
                class="detail-number-input"
                id="detailEdit-${field}"
                value="${escapeHTML(valueText)}"
                min="${field === "total" ? 1 : 0}"
                ${field === "current" && item.total ? `max="${item.total}"` : ""}
                step="1"
                ${field === "current" ? "required" : ""}
                aria-label="${escapeHTML(label)}"
                style="width: ${Math.max(valueText.length, 2)}ch"
            >
            <span class="detail-number-actions">
                <button
                    type="button"
                    class="detail-inline-action detail-inline-save"
                    data-action="save-detail-field"
                    data-id="${escapeHTML(item.id)}"
                    data-field="${field}"
                    aria-label="Salvar ${escapeHTML(label)}"
                    title="Salvar"
                >
                    <i class="fa-solid fa-check" aria-hidden="true"></i>
                </button>
                <button
                    type="button"
                    class="detail-inline-action"
                    data-action="cancel-detail-field"
                    data-id="${escapeHTML(item.id)}"
                    aria-label="Cancelar edição"
                    title="Cancelar"
                >
                    <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
            </span>
        </span>
    `;
}


function renderOriginalRating(item) {
    const isEditing = editingDetailItemId === item.id && editingDetailField === "originalRating";

    if (!isEditing) {
        return `
            <button
                type="button"
                class="detail-original-rating"
                data-action="edit-detail-field"
                data-id="${escapeHTML(item.id)}"
                data-field="originalRating"
                aria-label="Editar nota geral"
                title="Editar nota geral"
            >
                <i class="fa-solid fa-star" aria-hidden="true"></i>
                <span>${escapeHTML(item.originalRating ?? "—")}</span>
            </button>
        `;
    }

    return `
        <span class="detail-number-editor detail-original-rating-editor">
            <i class="fa-solid fa-star" aria-hidden="true"></i>
            <input
                type="number"
                class="detail-number-input"
                id="detailEdit-originalRating"
                value="${escapeHTML(item.originalRating ?? "")}"
                min="0"
                max="10"
                step="0.1"
                aria-label="Nota geral de 0 a 10"
                style="width: 4ch"
            >
            <span class="detail-number-actions">
                <button
                    type="button"
                    class="detail-inline-action detail-inline-save"
                    data-action="save-detail-field"
                    data-id="${escapeHTML(item.id)}"
                    data-field="originalRating"
                    aria-label="Salvar nota geral"
                    title="Salvar"
                >
                    <i class="fa-solid fa-check" aria-hidden="true"></i>
                </button>
                <button
                    type="button"
                    class="detail-inline-action"
                    data-action="cancel-detail-field"
                    data-id="${escapeHTML(item.id)}"
                    aria-label="Cancelar edição"
                    title="Cancelar"
                >
                    <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
            </span>
        </span>
    `;
}


function saveDetailField(id, field) {
    const item = getItem(id);
    const input = document.getElementById(`detailEdit-${field}`);

    if (!item || !input) return;

    const value = input.value.trim();

    if (field === "title") {
        if (!value) {
            showToast("Digite o nome da obra.", "error");
            input.focus();
            return;
        }
        item.title = value;
    } else if (field === "type") {
        if (!["anime", "manga", "manhwa"].includes(value)) {
            showToast("Selecione um tipo válido.", "error");
            input.focus();
            return;
        }
        item.type = value;
    } else if (field === "status") {
        if (!["want", "reading", "paused", "completed", "dropped"].includes(value)) {
            showToast("Selecione um status válido.", "error");
            input.focus();
            return;
        }
        item.status = value;
    } else if (field === "level") {
        if (value !== "none" && !["1", "2", "3"].includes(value)) {
            showToast("Selecione um nível válido.", "error");
            input.focus();
            return;
        }
        item.hasLevel = value !== "none";
        item.level = item.hasLevel ? Number(value) : 1;
    } else if (field === "current") {
        if (!value) {
            showToast("Digite um progresso válido.", "error");
            input.focus();
            return;
        }
        const current = Number(value);
        if (!Number.isInteger(current) || current < 0) {
            showToast("Digite um progresso válido.", "error");
            input.focus();
            return;
        }
        if (item.total && current > item.total) {
            showToast("O progresso não pode ser maior que o total registrado.", "error");
            input.focus();
            return;
        }
        item.current = current;
        if (item.total && current >= item.total) {
            item.status = "completed";
        } else if (item.status === "completed") {
            item.status = "reading";
        }
    } else if (field === "total") {
        const total = value === "" ? null : Number(value);
        if (total !== null && (!Number.isInteger(total) || total < 1)) {
            showToast("Digite um total válido ou deixe o campo vazio.", "error");
            input.focus();
            return;
        }
        if (total !== null && item.current > total) {
            showToast("O total não pode ser menor que o progresso atual.", "error");
            input.focus();
            return;
        }
        item.total = total;
        if (total !== null && item.current >= total) {
            item.status = "completed";
        } else if (item.status === "completed") {
            item.status = "reading";
        }
    } else if (field === "originalRating") {
        const rating = value === "" ? null : Number(value);
        if (rating !== null && (!Number.isFinite(rating) || rating < 0 || rating > 10)) {
            showToast("A nota deve estar entre 0 e 10.", "error");
            input.focus();
            return;
        }
        item.originalRating = rating;
    } else if (field === "synopsis") {
        item.synopsis = value;
    } else {
        return;
    }

    item.updatedAt = new Date().toISOString();
    editingDetailItemId = null;
    editingDetailField = null;

    if (manualDraft && manualDraft.id === id) {
        openManualDetails(item);
        showToast("Informação atualizada! ♡", "success");
        return;
    }

    saveCollection();
    renderAll();
    openDetails(id);
    showToast("Informação atualizada! ♡", "success");
}


function openManualDetails(item) {
    const modal = document.getElementById("detailsModal");
    const content = document.getElementById("detailsContent");
    const progress = getProgress(item);
    const unit = getUnit(item);

    content.innerHTML = `
        <div class="detail-cover-container">
            ${item.image ? `
                <img
                    class="detail-cover editable-cover"
                    src="${escapeHTML(item.image)}"
                    alt="${escapeHTML(item.title)}"
                    data-action="change-cover"
                    data-id="${escapeHTML(item.id)}"
                    title="Clique para alterar a capa"
                    style="width: 125px; height: 175px; object-fit: cover; border-radius: 12px; margin-bottom: 18px;"
                >
            ` : `
                <button
                    type="button"
                    class="manual-cover-placeholder"
                    data-action="change-cover"
                    data-id="${escapeHTML(item.id)}"
                    aria-label="Adicionar capa"
                    title="Adicionar capa"
                >
                    <i class="fa-regular fa-image" aria-hidden="true"></i>
                    <span>Adicionar capa</span>
                </button>
            `}
        </div>

        <div class="detail-title-row">
            ${renderDetailField(
                item,
                "title",
                "",
                `<h2 class="detail-inline-title">${escapeHTML(item.title)}</h2>`,
                `<input type="text" id="detailEdit-title" value="${escapeHTML(item.title)}" required aria-label="Nome da obra">`
            )}
            ${renderOriginalRating(item)}
        </div>

        <div class="detail-meta-row">
            ${renderDetailField(
                item,
                "type",
                "",
                `<span class="detail-inline-type">${getTypeLabel(item.type)}</span>`,
                `<select id="detailEdit-type" aria-label="Tipo da obra">
                    <option value="anime" ${item.type === "anime" ? "selected" : ""}>Anime</option>
                    <option value="manga" ${item.type === "manga" ? "selected" : ""}>Mangá</option>
                    <option value="manhwa" ${item.type === "manhwa" ? "selected" : ""}>Manhwa</option>
                </select>`
            )}
            ${renderDetailField(
                item,
                "level",
                "",
                `<span class="detail-level-badge ${item.hasLevel ? `level-${item.level}` : "level-none"}">${item.hasLevel ? `Nível ${item.level}` : "Sem nível"}</span>`,
                `<select id="detailEdit-level" aria-label="Nível da obra">
                    <option value="none" ${!item.hasLevel ? "selected" : ""}>Sem nível</option>
                    ${[1, 2, 3].map(level => `
                        <option value="${level}" ${item.hasLevel && item.level === level ? "selected" : ""}>Nível ${level}</option>
                    `).join("")}
                </select>`
            )}
        </div>

        ${renderDetailField(
            item,
            "status",
            "",
            `<span class="status-badge ${getStatusClass(item.status)}">${getStatusLabel(item.status)}</span>`,
            `<select id="detailEdit-status" aria-label="Status">
                <option value="want" ${item.status === "want" ? "selected" : ""}>Quero começar</option>
                <option value="reading" ${item.status === "reading" ? "selected" : ""}>Em andamento</option>
                <option value="paused" ${item.status === "paused" ? "selected" : ""}>Pausado</option>
                <option value="completed" ${item.status === "completed" ? "selected" : ""}>Concluído</option>
                <option value="dropped" ${item.status === "dropped" ? "selected" : ""}>Abandonado</option>
            </select>`
        )}

        <section class="detail-tags-section" aria-label="Tags da obra">
            ${renderLanguageTag(item, true)}
            ${renderTagList(item, "Sem tags")}
            <button type="button" class="tag-add-button" data-action="tags" data-id="${escapeHTML(item.id)}"
                aria-label="${item.tags?.length ? "Gerenciar tags" : "Adicionar tag"}"
                title="${item.tags?.length ? "Gerenciar tags" : "Adicionar tag"}">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
            </button>
        </section>

        <h3 style="margin-top: 22px; margin-bottom: 9px; font-size: 14px;">Sinopse</h3>

        ${renderDetailField(
            item,
            "synopsis",
            "",
            `<p class="detail-inline-synopsis-text">${escapeHTML(item.synopsis || "Sinopse não informada.")}</p>`,
            `<textarea id="detailEdit-synopsis" rows="4" aria-label="Sinopse">${escapeHTML(item.synopsis || "")}</textarea>`
        )}

        <div style="margin-top: 22px;">
            <h3 style="font-size: 14px; margin-bottom: 10px;">Meu progresso</h3>
            <div class="detail-inline-progress" aria-label="Meu progresso">
                ${renderDetailNumber(item, "current", item.current, `${item.type === "anime" ? "episódio" : "capítulo"} atual`)}
                <span aria-hidden="true">/</span>
                ${renderDetailNumber(item, "total", item.total, `total de ${unit}`)}
                <span>${unit}</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${progress ?? 0}%"></div>
            </div>
            <p style="color: var(--pink); font-size: 11px; margin-top: 7px;">
                ${progress !== null ? progress + "% concluído" : "Total desconhecido"}
            </p>
        </div>

        <div class="manual-detail-fields">
            <div class="form-field">
                <label for="manualDetailLink">Link para assistir ou ler</label>
                <input
                    type="url"
                    id="manualDetailLink"
                    value="${escapeHTML(item.link)}"
                    placeholder="https://..."
                >
            </div>
        </div>

        <div class="manual-detail-actions">
            <button type="button" class="form-cancel" data-action="manual-cancel">Cancelar</button>
            <button type="button" class="form-save" data-action="manual-add" data-id="${escapeHTML(item.id)}">
                Adicionar à coleção
            </button>
        </div>
    `;

    modal.classList.add("active");
    document.body.style.overflow = "hidden";

    const linkInput = document.getElementById("manualDetailLink");
    if (linkInput) {
        linkInput.addEventListener("input", () => {
            item.link = linkInput.value.trim();
        });
    }

    const titleInput = document.getElementById("detailEdit-title");
    if (titleInput) {
        titleInput.addEventListener("input", () => {
            item.title = titleInput.value.trim();
        });
        if (editingDetailItemId === item.id && editingDetailField === "title") {
            titleInput.focus();
            titleInput.select();
        }
    }
}


function addManualDraft(id) {
    if (!manualDraft || manualDraft.id !== id) return;

    const title = manualDraft.title.trim();
    const linkInput = document.getElementById("manualDetailLink");
    const link = linkInput ? linkInput.value.trim() : "";

    if (!title || title === "Nova obra") {
        showToast("Digite o nome da obra.", "error");
        editingDetailItemId = manualDraft.id;
        editingDetailField = "title";
        openManualDetails(manualDraft);
        const titleInput = document.getElementById("detailEdit-title");
        if (titleInput) titleInput.focus();
        return;
    }

    if (link && !/^https?:\/\/.+/i.test(link)) {
        showToast("O link da obra precisa começar com http:// ou https://", "error");
        if (linkInput) linkInput.focus();
        return;
    }

    const exists = collection.some(item =>
        item.title.trim().toLowerCase() === title.toLowerCase() &&
        item.type === manualDraft.type
    );

    if (exists) {
        showToast("Essa obra já está na sua coleção! ♡", "info");
        return;
    }

    const newItem = {
        ...manualDraft,
        title,
        synopsis: manualDraft.synopsis.trim() || "Sinopse não informada.",
        link,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    collection.unshift(newItem);
    manualDraft = null;
    editingDetailItemId = null;
    editingDetailField = null;
    saveCollection();
    closeDetails();
    renderAll();
    showPage("library");
    showToast("Obra adicionada à sua coleção! ♡", "success");
}


function openDetails(id) {
    const item = getItem(id);

    if (!item) return;
    if (manualDraft && manualDraft.id === id) {
        openManualDetails(item);
        return;
    }

    if (editingDetailItemId !== id) {
        editingDetailItemId = null;
        editingDetailField = null;
    }

    const modal = document.getElementById("detailsModal");
    const content = document.getElementById("detailsContent");

    const progress = getProgress(item);
    const unit = getUnit(item);

    content.innerHTML = `
        <div class="detail-cover-container">
            ${item.image ? `
                <img
                    class="detail-cover editable-cover"
                    src="${escapeHTML(item.image)}"
                    alt="${escapeHTML(item.title)}"
                    data-action="change-cover"
                    data-id="${escapeHTML(item.id)}"
                    title="Clique para alterar a capa"
                    style="width: 125px; height: 175px; object-fit: cover; border-radius: 12px; margin-bottom: 18px;"
                >
            ` : `
                <button
                    type="button"
                    class="manual-cover-placeholder"
                    data-action="change-cover"
                    data-id="${escapeHTML(item.id)}"
                    aria-label="Adicionar capa"
                    title="Adicionar capa"
                >
                    <i class="fa-regular fa-image" aria-hidden="true"></i>
                    <span>Adicionar capa</span>
                </button>
            `}
        </div>

        <div class="detail-title-row">
            ${renderDetailField(
                item,
                "title",
                "",
                `<h2 class="detail-inline-title">${escapeHTML(item.title)}</h2>`,
                `<input type="text" id="detailEdit-title" value="${escapeHTML(item.title)}" required aria-label="Nome da obra">`
            )}
            ${renderOriginalRating(item)}
            ${item.personalRating !== null ? `
                <span class="detail-personal-rating" aria-label="Minha nota: ${item.personalRating} de 10">
                    <i class="fa-solid fa-star" aria-hidden="true"></i>
                    <span>${item.personalRating}/10</span>
                </span>
            ` : ""}
        </div>

        <div class="detail-meta-row">
            ${renderDetailField(
                item,
                "type",
                "",
                `<span class="detail-inline-type">${getTypeLabel(item.type)}</span>`,
                `<select id="detailEdit-type" aria-label="Tipo da obra">
                    <option value="anime" ${item.type === "anime" ? "selected" : ""}>Anime</option>
                    <option value="manga" ${item.type === "manga" ? "selected" : ""}>Mangá</option>
                    <option value="manhwa" ${item.type === "manhwa" ? "selected" : ""}>Manhwa</option>
                </select>`
            )}
            ${renderDetailField(
                item,
                "level",
                "",
                `<span class="detail-level-badge ${item.hasLevel ? `level-${item.level}` : "level-none"}">${item.hasLevel ? `Nível ${item.level}` : "Sem nível"}</span>`,
                `<select id="detailEdit-level" aria-label="Nível da obra">
                    <option value="none" ${!item.hasLevel ? "selected" : ""}>Sem nível</option>
                    ${[1, 2, 3].map(level => `
                        <option value="${level}" ${item.hasLevel && item.level === level ? "selected" : ""}>Nível ${level}</option>
                    `).join("")}
                </select>`
            )}
        </div>

        ${renderDetailField(
            item,
            "status",
            "",
            `<span class="status-badge ${getStatusClass(item.status)}">${getStatusLabel(item.status)}</span>`,
            `<select id="detailEdit-status" aria-label="Status">
                <option value="want" ${item.status === "want" ? "selected" : ""}>Quero começar</option>
                <option value="reading" ${item.status === "reading" ? "selected" : ""}>Em andamento</option>
                <option value="paused" ${item.status === "paused" ? "selected" : ""}>Pausado</option>
                <option value="completed" ${item.status === "completed" ? "selected" : ""}>Concluído</option>
                <option value="dropped" ${item.status === "dropped" ? "selected" : ""}>Abandonado</option>
            </select>`
        )}

        <section class="detail-tags-section" aria-label="Tags da obra">
            ${renderLanguageTag(item, true)}
            ${renderTagList(item, "Sem tags")}
            <button type="button" class="tag-add-button" data-action="tags" data-id="${escapeHTML(item.id)}"
                aria-label="${item.tags?.length ? "Gerenciar tags" : "Adicionar tag"}"
                title="${item.tags?.length ? "Gerenciar tags" : "Adicionar tag"}">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
            </button>
        </section>

        <h3 style="margin-top: 22px; margin-bottom: 9px; font-size: 14px;">
            Sinopse
        </h3>

        ${renderDetailField(
            item,
            "synopsis",
            "",
            `<p class="detail-inline-synopsis-text">${escapeHTML(item.synopsis || "Sinopse não informada.")}</p>`,
            `<textarea id="detailEdit-synopsis" rows="4" aria-label="Sinopse">${escapeHTML(item.synopsis || "")}</textarea>`
        )}

        <div style="margin-top: 22px;">
            <h3 style="font-size: 14px; margin-bottom: 10px;">Meu progresso</h3>

            <div class="detail-inline-progress" aria-label="Meu progresso">
                ${renderDetailNumber(item, "current", item.current, `${item.type === "anime" ? "episódio" : "capítulo"} atual`)}
                <span aria-hidden="true">/</span>
                ${renderDetailNumber(item, "total", item.total, `total de ${unit}`)}
                <span>${unit}</span>
            </div>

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
    editingDetailItemId = null;
    editingDetailField = null;
    manualDraft = null;
}


function toggleItemLanguage(id) {
    const item = getItem(id);
    if (!item) return;

    item.language = item.language === "br"
        ? "en"
        : item.language === "en"
            ? ""
            : "br";

    if (!manualDraft || manualDraft.id !== id) {
        saveCollection();
    }

    renderAll();

    if (document.getElementById("detailsModal").classList.contains("active")) {
        openDetails(id);
    }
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

document.body.classList.remove("light-mode");
localStorage.removeItem("pinkshelf_theme");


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

    if (action === "manual-cancel") {
        closeDetails();
        return;
    }

    if (!id) return;

    switch (action) {
        case "manual-add":
            addManualDraft(id);
            break;

        case "change-cover":
            changeCover(id);
            break;

        case "edit-detail-field":
            editingDetailItemId = id;
            editingDetailField = button.dataset.field;
            openDetails(id);
            const detailInput = document.getElementById(`detailEdit-${editingDetailField}`);
            if (detailInput) detailInput.focus();
            break;

        case "cancel-detail-field":
            editingDetailItemId = null;
            editingDetailField = null;
            openDetails(id);
            break;

        case "save-detail-field":
            saveDetailField(id, button.dataset.field);
            break;

        case "advance":
            advanceProgress(id);
            break;

        case "favorite":
            toggleFavorite(id);
            break;

        case "rating":
            rateItem(id);
            break;

        case "tags":
            openTagsEditor(id);
            break;

        case "toggle-language":
            toggleItemLanguage(id);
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

document.addEventListener("keydown", event => {
    if (event.target.matches(".detail-number-input")) {
        if (event.key === "Enter") {
            event.preventDefault();
            saveDetailField(editingDetailItemId, editingDetailField);
        } else if (event.key === "Escape") {
            event.preventDefault();
            const id = editingDetailItemId;
            editingDetailItemId = null;
            editingDetailField = null;
            openDetails(id);
        }
        return;
    }

    if (event.key !== "Enter" && event.key !== " ") return;

    const field = event.target.closest('[data-action="edit-detail-field"]');
    if (!field) return;

    event.preventDefault();
    editingDetailItemId = field.dataset.id;
    editingDetailField = field.dataset.field;
    openDetails(field.dataset.id);
    const detailInput = document.getElementById(`detailEdit-${editingDetailField}`);
    if (detailInput) detailInput.focus();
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
