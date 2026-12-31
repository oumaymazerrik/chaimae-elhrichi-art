/* Logique du site : catalogue, wishlist, panier, compte client et formulaires.
   Tout est enregistré dans le navigateur (localStorage) ; il n'y a pas de serveur. */

const whatsappNumber = "212650732531";
const emailAddress = "elhrichichaimae04@gmail.com";

const storedArtworksKey = "chaimae-extra-artworks";
const cartStorageKey = "chaimae-cart";
const accountStorageKey = "chaimae-client-accounts";
const accountSessionKey = "chaimae-client-session";
const favoritesStorageKey = "chaimae-favorites";
const themeStorageKey = "chaimae-theme";

const icone = {
  etoile: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></svg>',
  croix: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>',
  gauche: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m6-6-6 6 6 6"/></svg>',
  droite: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>',
  plus: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  moins: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  haut: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>',
  lecture: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7L8 5Z"/></svg>',
  pause: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
  ecran: '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
};

/* Outils ------------------------------------------------------------------- */
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function readStore(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* Catalogue ------------------------------------------------------------------ */
function getStoredArtworks() {
  return readStore(storedArtworksKey, []);
}

function saveStoredArtworks(items) {
  return writeStore(storedArtworksKey, items);
}

function getAllArtworks() {
  return [...getStoredArtworks(), ...artworks];
}

function artworkId(art) {
  return art.id || art.image || art.title;
}

function findArtwork(id) {
  return getAllArtworks().find((art) => artworkId(art) === id);
}

function artworkSlug(art) {
  return art.id || art.image.split("/").pop().replace(/\.\w+$/, "");
}

function artworkRatio(art) {
  const media = artMedia[art.image] || framedSize(art) || art;
  return media.w && media.h ? media.w / media.h : 1;
}

/* Dimensions réelles en centimètres, déduites du format et des proportions de l'image. */
function artworkCm(art) {
  const numbers = String(art.size || "").match(/\d+(?:[.,]\d+)?/g)?.map((n) => parseFloat(n.replace(",", "."))) || [];
  const area = numbers.length > 1 && numbers[0] > 5 && numbers[1] > 5 ? numbers[0] * numbers[1] : 3000;
  const h = Math.sqrt(area / artworkRatio(art));
  return { w: area / h, h };
}

/* Le cadre commun est déjà dans les images de CHAMASITE/web. Les œuvres ajoutées depuis
   l'espace artiste reçoivent le même cadre ici, dessiné autour de leur photo. */
function framedSize(art) {
  if (!art.w || !art.h || !String(art.image).startsWith("data:")) return null;
  const e = Math.round(Math.sqrt(art.w * art.h) * 0.062);
  return { e, w: art.w + 2 * e, h: art.h + 2 * e };
}

const framedImages = new Map();
function framedImage(art) {
  const size = framedSize(art);
  if (!size) return art.image;
  if (!framedImages.has(art.image)) {
    const { e, w, h } = size;
    const wood = [[0, "#332014"], [0.04, "#73462d"], [0.12, "#5c3824"], [0.3, "#42281a"], [0.5, "#573522"], [0.7, "#6d422a"], [0.8, "#4a2d1d"], [0.84, "#251610"], [0.85, "#a88648"], [0.9, "#f0c878"], [1, "#8d6f3c"]]
      .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`)
      .join("");
    const side = (id, x1, y1, x2, y2, points, shade) =>
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${wood}</linearGradient><path d="M${points}Z" fill="url(#${id})"/><path d="M${points}Z" fill="#000" opacity="${shade}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#2b1a11"/><image href="${esc(art.image)}" x="${e}" y="${e}" width="${art.w}" height="${art.h}" preserveAspectRatio="none"/>${side("a", 0, 0, 0, e, `0 0H${w}L${w - e} ${e}H${e}`, 0)}${side("b", 0, h, 0, h - e, `0 ${h}H${w}L${w - e} ${h - e}H${e}`, 0.16)}${side("c", 0, 0, e, 0, `0 0L${e} ${e}V${h - e}L0 ${h}`, 0.05)}${side("d", w, 0, w - e, 0, `${w} 0L${w - e} ${e}V${h - e}L${w} ${h}`, 0.1)}</svg>`;
    framedImages.set(art.image, URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })));
  }
  return framedImages.get(art.image);
}

function imageAttributes(art, sizes) {
  const media = artMedia[art.image];
  if (!media) return `src="${esc(framedImage(art))}"`;
  const file = (w) => `${media.base}-${w}.webp`;
  return `src="${file(media.widths[1] ?? media.widths[0])}" srcset="${media.widths.map((w) => `${file(w)} ${w}w`).join(", ")}" sizes="${sizes}" width="${media.w}" height="${media.h}"`;
}

function artworkImage(art, sizes = "50vw", { alt = `${art.title}, peinture de Chaimae Elhrichi`, eager = false } = {}) {
  const own = artMedia[art.image] ? null : framedSize(art);
  const dims = own ? ` width="${own.w}" height="${own.h}"` : "";
  return `<img ${imageAttributes(art, sizes)}${dims} alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`;
}

/* Les anciennes versions identifiaient les œuvres ajoutées par leur image encodée. */
function migrateCustomIds() {
  const custom = getStoredArtworks().filter((art) => art.id);
  if (!custom.length) return;
  const byImage = new Map(custom.map((art) => [art.image, art.id]));
  const favorites = getFavoriteIds();
  if (favorites.some((id) => byImage.has(id))) writeStore(favoritesStorageKey, favorites.map((id) => byImage.get(id) || id));
  const cart = getCartItems();
  if (cart.some((item) => byImage.has(item.id))) {
    writeStore(cartStorageKey, cart.map((item) => (byImage.has(item.id) ? { ...item, id: byImage.get(item.id), image: "" } : item)));
  }
}

/* Messages -------------------------------------------------------------------- */
let noticeTimer;
function showCartNotice(message) {
  // Une boîte de dialogue modale masque le reste de la page : l'avis s'affiche dedans.
  const host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
  let notice = host.querySelector(":scope > .avis");
  if (!notice) {
    notice = document.createElement("div");
    notice.className = "avis";
    notice.setAttribute("role", "status");
    host.appendChild(notice);
    notice.getBoundingClientRect();
  }
  notice.textContent = message;
  notice.classList.add("visible");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => document.querySelectorAll(".avis").forEach((n) => n.classList.remove("visible")), 2600);
}

function setCount(selector, count) {
  document.querySelectorAll(selector).forEach((target) => {
    const changed = target.textContent !== String(count) && target.dataset.pret;
    target.textContent = String(count);
    target.hidden = count === 0;
    target.dataset.pret = "1";
    if (changed) {
      target.classList.remove("bat");
      target.getBoundingClientRect();
      target.classList.add("bat");
    }
  });
}

/* Wishlist ---------------------------------------------------------------------- */
function getFavoriteIds() {
  return readStore(favoritesStorageKey, []);
}

function saveFavoriteIds(ids) {
  writeStore(favoritesStorageKey, ids);
  updateFavoriteCount();
}

function isFavorite(art) {
  return getFavoriteIds().includes(artworkId(art));
}

function toggleFavorite(art) {
  const id = artworkId(art);
  const ids = getFavoriteIds();
  const removing = ids.includes(id);
  saveFavoriteIds(removing ? ids.filter((item) => item !== id) : [...ids, id]);
  showCartNotice(removing ? `« ${art.title} » est retiré de la wishlist.` : `« ${art.title} » est ajouté à la wishlist.`);
  syncFavoriteButtons();
  renderFavoritesPage(false);
  return !removing;
}

function updateFavoriteCount() {
  setCount("[data-favorite-count]", getAllArtworks().filter(isFavorite).length);
}

function syncFavoriteButtons() {
  const ids = getFavoriteIds();
  document.querySelectorAll("[data-favori]").forEach((button) => {
    const active = ids.includes(button.dataset.favori);
    button.setAttribute("aria-pressed", String(active));
    const text = button.querySelector("[data-favori-texte]");
    if (text) text.textContent = active ? "Dans la wishlist" : "Ajouter à la wishlist";
  });
}

function setupFavoriteButtons() {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-favori]");
    if (!button) return;
    const art = findArtwork(button.dataset.favori);
    if (!art) return;
    if (toggleFavorite(art)) {
      button.classList.remove("anime");
      button.getBoundingClientRect();
      button.classList.add("anime");
    }
  });
}

/* Les couleurs principales de la toile, relevées par outils/generer-images.py. */
function artworkPalette(art) {
  return artMedia[art.image]?.palette || [];
}

function paletteDots(art) {
  const colors = artworkPalette(art);
  return colors.length ? `<div class="pastilles" aria-hidden="true">${colors.map((c) => `<span class="pastille" style="--c:${c}"></span>`).join("")}</div>` : "";
}

/* Cartels et grilles ---------------------------------------------------------------- */
function artworkCard(art, index, { reveal = true, sizes = "(max-width: 767px) 92vw, (max-width: 1023px) 48vw, 46vw" } = {}) {
  const id = esc(artworkId(art));
  return `
    <article class="oeuvre" data-slug="${esc(artworkSlug(art))}">
      <button class="toile" type="button" data-oeuvre="${id}" aria-label="Voir « ${esc(art.title)} » en grand"${reveal ? ' data-reveal="masque"' : ""}>
        ${artworkImage(art, sizes, { alt: "", eager: reveal && index === 0 })}
      </button>
      <div class="oeuvre-pied">
        <div class="cartel">
          <h2 class="titre-oeuvre">${esc(art.title)}</h2>
          <p>${esc(art.technique)}, ${esc(art.year)}</p>
          <p>${esc(art.size)}</p>
          <p>${esc(art.price)}</p>
          ${paletteDots(art)}
        </div>
        <button class="etoile" type="button" data-favori="${id}" aria-pressed="${isFavorite(art)}" aria-label="« ${esc(art.title)} » dans la wishlist">${icone.etoile}</button>
      </div>
    </article>`;
}

/* Anime le passage d'une disposition à l'autre (View Transitions, sinon direct). */
function transitionGrid(grid, update) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || reduced) {
    update();
    return;
  }
  const name = () => grid.querySelectorAll("[data-slug]").forEach((el) => {
    el.style.viewTransitionName = `o-${el.dataset.slug.replace(/[^\w-]/g, "")}`;
  });
  name();
  document.documentElement.classList.add("filtrage");
  const transition = document.startViewTransition(() => {
    update();
    name();
  });
  transition.ready.catch(() => {});
  transition.finished.finally(() => {
    document.documentElement.classList.remove("filtrage");
    grid.querySelectorAll("[data-slug]").forEach((el) => (el.style.viewTransitionName = ""));
  });
}

function renderGallery(filter = "all", reveal = true) {
  const grid = document.querySelector("#artGrid");
  if (!grid) return;
  const all = getAllArtworks();
  const filtered = filter === "all" ? all : all.filter((art) => art.category === filter);
  grid.innerHTML = filtered.length
    ? filtered.map((art, index) => artworkCard(art, index, { reveal })).join("")
    : `<div class="vide"><h2>Cette salle attend sa première œuvre.</h2><p>Vous pouvez commander un tableau sur ce thème.</p><a class="bouton" href="commander.html">Commander une œuvre</a></div>`;
  const status = document.querySelector("#galleryStatus");
  if (status) status.textContent = `${filtered.length} œuvre${filtered.length > 1 ? "s" : ""} affichée${filtered.length > 1 ? "s" : ""}`;
  observeReveals();
}

function setupGallery() {
  const grid = document.querySelector("#artGrid");
  if (!grid) return;
  const all = getAllArtworks();
  const buttons = [...document.querySelectorAll("[data-filter]")];

  const select = (filter) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === filter)));

  buttons.forEach((button) => {
    const filter = button.dataset.filter;
    const count = filter === "all" ? all.length : all.filter((art) => art.category === filter).length;
    button.insertAdjacentHTML("beforeend", ` <sup>${count}</sup>`);
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      select(filter);
      const url = new URL(location.href);
      if (filter === "all") url.searchParams.delete("categorie");
      else url.searchParams.set("categorie", filter);
      history.replaceState(null, "", url.pathname + url.search);
      const bar = document.querySelector(".filtres");
      const past = bar && bar.getBoundingClientRect().top <= 90 && scrollY > grid.offsetTop;
      transitionGrid(grid, () => {
        renderGallery(filter, false);
        if (past) window.scrollTo({ top: grid.offsetTop - 140, behavior: "instant" });
      });
    });
  });

  const wanted = new URLSearchParams(location.search).get("categorie");
  const initial = buttons.some((b) => b.dataset.filter === wanted) ? wanted : "all";
  select(initial);
  renderGallery(initial);

  document.querySelector("[data-exposition]")?.addEventListener("click", () => openExhibition());
  const slug = decodeURIComponent(location.hash.slice(1));
  if (slug === "exposition") openExhibition();
  else if (slug) {
    const art = all.find((item) => artworkSlug(item) === slug);
    if (art) openLightbox(art);
  }
}

function renderFavoritesPage(reveal = true) {
  const target = document.querySelector("#favoriteGrid");
  if (!target) return;
  const favorites = getAllArtworks().filter(isFavorite);
  const update = () => {
    target.innerHTML = favorites.length
      ? favorites.map((art, index) => artworkCard(art, index, { reveal })).join("")
      : `<div class="vide"><h2>Rien encore sur votre mur.</h2><p>Touchez l'étoile à côté d'une œuvre pour la retrouver ici.</p><a class="bouton plein" href="galerie.html">Voir la galerie</a></div>`;
    observeReveals();
  };
  if (reveal || document.querySelector("dialog[open]")) update();
  else transitionGrid(target, update);
}

/* Panier -------------------------------------------------------------------------- */
function getCartItems() {
  return readStore(cartStorageKey, []);
}

function saveCartItems(items) {
  writeStore(cartStorageKey, items);
  updateCartCount();
}

function isInCart(art) {
  return getCartItems().some((item) => item.id === artworkId(art));
}

function addToCart(art) {
  if (isInCart(art)) {
    showCartNotice(`« ${art.title} » est déjà dans le panier.`);
    return;
  }
  saveCartItems([
    ...getCartItems(),
    {
      id: artworkId(art),
      title: art.title,
      image: art.id ? "" : art.image,
      price: art.price,
      size: art.size,
      category: categoryLabel[art.category] || art.category,
    },
  ]);
  showCartNotice(`« ${art.title} » est ajouté au panier.`);
}

function removeFromCart(id) {
  saveCartItems(getCartItems().filter((item) => item.id !== id));
  renderCartPage();
}

function updateCartCount() {
  setCount("[data-cart-count]", getCartItems().length);
}

function cartMessage(items) {
  return [
    "Bonjour Chaimae, je souhaite valider cette commande :",
    ...items.map((item, index) => `${index + 1}. ${item.title} - ${item.price} - ${item.size}`),
    ...accountSummary(getCurrentAccount()),
    "",
    "Merci de me confirmer la disponibilité, le prix final et le mode de paiement sécurisé.",
  ].join("\n");
}

function renderCartPage() {
  const target = document.querySelector("#cartItems");
  const summary = document.querySelector("#cartSummaryText");
  const whatsapp = document.querySelector("#cartWhatsapp");
  if (!target || !summary || !whatsapp) return;

  const account = getCurrentAccount();
  document.querySelector("#cartAccountHint").innerHTML = account
    ? `Commande associée au compte de <strong>${esc(account.name || account.email)}</strong>.`
    : `<a href="compte.html">Connectez-vous</a> pour joindre vos coordonnées à la demande.`;

  const items = getCartItems();
  document.querySelector("#clearCartButton").hidden = !items.length;
  document.querySelector("#cartWhatsappLabel").textContent = items.length ? "Envoyer la commande sur WhatsApp" : "Poser une question sur WhatsApp";

  if (!items.length) {
    target.innerHTML = `<div class="vide"><h2>Votre panier est vide.</h2><p>Ajoutez une œuvre depuis la galerie pour préparer une commande.</p><a class="bouton plein" href="galerie.html">Choisir une œuvre</a></div>`;
    summary.textContent = "Aucune œuvre sélectionnée pour le moment.";
    whatsapp.href = whatsappUrl("Bonjour Chaimae, je souhaite avoir des informations sur vos tableaux.");
    return;
  }

  target.innerHTML = items
    .map((item) => {
      const art = findArtwork(item.id) || item;
      const picture = art.image ? artworkImage(art, "9rem", { alt: "" }) : "";
      const thumb = findArtwork(item.id)
        ? `<button class="toile" type="button" data-oeuvre="${esc(item.id)}" aria-label="Voir « ${esc(item.title)} » en grand">${picture}</button>`
        : `<span class="toile">${picture}</span>`;
      return `
        <article class="ligne">
          ${thumb}
          <div class="cartel">
            <h2 class="titre-oeuvre">${esc(item.title)}</h2>
            <p>${esc(item.category)}</p>
            <p>${esc(item.size)}</p>
            <p>${esc(item.price)}</p>
          </div>
          <button class="lien" type="button" data-remove-cart="${esc(item.id)}" aria-label="Retirer « ${esc(item.title)} » du panier">Retirer</button>
        </article>`;
    })
    .join("");

  summary.textContent = `${items.length} œuvre${items.length > 1 ? "s" : ""} dans le panier. Prix final à confirmer avec l'artiste.`;
  whatsapp.href = whatsappUrl(cartMessage(items));
}

function setupCart() {
  updateCartCount();
  renderCartPage();

  document.querySelector("#cartItems")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-cart]");
    if (!button) return;
    button.disabled = true;
    button.closest(".ligne").classList.add("part");
    setTimeout(() => {
      removeFromCart(button.dataset.removeCart);
      document.querySelector("#cartItems button, #cartItems a")?.focus();
    }, 350);
  });

  document.querySelector("#clearCartButton")?.addEventListener("click", () => {
    const previous = getCartItems();
    if (!previous.length || !confirm("Vider le panier ?")) return;
    saveCartItems([]);
    renderCartPage();
  });
}

/* Compte client --------------------------------------------------------------------- */
function getAccounts() {
  return readStore(accountStorageKey, []);
}

function saveAccounts(accounts) {
  return writeStore(accountStorageKey, accounts);
}

function getCurrentAccount() {
  const email = localStorage.getItem(accountSessionKey);
  return email ? getAccounts().find((account) => account.email === email) || null : null;
}

function setCurrentAccount(email) {
  if (email) localStorage.setItem(accountSessionKey, email);
  else localStorage.removeItem(accountSessionKey);
  updateAccountNav();
}

async function hashPassword(password) {
  if (window.crypto?.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
    return Array.from(new Uint8Array(hash)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  return btoa(unescape(encodeURIComponent(password)));
}

function updateAccountNav() {
  const label = getCurrentAccount() ? "Mon compte" : "Compte client";
  document.querySelectorAll("[data-account-link]").forEach((link) => {
    if (link.classList.contains("action")) {
      link.setAttribute("aria-label", label);
      link.title = label;
    } else link.textContent = label;
  });
}

function accountSummary(account) {
  if (!account) return [];
  return [
    "",
    "Client connecté :",
    `Nom : ${account.name || ""}`,
    `Email : ${account.email || ""}`,
    `Téléphone : ${account.phone || ""}`,
    `Instagram : ${account.instagram || ""}`,
    `Adresse : ${account.address || ""}`,
  ];
}

function showAccountPageState() {
  const profile = document.querySelector("#accountProfile");
  const form = document.querySelector("#profileForm");
  if (!profile || !form) return;
  const account = getCurrentAccount();
  profile.hidden = !account;
  document.querySelector("#accountLogin").hidden = !!account;
  document.querySelector("#accountTitle").textContent = account ? "Mon compte" : "Se connecter";
  document.querySelector("#accountIntro").hidden = !!account;
  if (!account) return;
  document.querySelector("#profileWelcome").textContent = `Connecté(e) avec ${account.email}.`;
  ["name", "phone", "instagram", "address"].forEach((field) => (form.elements[field].value = account[field] || ""));
}

function setMessage(selector, text, isError = false) {
  const target = document.querySelector(selector);
  if (!target) return;
  target.textContent = text;
  target.classList.toggle("erreur", isError);
}

function setupAccount() {
  updateAccountNav();
  showAccountPageState();
  const registerForm = document.querySelector("#registerForm");
  const loginForm = document.querySelector("#loginForm");
  const profileForm = document.querySelector("#profileForm");
  const text = (data, name) => String(data.get(name) || "").trim();

  registerForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateForm(registerForm)) return;
    const data = new FormData(registerForm);
    const email = text(data, "email").toLowerCase();
    const accounts = getAccounts();
    if (accounts.some((account) => account.email === email)) {
      setMessage("#registerMessage", "Un compte existe déjà avec cet email.", true);
      return;
    }
    const saved = saveAccounts([
      ...accounts,
      {
        name: text(data, "name"),
        email,
        phone: text(data, "phone"),
        instagram: "",
        address: "",
        passwordHash: await hashPassword(String(data.get("password") || "")),
        createdAt: new Date().toISOString(),
      },
    ]);
    if (!saved) {
      setMessage("#registerMessage", "Ce navigateur refuse l'enregistrement. Vérifiez que la navigation privée est désactivée.", true);
      return;
    }
    setCurrentAccount(email);
    registerForm.reset();
    setMessage("#registerMessage", "Compte créé dans ce navigateur. Ouverture de votre espace…");
    setTimeout(() => (location.href = "compte.html"), 900);
  });

  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateForm(loginForm)) return;
    const data = new FormData(loginForm);
    const email = text(data, "email").toLowerCase();
    const passwordHash = await hashPassword(String(data.get("password") || ""));
    if (!getAccounts().some((item) => item.email === email && item.passwordHash === passwordHash)) {
      setMessage("#loginMessage", "Email ou mot de passe incorrect. Le compte doit avoir été créé dans ce navigateur.", true);
      return;
    }
    setCurrentAccount(email);
    loginForm.reset();
    setMessage("#loginMessage", "");
    showAccountPageState();
    showCartNotice("Connexion réussie.");
    document.querySelector("#accountTitle")?.focus();
  });

  profileForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const current = getCurrentAccount();
    if (!current || !validateForm(profileForm)) return;
    const data = new FormData(profileForm);
    const changes = Object.fromEntries(["name", "phone", "instagram", "address"].map((field) => [field, text(data, field)]));
    const saved = saveAccounts(getAccounts().map((account) => (account.email === current.email ? { ...account, ...changes } : account)));
    showCartNotice(saved ? "Profil client enregistré." : "Enregistrement impossible dans ce navigateur.");
    updateAccountNav();
  });

  document.querySelector("#logoutButton")?.addEventListener("click", () => {
    setCurrentAccount(null);
    showAccountPageState();
    showCartNotice("Vous êtes déconnecté(e).");
    document.querySelector("#accountTitle")?.focus();
  });
}

/* Formulaires ------------------------------------------------------------------------- */
function fieldError(field) {
  const v = field.validity;
  if (v.valid) return "";
  if (v.valueMissing) return field.dataset.manque || "Ce champ est nécessaire.";
  if (v.typeMismatch) return "Vérifiez l'adresse, par exemple nom@exemple.com.";
  if (v.tooShort) return `${field.minLength} caractères minimum.`;
  return field.validationMessage;
}

function showFieldError(field) {
  const box = field.closest(".champ");
  if (!box) return true;
  const text = fieldError(field);
  let target = box.querySelector(".erreur");
  if (!target && text) {
    target = document.createElement("p");
    target.className = "erreur";
    target.id = `erreur-${field.id}`;
    box.appendChild(target);
  }
  if (target) target.textContent = text;
  if (text) {
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", target.id);
  } else {
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  }
  return !text;
}

function validateForm(form) {
  const invalid = [...form.elements].filter((field) => field.willValidate && !showFieldError(field));
  invalid[0]?.focus();
  return !invalid.length;
}

function setupValidation() {
  document.querySelectorAll("form[novalidate]").forEach((form) => {
    form.addEventListener("input", (event) => {
      if (event.target.getAttribute("aria-invalid")) showFieldError(event.target);
    });
  });
}

function emailComposeUrl(subject, body) {
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(emailAddress)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function whatsappUrl(message) {
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}

const customOrder = "Commande personnalisée";

function setupArtworkSelect() {
  const select = document.querySelector("#artworkSelect");
  if (!select) return;
  const titles = getAllArtworks().map((art) => art.title);
  select.innerHTML = [customOrder, ...titles].map((title) => `<option value="${esc(title)}">${esc(title)}</option>`).join("");
  const wanted = new URLSearchParams(location.search).get("tableau");
  if (titles.includes(wanted)) select.value = wanted;
}

function formMessage(data) {
  return [
    "Bonjour Chaimae, je souhaite commander un tableau.",
    `Nom : ${data.get("name") || ""}`,
    `Contact : ${data.get("contact") || ""}`,
    `Tableau : ${data.get("artwork") || customOrder}`,
    `Type : ${data.get("type") || ""}`,
    `Taille : ${data.get("size") || ""}`,
    `Budget : ${data.get("budget") || ""}`,
    `Description : ${data.get("description") || ""}`,
    ...(data.get("reference")?.size ? ["J'ai une image de référence à vous envoyer dans cette conversation."] : []),
  ].join("\n");
}

function setupForm() {
  const form = document.querySelector("#commissionForm");
  if (!form) return;
  const account = getCurrentAccount();
  if (account) {
    form.elements.name.value ||= account.name || "";
    form.elements.contact.value ||= account.phone || account.email || "";
  }

  const update = () => {
    const data = new FormData(form);
    document.querySelector("#emailLink").href = emailComposeUrl("Commande de tableau - Chaimae Elhrichi", formMessage(data));
    document.querySelector("#quickWhatsappLink").href = whatsappUrl(`Bonjour Chaimae, je souhaite commander le tableau « ${data.get("artwork") || customOrder} ».`);
  };
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!validateForm(form)) return;
    window.open(whatsappUrl(formMessage(new FormData(form))), "_blank", "noopener,noreferrer");
    setMessage("#commissionMessage", "WhatsApp s'ouvre dans un nouvel onglet. Votre demande part quand vous appuyez sur Envoyer.");
  });
  update();

  const reference = form.elements.reference;
  const preview = document.querySelector("#referencePreview");
  reference.addEventListener("change", () => {
    if (preview.src) URL.revokeObjectURL(preview.src);
    const file = reference.files[0];
    preview.hidden = !file;
    if (file) preview.src = URL.createObjectURL(file);
    else preview.removeAttribute("src");
    document.querySelector("#referenceHint").hidden = !file;
  });
}

/* Tableau affiché à côté du formulaire : il suit le choix, sinon il défile. */
function setupRotator() {
  const frame = document.querySelector("[data-rotator]");
  if (!frame) return;
  const select = document.querySelector("#artworkSelect");
  const all = getAllArtworks();
  const picture = frame.querySelector(".toile");
  const caption = frame.querySelector(".cartel");
  const chosen = () => all.find((art) => art.title === select?.value);
  let index = Math.max(0, all.findIndex((art) => art.image === frame.dataset.rotator));

  const show = (art, instant) => {
    const swap = () => {
      picture.dataset.oeuvre = artworkId(art);
      picture.setAttribute("aria-label", `Voir « ${art.title} » en grand`);
      picture.innerHTML = artworkImage(art, "(max-width: 1023px) 14rem, 30vw", { alt: "" });
      caption.innerHTML = `<p class="titre-oeuvre">${esc(art.title)}</p><p>${esc(art.technique)}, ${esc(art.year)}</p><p>${esc(art.size)}</p>`;
      frame.classList.remove("change");
    };
    if (instant) return swap();
    frame.classList.add("change");
    setTimeout(swap, 360);
  };

  show(chosen() || all[index], true);
  select?.addEventListener("change", () => show(chosen() || all[index]));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  setInterval(() => {
    if (chosen() || document.hidden || frame.matches(":hover, :focus-within") || document.querySelector("dialog[open]")) return;
    index = (index + 1) % all.length;
    show(all[index]);
  }, 5000);
}

/* Recherche ------------------------------------------------------------------------------ */
const normalize = (value) => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").toLowerCase();

function openSearchPanel() {
  let panel = document.querySelector("#searchPanel");
  if (!panel) {
    panel = document.createElement("dialog");
    panel.id = "searchPanel";
    panel.className = "plein-ecran recherche";
    panel.setAttribute("aria-label", "Rechercher une œuvre");
    panel.innerHTML = `
      <button class="outil vis-fermer" type="button" data-fermer aria-label="Fermer la recherche">${icone.croix}</button>
      <div class="recherche-boite" data-lenis-prevent>
        <label class="sr" for="searchInput">Titre, catégorie ou technique</label>
        <input id="searchInput" type="search" placeholder="Titre, catégorie, technique" autocomplete="off" />
        <p class="discret" id="searchStatus" role="status"></p>
        <div class="resultats" id="searchResults" data-liste></div>
      </div>`;
    document.body.appendChild(panel);
    bindDialog(panel);
    panel.querySelector("#searchInput").addEventListener("input", renderSearchResults);
  }
  showDialog(panel);
  renderSearchResults();
  panel.querySelector("#searchInput").select();
}

function renderSearchResults() {
  const query = normalize(document.querySelector("#searchInput").value.trim());
  const results = getAllArtworks().filter((art) => normalize([art.title, art.category, categoryLabel[art.category], art.technique, art.note].join(" ")).includes(query));
  document.querySelector("#searchStatus").textContent = results.length
    ? `${results.length} œuvre${results.length > 1 ? "s" : ""}`
    : "Aucune œuvre ne correspond. Essayez un autre mot, par exemple « lion » ou « huile ».";
  document.querySelector("#searchResults").innerHTML = results
    .map((art) => `
      <button type="button" class="resultat" data-oeuvre="${esc(artworkId(art))}">
        ${artworkImage(art, "5rem", { alt: "" })}
        <span><span class="titre-oeuvre">${esc(art.title)}</span><br /><span class="discret">${esc(art.price)}</span></span>
      </button>`)
    .join("");
}

/* Boîtes de dialogue plein écran : ouverture et fermeture animées. */
function showDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  document.body.classList.add("est-fige");
  window.lenis?.stop();
  dialog.getBoundingClientRect();
  dialog.classList.add("ouvert");
}

function hideDialog(dialog) {
  if (!dialog.open || !dialog.classList.contains("ouvert")) return;
  dialog.classList.remove("ouvert");
  dialog.dispatchEvent(new Event("fermeture"));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => {
    dialog.close();
    if (!document.querySelector("dialog[open]")) {
      document.body.classList.remove("est-fige");
      window.lenis?.start();
    }
  }, reduced ? 0 : 620);
}

function bindDialog(dialog) {
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    hideDialog(dialog);
  });
  dialog.querySelectorAll("[data-fermer]").forEach((button) => button.addEventListener("click", () => hideDialog(dialog)));
}

/* En-tête, thème, vidéo et comparaison ------------------------------------------------------ */
function setupHeader() {
  updateFavoriteCount();
  document.querySelectorAll("[data-search-open]").forEach((button) =>
    button.addEventListener("click", () => {
      setMenu(false);
      openSearchPanel();
    })
  );
  const toggle = document.querySelector("[data-menu]");
  const nav = document.querySelector("#navigation");
  function setMenu(open) {
    if (!toggle || document.body.classList.contains("menu-ouvert") === open) return;
    document.body.classList.toggle("menu-ouvert", open);
    document.body.classList.toggle("est-fige", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    document.querySelectorAll("main, footer").forEach((el) => (el.inert = open));
    open ? window.lenis?.stop() : window.lenis?.start();
  }
  toggle?.addEventListener("click", () => setMenu(!document.body.classList.contains("menu-ouvert")));
  nav?.addEventListener("click", (event) => event.target.closest("a") && setMenu(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("menu-ouvert")) {
      setMenu(false);
      toggle.focus();
    }
  });
  matchMedia("(min-width: 1024px)").addEventListener("change", () => setMenu(false));
  nav?.querySelectorAll("li").forEach((li, i) => li.style.setProperty("--i", i));
}

function setupTheme() {
  const toggle = document.querySelector("[data-theme-toggle]");
  const root = document.documentElement;
  const apply = (theme) => {
    root.dataset.theme = theme;
    toggle?.setAttribute("aria-label", theme === "dark" ? "Activer le mode clair" : "Activer le mode sombre");
  };
  apply(root.dataset.theme === "dark" ? "dark" : "light");
  toggle?.addEventListener("click", () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(themeStorageKey, next);
    apply(next);
  });
}

/* La vidéo reste sans commandes. Elle se charge et joue seulement quand elle est visible. */
function setupArtistVideo() {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll(".artist-video").forEach((video) => {
    video.addEventListener("contextmenu", (event) => event.preventDefault());
    if (reduced) return;
    let visible = false;
    const play = () => video.play().catch(() => {});
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visible ? play() : video.pause();
    }, { rootMargin: "120px" }).observe(video);
    video.addEventListener("pause", () => {
      if (visible && document.visibilityState === "visible") play();
    });
  });
}

/* Toute image portant data-oeuvre ouvre la visionneuse. */
function setupArtworkLinks() {
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-oeuvre]");
    if (!trigger || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const art = findArtwork(trigger.dataset.oeuvre);
    if (!art) return;
    event.preventDefault();
    const list = trigger.closest("[data-liste]");
    const works = list && [...new Set([...list.querySelectorAll("[data-oeuvre]")].map((el) => el.dataset.oeuvre))].map(findArtwork).filter(Boolean);
    openLightbox(art, { list: works?.length > 1 ? works : undefined, source: trigger.querySelector("img") });
  });
}

migrateCustomIds();
setupTheme();
setupHeader();
setupArtworkSelect();
setupValidation();
setupForm();
setupRotator();
setupCart();
setupAccount();
setupFavoriteButtons();
setupArtworkLinks();
setupArtistVideo();
