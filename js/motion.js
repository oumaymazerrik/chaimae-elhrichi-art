/* Mouvements communs : apparitions, en-tête, progression, zoom au survol, boutons. */

const sansMouvement = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pointeurFin = matchMedia("(hover: hover) and (pointer: fine)").matches;

/* Découpe un titre en mots masqués ; le texte reste lisible par les lecteurs d'écran. */
function splitWords(element) {
  let i = 0;
  const words = element.textContent.trim().split(/\s+/);
  element.textContent = "";
  words.forEach((word, n) => {
    const outer = document.createElement("span");
    const inner = document.createElement("span");
    outer.className = "mot";
    inner.textContent = word;
    inner.style.setProperty("--i", i++);
    outer.appendChild(inner);
    element.append(outer, n < words.length - 1 ? " " : "");
  });
}

const revealObserver = new IntersectionObserver(
  (entries) =>
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("visible");
      revealObserver.unobserve(entry.target);
    }),
  { threshold: 0.08, rootMargin: "0px 0px -6% 0px" }
);

function observeReveals() {
  document.querySelectorAll("[data-reveal]:not(.pret)").forEach((element) => {
    if (element.dataset.reveal === "mots" && !sansMouvement) splitWords(element);
    element.classList.add("pret");
    if (sansMouvement) element.classList.add("visible");
    else revealObserver.observe(element);
  });
}

function setupScrollChrome() {
  const header = document.querySelector(".entete");
  if (!header) return;
  const bar = document.createElement("div");
  bar.className = "progression";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  let last = scrollY;
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = Math.max(0, scrollY);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 200 ? Math.min(1, y / max) : 0})`;
    const threshold = document.body.dataset.page === "home" ? innerHeight * 0.85 : 40;
    header.classList.toggle("defile", y > threshold);
    if (Math.abs(y - last) > 6) {
      const hidden = y > last && y > 160;
      header.classList.toggle("cache", hidden);
      document.body.classList.toggle("entete-visible", !hidden);
      last = y;
    }
  };
  document.body.classList.add("entete-visible");
  addEventListener("scroll", () => {
    if (!ticking) requestAnimationFrame(update);
    ticking = true;
  }, { passive: true });
  update();
}

/* Le zoom au survol suit le pointeur, comme quand on s'approche d'une toile. */
function setupHoverZoom() {
  if (!pointeurFin || sansMouvement) return;
  document.addEventListener("pointermove", (event) => {
    const frame = event.target.closest?.(".toile");
    if (!frame) return;
    const box = frame.getBoundingClientRect();
    frame.style.setProperty("--px", `${((event.clientX - box.left) / box.width) * 100}%`);
    frame.style.setProperty("--py", `${((event.clientY - box.top) / box.height) * 100}%`);
  }, { passive: true });
}

function setupMagnetic() {
  if (!pointeurFin || sansMouvement) return;
  document.querySelectorAll("[data-magnetique]").forEach((element) => {
    element.addEventListener("pointermove", (event) => {
      const box = element.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) * 0.18;
      const y = (event.clientY - box.top - box.height / 2) * 0.28;
      element.style.translate = `${x}px ${y}px`;
      element.style.transitionProperty = "color";
    });
    element.addEventListener("pointerleave", () => {
      element.style.transition = "color 0.55s, translate 0.7s cubic-bezier(0.16, 1, 0.3, 1)";
      element.style.translate = "";
    });
  });
}

/* L'ouverture complète ne se joue qu'une fois par visite. */
try {
  sessionStorage.setItem("chaimae-ouverture", "1");
} catch {}

observeReveals();
setupScrollChrome();
setupHoverZoom();
setupMagnetic();
