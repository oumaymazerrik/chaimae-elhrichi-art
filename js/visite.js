/* Visionneuse plein écran et mode exposition. */

const mouvementReduit = matchMedia("(prefers-reduced-motion: reduce)");

/* Visionneuse -------------------------------------------------------------------- */
const visionneuse = {
  dialog: null,
  list: [],
  index: 0,
  view: "toile",
  s: 1,
  x: 0,
  y: 0,

  build() {
    const d = document.createElement("dialog");
    d.id = "lightbox";
    d.className = "plein-ecran visionneuse";
    d.setAttribute("aria-labelledby", "lightboxTitle");
    d.innerHTML = `
      <div class="vis-scene">
        <div class="vis-outils">
          <p class="vis-compte" id="lightboxCount" aria-live="polite"></p>
          <button class="outil" type="button" data-zoom="-1" aria-label="Réduire">${icone.moins}</button>
          <button class="vis-zoom" type="button" data-zoom="0" aria-label="Revenir à la taille initiale">100 %</button>
          <button class="outil" type="button" data-zoom="1" aria-label="Agrandir">${icone.plus}</button>
        </div>
        <div class="vis-image" id="lightboxImage"></div>
        <button class="outil vis-fleche prec" type="button" data-pas="-1" aria-label="Œuvre précédente">${icone.gauche}</button>
        <button class="outil vis-fleche suiv" type="button" data-pas="1" aria-label="Œuvre suivante">${icone.droite}</button>
        <div class="vis-vues" id="lightboxViews">
          <button type="button" data-vue="toile" aria-pressed="true">Le tableau</button>
          <button type="button" data-vue="photo" aria-pressed="false">Photo d'origine</button>
        </div>
      </div>
      <button class="outil vis-fermer" type="button" data-fermer aria-label="Fermer">${icone.croix}</button>
      <div class="vis-cartel" id="lightboxPanel">
        <button class="vis-poignee" type="button" aria-expanded="false" aria-controls="lightboxPanel">
          <span><span class="titre-oeuvre" id="lightboxShort"></span><br /><span class="discret">Voir le cartel</span></span>${icone.haut}
        </button>
        <h2 id="lightboxTitle" tabindex="-1"></h2>
        <p id="lightboxNote"></p>
        <dl>
          <div><dt>Collection</dt><dd id="lightboxCategory"></dd></div>
          <div><dt>Technique</dt><dd id="lightboxTechnique"></dd></div>
          <div><dt>Format</dt><dd id="lightboxSize"></dd></div>
          <div><dt>Année</dt><dd id="lightboxYear"></dd></div>
          <div><dt>Prix</dt><dd id="lightboxPrice"></dd></div>
        </dl>
        <div class="vis-couleurs" id="lightboxColors">
          <p id="lightboxColorsTitle">Peindre le mur avec ses couleurs</p>
          <div class="pastilles" role="group" aria-labelledby="lightboxColorsTitle"></div>
        </div>
        <div class="vis-actions">
          <a class="bouton plein" id="lightboxWhatsapp" target="_blank" rel="noreferrer">Demander cette œuvre</a>
          <button class="bouton" type="button" id="lightboxAddCart">Ajouter au panier</button>
          <div class="groupe">
            <button class="etoile avec-etoile" type="button" id="lightboxFavorite" data-favori="">${icone.etoile}<span data-favori-texte></span></button>
            <a class="lien" id="lightboxOrder">Commander</a>
          </div>
        </div>
      </div>`;
    document.body.appendChild(d);
    this.dialog = d;
    this.scene = d.querySelector(".vis-scene");
    this.holder = d.querySelector("#lightboxImage");
    this.panel = d.querySelector(".vis-cartel");
    this.handle = d.querySelector(".vis-poignee");
    bindDialog(d);

    d.addEventListener("fermeture", () => {
      if (location.hash && document.body.dataset.page === "gallery") history.replaceState(null, "", location.pathname + location.search);
      this.togglePanel(false);
    });
    d.querySelectorAll("[data-pas]").forEach((b) => b.addEventListener("click", () => this.step(+b.dataset.pas)));
    d.querySelectorAll("[data-zoom]").forEach((b) =>
      b.addEventListener("click", () => {
        const z = +b.dataset.zoom;
        this.zoomTo(z ? this.s * (z > 0 ? 1.5 : 1 / 1.5) : 1);
      })
    );
    d.querySelectorAll("[data-vue]").forEach((b) => b.addEventListener("click", () => this.setView(b.dataset.vue)));
    d.querySelector("#lightboxAddCart").addEventListener("click", () => {
      addToCart(this.art);
      this.syncCart();
    });
    d.querySelector("#lightboxColors").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (button) this.paintWall(button.getAttribute("aria-pressed") === "true" ? "" : button.dataset.couleur);
    });
    this.handle.addEventListener("click", () => this.togglePanel());
    d.addEventListener("keydown", (event) => this.key(event));
    this.gestures();
  },

  get art() {
    return this.list[this.index];
  },
  get img() {
    return this.holder.querySelector("img:last-child");
  },

  open(art, { list, source } = {}) {
    if (!this.dialog) this.build();
    const search = document.querySelector("#searchPanel[open]");
    if (search) hideDialog(search);
    this.list = list || getAllArtworks();
    this.index = Math.max(0, this.list.findIndex((item) => artworkId(item) === artworkId(art)));
    const from = source?.isConnected && !search ? source.getBoundingClientRect() : null;
    this.render(0);
    showDialog(this.dialog);
    this.dialog.querySelector("[data-fermer]").focus({ preventScroll: true });
    if (from?.width) this.flyFrom(from);
  },

  /* L'image part de l'emplacement où elle était accrochée. */
  flyFrom(from) {
    if (mouvementReduit.matches) return;
    const img = this.img;
    const to = img.getBoundingClientRect();
    if (!to.width) return;
    const scale = from.width / to.width;
    img.animate(
      [
        { transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${scale})` },
        { transform: "none" },
      ],
      { duration: 850, easing: "cubic-bezier(0.76, 0, 0.18, 1)" }
    );
  },

  render(direction) {
    const art = this.art;
    const d = this.dialog;
    this.view = "toile";
    this.reset();
    this.paint(direction);
    const set = (id, value) => (d.querySelector(id).textContent = value || "");
    set("#lightboxCount", `${this.index + 1} / ${this.list.length}`);
    set("#lightboxTitle", art.title);
    set("#lightboxShort", art.title);
    set("#lightboxNote", art.note);
    set("#lightboxCategory", categoryLabel[art.category] || art.category);
    set("#lightboxTechnique", art.technique);
    set("#lightboxSize", art.size);
    set("#lightboxYear", art.year);
    set("#lightboxPrice", art.price);
    d.querySelector("#lightboxViews").hidden = !artMedia[art.image];
    d.querySelector("#lightboxWhatsapp").href = whatsappUrl(`Bonjour Chaimae, je suis intéressé(e) par l'œuvre « ${art.title} ».`);
    d.querySelector("#lightboxOrder").href = `commander.html?tableau=${encodeURIComponent(art.title)}`;
    d.querySelector("#lightboxFavorite").dataset.favori = artworkId(art);
    d.querySelectorAll("[data-pas]").forEach((b) => (b.hidden = this.list.length < 2));
    const colors = artworkPalette(art);
    d.querySelector("#lightboxColors").hidden = !colors.length;
    d.querySelector("#lightboxColors .pastilles").innerHTML = colors
      .map((c, i) => `<button type="button" data-couleur="${c}" aria-pressed="false" aria-label="Couleur ${i + 1} du tableau"><span class="pastille" style="--c:${c}"></span></button>`)
      .join("");
    this.paintWall("");
    syncFavoriteButtons();
    this.syncCart();
    if (document.body.dataset.page === "gallery") history.replaceState(null, "", `#${artworkSlug(art)}`);
    // Précharge les voisines.
    [1, -1].forEach((n) => {
      const next = this.list[(this.index + n + this.list.length) % this.list.length];
      const holder = document.createElement("div");
      holder.innerHTML = artworkImage(next, this.sizes(), { alt: "" }).replace('loading="lazy"', "");
    });
  },

  sizes() {
    return innerWidth > 900 ? "62vw" : "92vw";
  },

  paint(direction) {
    const art = this.art;
    const old = this.img;
    const wrap = document.createElement("div");
    wrap.innerHTML =
      this.view === "photo"
        ? `<img src="${esc(art.image)}" alt="${esc(`Photo d'origine de « ${art.title} »`)}" />`
        : artworkImage(art, this.sizes(), { eager: true });
    const img = wrap.firstElementChild;
    img.style.gridArea = "1 / 1";
    img.draggable = false;
    img.addEventListener("error", () => showCartNotice("L'image n'a pas pu être chargée."), { once: true });
    this.holder.querySelectorAll("img").forEach((el) => el !== old && el.remove());
    this.holder.appendChild(img);
    if (!old) return;
    if (direction === null || mouvementReduit.matches || !this.dialog.open) {
      old.remove();
      return;
    }
    const ease = "cubic-bezier(0.16, 1, 0.3, 1)";
    old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${direction * -9}%) scale(0.96)` }], { duration: 420, easing: ease, fill: "forwards" }).finished.then(() => old.remove(), () => old.remove());
    img.animate([{ opacity: 0, transform: `translateX(${direction * 11}%) scale(1.03)` }, { opacity: 1, transform: "none" }], { duration: 850, easing: ease });
  },

  paintWall(color) {
    this.scene.style.setProperty("--mur-vue", color || "transparent");
    this.scene.classList.toggle("peinte", !!color);
    this.dialog.querySelectorAll("[data-couleur]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.couleur === color)));
  },

  setView(view) {
    if (view === this.view) return;
    this.view = view;
    this.reset();
    this.paint(0);
  },

  step(n) {
    if (this.list.length < 2) return;
    this.index = (this.index + n + this.list.length) % this.list.length;
    this.render(n);
  },

  syncCart() {
    this.dialog.querySelector("#lightboxAddCart").textContent = isInCart(this.art) ? "Dans le panier" : "Ajouter au panier";
  },

  togglePanel(force) {
    const open = force ?? !this.panel.classList.contains("deplie");
    this.panel.classList.toggle("deplie", open);
    this.handle.setAttribute("aria-expanded", String(open));
    this.handle.querySelector(".discret").textContent = open ? "Replier le cartel" : "Voir le cartel";
    if (!open) this.panel.scrollTop = 0;
  },

  /* Zoom et déplacement */
  reset() {
    this.s = 1;
    this.x = this.y = 0;
    this.apply(false);
    this.dialog.querySelectorAll("[data-vue]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vue === this.view)));
  },

  apply(smooth) {
    const img = this.img;
    this.dialog.querySelector(".vis-zoom").textContent = `${Math.round(this.s * 100)} %`;
    this.dialog.querySelector('[data-zoom="-1"]').disabled = this.s <= 1;
    this.dialog.querySelector('[data-zoom="1"]').disabled = this.s >= 5;
    this.scene.classList.toggle("zoome", this.s > 1);
    if (!img) return;
    const mx = Math.max(0, (img.offsetWidth * this.s - this.scene.clientWidth) / 2 + 40);
    const my = Math.max(0, (img.offsetHeight * this.s - this.scene.clientHeight) / 2 + 40);
    this.x = this.s > 1 ? Math.min(mx, Math.max(-mx, this.x)) : 0;
    this.y = this.s > 1 ? Math.min(my, Math.max(-my, this.y)) : 0;
    img.style.transition = smooth ? "transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)" : "none";
    img.style.transform = this.s > 1 ? `translate(${this.x}px, ${this.y}px) scale(${this.s})` : "";
    if (this.s > 1.2 && img.sizes) img.sizes = "200vw";
  },

  zoomTo(scale, cx, cy, smooth = true) {
    const next = Math.min(5, Math.max(1, scale));
    const box = this.scene.getBoundingClientRect();
    const dx = (cx ?? box.left + box.width / 2) - box.left - box.width / 2;
    const dy = (cy ?? box.top + box.height / 2) - box.top - box.height / 2;
    this.x = dx - ((dx - this.x) * next) / this.s;
    this.y = dy - ((dy - this.y) * next) / this.s;
    this.s = next < 1.02 ? 1 : next;
    this.apply(smooth);
  },

  gestures() {
    const scene = this.scene;
    const points = new Map();
    let start = null;
    let moved = false;
    let lastTap = 0;

    scene.addEventListener("wheel", (event) => {
      event.preventDefault();
      this.zoomTo(this.s * Math.exp(-event.deltaY * 0.0018), event.clientX, event.clientY, false);
    }, { passive: false });

    const span = () => {
      const [a, b] = [...points.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    };

    scene.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button")) return;
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      scene.setPointerCapture(event.pointerId);
      if (points.size === 1) moved = false;
      start = points.size === 2 ? { ...span(), s: this.s, pinch: true } : { x: event.clientX, y: event.clientY, ox: this.x, oy: this.y };
    });
    scene.addEventListener("pointermove", (event) => {
      if (!points.has(event.pointerId) || !start) return;
      points.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (start.pinch && points.size === 2) {
        const now = span();
        moved = true;
        this.zoomTo((start.s * now.d) / start.d, now.cx, now.cy, false);
      } else if (!start.pinch) {
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.hypot(dx, dy) > 6) moved = true;
        if (this.s > 1) {
          this.x = start.ox + dx;
          this.y = start.oy + dy;
          this.apply(false);
        } else if (moved && this.img) this.img.style.transform = `translateX(${dx * 0.5}px)`;
      }
    });
    const end = (event) => {
      if (!points.delete(event.pointerId) || !start) return;
      const from = start;
      start = null;
      if (points.size) return;
      if (from.pinch) return;
      const dx = event.clientX - from.x;
      if (this.s === 1 && moved) {
        this.apply(true);
        if (event.type === "pointerup" && Math.abs(dx) > 60) this.step(dx < 0 ? 1 : -1);
        return;
      }
      if (moved || event.type !== "pointerup") return;
      // Souris : un clic agrandit. Tactile : deux touches rapprochées.
      const now = Date.now();
      if (event.pointerType === "mouse" || now - lastTap < 320) {
        this.zoomTo(this.s > 1 ? 1 : 2.4, event.clientX, event.clientY);
        lastTap = 0;
      } else lastTap = now;
    };
    scene.addEventListener("pointerup", end);
    scene.addEventListener("pointercancel", end);
  },

  key(event) {
    const pan = 90;
    const actions = {
      ArrowRight: () => (this.s > 1 ? this.pan(-pan, 0) : this.step(1)),
      ArrowLeft: () => (this.s > 1 ? this.pan(pan, 0) : this.step(-1)),
      ArrowUp: () => this.s > 1 && this.pan(0, pan),
      ArrowDown: () => this.s > 1 && this.pan(0, -pan),
      "+": () => this.zoomTo(this.s * 1.5),
      "=": () => this.zoomTo(this.s * 1.5),
      "-": () => this.zoomTo(this.s / 1.5),
      0: () => this.zoomTo(1),
    };
    const action = !event.ctrlKey && !event.metaKey && actions[event.key];
    if (!action) return;
    if (event.key.startsWith("Arrow") && event.target.closest(".vis-cartel") && this.s === 1 && /Up|Down/.test(event.key)) return;
    event.preventDefault();
    action();
  },

  pan(dx, dy) {
    this.x += dx;
    this.y += dy;
    this.apply(true);
  },
};

function openLightbox(art, options) {
  visionneuse.open(art, options);
}

/* Mode exposition : un long mur, les œuvres à l'échelle, une salle par collection. --- */
const salles = {
  portrait: { nom: "Portraits", mur: "#f0b3b1", encre: "#13263a" },
  animalier: { nom: "Animalier", mur: "#1f6a98", encre: "#f5f1e8" },
  paysage: { nom: "Paysages", mur: "#e97150", encre: "#13263a" },
  imaginaire: { nom: "Imaginaire", mur: "#4b2745", encre: "#f5f1e8" },
  commande: { nom: "Commandes personnalisées", mur: "#2f5d46", encre: "#f5f1e8" },
};
const PX_PAR_CM = 12;

const exposition = {
  dialog: null,
  works: [],
  index: 0,
  timer: null,

  build() {
    const d = document.createElement("dialog");
    d.id = "exhibition";
    d.className = "plein-ecran exposition";
    d.setAttribute("aria-label", "Mode exposition");
    d.innerHTML = `
      <div class="expo-salle">
        <div class="expo-sol"></div>
        <div class="expo-piste"></div>
        <div class="expo-lumiere"></div>
      </div>
      <div class="expo-haut">
        <p id="expoRoom"></p>
        <button class="outil" type="button" data-ecran aria-label="Plein écran" aria-pressed="false">${icone.ecran}</button>
        <button class="outil" type="button" data-fermer aria-label="Quitter l'exposition">${icone.croix}</button>
      </div>
      <div class="expo-bas">
        <div class="cartel-papier" aria-live="polite">
          <p class="titre-oeuvre" id="expoTitle"></p>
          <p id="expoTechnique"></p>
          <p id="expoSize"></p>
          <button class="lien" type="button" id="expoDetails">Voir de près</button>
        </div>
        <div class="expo-commandes">
          <button class="outil" type="button" data-pas="-1" aria-label="Œuvre précédente">${icone.gauche}</button>
          <span id="expoCount"></span>
          <button class="outil" type="button" data-pas="1" aria-label="Œuvre suivante">${icone.droite}</button>
          <button class="outil" type="button" data-visite aria-label="Lancer la visite guidée" aria-pressed="false">${icone.lecture}</button>
        </div>
      </div>`;
    document.body.appendChild(d);
    this.dialog = d;
    this.salle = d.querySelector(".expo-salle");
    this.piste = d.querySelector(".expo-piste");
    bindDialog(d);

    d.addEventListener("fermeture", () => {
      this.tour(false);
      if (document.fullscreenElement) document.exitFullscreen();
      if (location.hash === "#exposition") history.replaceState(null, "", location.pathname + location.search);
    });
    d.querySelectorAll("[data-pas]").forEach((b) => b.addEventListener("click", () => this.go(this.index + +b.dataset.pas, true)));
    d.querySelector("[data-visite]").addEventListener("click", () => this.tour(!this.timer));
    const screen = d.querySelector("[data-ecran]");
    if (!document.fullscreenEnabled) screen.hidden = true;
    screen.addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => showCartNotice("Le plein écran n'est pas disponible ici."));
    });
    document.addEventListener("fullscreenchange", () => screen.setAttribute("aria-pressed", String(!!document.fullscreenElement)));
    d.querySelector("#expoDetails").addEventListener("click", () => {
      this.tour(false);
      openLightbox(this.works[this.index], { list: this.works, source: this.piste.children[this.index].querySelector("img") });
    });
    d.addEventListener("keydown", (event) => {
      const moves = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 };
      if (moves[event.key]) this.go(this.index + moves[event.key], true);
      else if (event.key === "Home") this.go(0, true);
      else if (event.key === "End") this.go(this.works.length - 1, true);
      else if (event.key === " " && !event.target.closest("button")) this.tour(!this.timer);
      else return;
      event.preventDefault();
    });
    this.gestures();
    addEventListener("resize", () => this.dialog.open && this.go(this.index));
  },

  open() {
    if (!this.dialog) this.build();
    const order = Object.keys(salles);
    this.works = getAllArtworks()
      .map((art, i) => ({ art, i }))
      .sort((a, b) => order.indexOf(a.art.category) - order.indexOf(b.art.category) || a.i - b.i)
      .map(({ art }) => art);
    let left = 0;
    let room = null;
    this.places = this.works.map((art) => {
      const { w, h } = artworkCm(art);
      if (room && room !== art.category) left += 130;
      room = art.category;
      const place = { left, w, h, center: left + w / 2 };
      left += w + 85;
      return place;
    });
    this.piste.innerHTML = this.places
      .map((p) => `<div class="expo-oeuvre" style="left:${p.left * PX_PAR_CM}px;top:${(-p.h / 2) * PX_PAR_CM}px;width:${p.w * PX_PAR_CM}px;height:${p.h * PX_PAR_CM}px;font-size:${4 * PX_PAR_CM}px"></div>`)
      .join("");
    this.piste.style.transition = "none";
    this.go(0);
    showDialog(this.dialog);
    this.piste.getBoundingClientRect();
    this.piste.style.transition = "";
    this.dialog.querySelector('[data-pas="1"]').focus({ preventScroll: true });
  },

  scaleFor(place) {
    const small = innerWidth < 768;
    return Math.min((innerHeight * (small ? 0.46 : 0.6)) / place.h, (innerWidth * (small ? 0.84 : 0.56)) / place.w) / PX_PAR_CM;
  },

  move(offset = 0) {
    const place = this.places[this.index];
    const k = this.scaleFor(place);
    this.piste.style.transform = `translate3d(${-place.center * PX_PAR_CM * k + offset}px, 0, 0) scale(${k})`;
  },

  go(index, manual) {
    if (manual) this.tour(false);
    const last = this.works.length - 1;
    this.index = index < 0 ? last : index > last ? 0 : index;
    const art = this.works[this.index];
    const room = salles[art.category] || salles.commande;
    this.move();
    this.dialog.style.setProperty("--mur-salle", room.mur);
    this.dialog.style.setProperty("--encre-salle", room.encre);
    [...this.piste.children].forEach((el, i) => {
      el.classList.toggle("active", i === this.index);
      if (Math.abs(i - this.index) <= 2 && !el.firstChild) el.innerHTML = artworkImage(this.works[i], "(max-width: 767px) 84vw, 56vw", { eager: true });
    });
    const label = this.dialog.querySelector(".cartel-papier");
    const write = () => {
      this.dialog.querySelector("#expoRoom").textContent = room.nom;
      this.dialog.querySelector("#expoTitle").textContent = art.title;
      this.dialog.querySelector("#expoTechnique").textContent = `${art.technique}, ${art.year}`;
      this.dialog.querySelector("#expoSize").textContent = art.size;
      this.dialog.querySelector("#expoCount").textContent = `${this.index + 1} / ${this.works.length}`;
      label.classList.remove("change");
    };
    if (!this.dialog.open || mouvementReduit.matches) return write();
    label.classList.add("change");
    clearTimeout(this.labelTimer);
    this.labelTimer = setTimeout(write, 550);
  },

  tour(on) {
    clearInterval(this.timer);
    this.timer = on ? setInterval(() => !document.querySelector("#lightbox[open]") && this.go(this.index + 1), 6500) : null;
    const button = this.dialog.querySelector("[data-visite]");
    button.innerHTML = on ? icone.pause : icone.lecture;
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", on ? "Arrêter la visite guidée" : "Lancer la visite guidée");
  },

  gestures() {
    let from = null;
    let wheelLock = 0;
    this.salle.addEventListener("pointerdown", (event) => {
      from = event.clientX;
      this.salle.setPointerCapture(event.pointerId);
    });
    this.salle.addEventListener("pointermove", (event) => {
      if (from === null) return;
      this.piste.style.transition = "none";
      this.move((event.clientX - from) * 0.8);
    });
    const end = (event) => {
      if (from === null) return;
      const dx = event.clientX - from;
      from = null;
      this.piste.getBoundingClientRect();
      this.piste.style.transition = "";
      if (Math.abs(dx) > 50 && event.type === "pointerup") this.go(this.index + (dx < 0 ? 1 : -1), true);
      else this.move();
    };
    this.salle.addEventListener("pointerup", end);
    this.salle.addEventListener("pointercancel", end);
    this.salle.addEventListener("wheel", (event) => {
      event.preventDefault();
      const now = Date.now();
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (now - wheelLock < 900 || Math.abs(delta) < 12) return;
      wheelLock = now;
      this.go(this.index + (delta > 0 ? 1 : -1), true);
    }, { passive: false });
  },
};

function openExhibition() {
  exposition.open();
}

setupGallery();
renderFavoritesPage();
