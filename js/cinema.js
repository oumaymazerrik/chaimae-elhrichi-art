/* Scènes pilotées par le défilement (GSAP, ScrollTrigger, Lenis) : accueil et À propos. */

/* Contenu issu du catalogue ------------------------------------------------------- */
function renderEnfilade() {
  const rail = document.querySelector("[data-featured]");
  if (!rail) return;
  const works = rail.dataset.featured.split(" ").map((slug) => artworks.find((art) => artworkSlug(art) === slug)).filter(Boolean);
  const html = works
    .map((art) => {
      const { w } = artworkCm(art);
      return `
        <div class="accroche">
          <button class="toile" type="button" data-oeuvre="${esc(artworkId(art))}" aria-label="Voir « ${esc(art.title)} » en grand" style="--l:${w.toFixed(1)};--r:${artworkRatio(art).toFixed(4)}">${artworkImage(art, `(max-width: 767px) ${Math.round(w * 0.72)}vw, ${Math.round(w * 0.8)}vh`, { alt: "" })}</button>
          <div class="cartel"><h3 class="titre-oeuvre">${esc(art.title)}</h3><p>${esc(art.technique)}</p><p>${esc(art.size)}</p></div>
        </div>`;
    })
    .join("");
  rail.insertAdjacentHTML("afterbegin", html);
  // Sans cela, l'aimantation du défilement garde la dernière étape à l'écran.
  rail.scrollLeft = 0;
}

function renderRooms() {
  const list = document.querySelector("[data-salles]");
  if (!list) return;
  const view = document.querySelector(".salles-vue");
  const section = list.closest(".salles");
  const all = getAllArtworks();
  const links = [...list.querySelectorAll("a")];
  links.forEach((link) => {
    const works = all.filter((art) => art.category === link.dataset.salle);
    const cover = artworks.find((art) => artworkSlug(art) === link.dataset.image) || works[0];
    link.querySelector("span").textContent = `${works.length} œuvre${works.length > 1 ? "s" : ""}`;
    if (!cover) return;
    link.insertAdjacentHTML("beforeend", artworkImage(cover, "4rem", { alt: "" }));
    view.insertAdjacentHTML("beforeend", artworkImage(cover, "30vw", { alt: "" }));
    const paint = { portrait: "rose", animalier: "ocean", paysage: "corail", imaginaire: "soleil", commande: "foret" }[link.dataset.salle];
    const light = ["ocean", "foret"].includes(paint);
    const show = () => {
      section.style.setProperty("--mur", `var(--${paint})`);
      ["--encre", "--encre-2", "--accent"].forEach((name) => section.style.setProperty(name, light ? "var(--ivoire)" : "var(--encre-bleue)"));
      section.style.setProperty("--trait", light ? "rgb(245 241 232 / 0.4)" : "rgb(19 38 58 / 0.35)");
      [...view.children].forEach((img, i) => img.classList.toggle("active", i === links.indexOf(link)));
    };
    link.addEventListener("pointerenter", show);
    link.addEventListener("focus", show);
  });
  view.children[0]?.classList.add("active");
}

function renderFrieze() {
  const track = document.querySelector("[data-frise]");
  if (!track) return;
  track.innerHTML = getAllArtworks()
    .map((art) => `<button class="toile" type="button" data-oeuvre="${esc(artworkId(art))}" aria-label="Voir « ${esc(art.title)} » en grand" style="--r:${artworkRatio(art).toFixed(4)}">${artworkImage(art, "40vw", { alt: "" })}</button>`)
    .join("");
}

renderEnfilade();
renderRooms();
renderFrieze();

/* Mise en scène ----------------------------------------------------------------------- */
function setupCinema() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !window.gsap) return;
  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: "none" });
  ScrollTrigger.config({ ignoreMobileResize: true });

  if (window.Lenis && matchMedia("(pointer: fine)").matches) {
    window.lenis = new Lenis({ lerp: 0.11 });
    window.lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => window.lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const hero = document.querySelector(".ouverture");
  if (hero) {
    // La lumière baisse et la salle suivante glisse par-dessus.
    const stage = hero.querySelector(".ouverture-plateau");
    gsap
      .timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true, pin: true, pinSpacing: false } })
      .to(stage, { scale: 1.12, opacity: 0.25 }, 0)
      .to(".nom", { yPercent: -40 }, 0);

    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const plans = [...hero.querySelectorAll("[data-profondeur]")].map((el) => ({
        depth: +el.dataset.profondeur,
        x: gsap.quickTo(el, "x", { duration: 1.3, ease: "power3" }),
        y: gsap.quickTo(el, "y", { duration: 1.3, ease: "power3" }),
      }));
      hero.addEventListener("pointermove", (event) => {
        const dx = event.clientX / innerWidth - 0.5;
        const dy = event.clientY / innerHeight - 0.5;
        plans.forEach((p) => {
          p.x(-dx * p.depth);
          p.y(-dy * p.depth * 0.6);
        });
      }, { passive: true });
    }
  }

  const media = gsap.matchMedia();
  media.add("(min-width: 768px)", () => {
    const room = document.querySelector(".enfilade");
    if (room) {
      const track = room.querySelector(".enfilade-piste");
      const distance = () => Math.max(0, track.scrollWidth - innerWidth);
      const walk = gsap.to(track, {
        x: () => -distance(),
        scrollTrigger: { trigger: room, start: "top top", end: () => `+=${distance()}`, pin: true, scrub: true, invalidateOnRefresh: true, anticipatePin: 1 },
      });
      // Au clavier, amener l'œuvre qui reçoit le focus dans le champ.
      track.addEventListener("focusin", (event) => {
        if (!event.target.matches(":focus-visible")) return;
        room.scrollLeft = 0;
        const t = walk.scrollTrigger;
        const box = event.target.getBoundingClientRect();
        const x = box.left + box.width / 2 - innerWidth / 2 - gsap.getProperty(track, "x");
        window.scrollTo({ top: Math.min(t.end, Math.max(t.start, t.start + x)), behavior: "instant" });
      });
    }
    gsap.utils.toArray("[data-derive]").forEach((el) => {
      gsap.fromTo(el, { y: +el.dataset.derive }, { y: -el.dataset.derive, scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
    });
  });

  const close = document.querySelector(".approche");
  if (close) {
    // « Regarder de loin, puis s'approcher » : la phrase de l'artiste, mise en mouvement.
    gsap.set(".approche-texte.pres", { autoAlpha: 0, y: 40 });
    gsap
      .timeline({ scrollTrigger: { trigger: close, start: "top top", end: "+=190%", pin: true, scrub: true, anticipatePin: 1 } })
      .to({}, { duration: 0.12 })
      .to(".approche-image img", { scale: () => (innerWidth < 768 ? 3 : 3.4), duration: 1, ease: "power1.inOut" })
      .to(".approche-texte.loin", { autoAlpha: 0, y: -40, duration: 0.22 }, 0.28)
      .to(".approche-texte.pres", { autoAlpha: 1, y: 0, duration: 0.25 }, 0.68)
      .to({}, { duration: 0.2 });
  }

  const frieze = document.querySelector("[data-frise]");
  if (frieze) {
    gsap.to(frieze, {
      x: () => -(frieze.scrollWidth - innerWidth),
      scrollTrigger: { trigger: frieze.parentElement, start: "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true },
    });
  }

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

setupCinema();
