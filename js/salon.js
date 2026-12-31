/* « La transformation par l'art » : le salon passe de l'esquisse à la peinture, avec le tableau choisi. */

function setupSalon() {
  const salon = document.querySelector("[data-salon]");
  if (!salon) return;
  const range = salon.querySelector("input");
  const picture = salon.querySelector(".accroche-salon");
  const picker = document.querySelector("[data-accrocher]");
  const choices = picker.querySelector(".accrocher-choix");
  const link = picker.querySelector("[data-oeuvre]");
  const [before, after] = salon.querySelectorAll(".compare-nom");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const works = picker.dataset.accrocher
    .split(" ")
    .map((entry) => entry.split(":"))
    .map(([slug, color]) => ({ art: artworks.find((a) => artworkSlug(a) === slug), color: `#${color}` }))
    .filter(({ art }) => art);
  let run = 0;

  function set(value) {
    salon.style.setProperty("--split", value.toFixed(2));
    before.style.opacity = value > 30 ? 1 : 0;
    after.style.opacity = value < 72 ? 1 : 0;
    range.value = value;
    range.setAttribute("aria-valuetext", `${Math.round(100 - value)} % avec le tableau`);
  }

  function sweep(to, duration) {
    const id = ++run;
    const from = parseFloat(salon.style.getPropertyValue("--split"));
    if (reduced) return Promise.resolve(set(to));
    return new Promise((resolve) => {
      let start;
      const step = (now) => {
        if (id !== run) return;
        start ??= now;
        const t = Math.min(1, (now - start) / duration);
        set(from + (to - from) * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2));
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  function hang({ art, color }) {
    const holder = document.createElement("div");
    holder.innerHTML = artworkImage(art, "(max-width: 767px) 55vw, 30vw", { alt: `${art.title} accroché au-dessus du canapé`, eager: true });
    const next = holder.firstElementChild;
    ["src", "srcset", "width", "height", "alt"].forEach((name) => picture.setAttribute(name, next.getAttribute(name)));
    picture.style.setProperty("--l", artworkCm(art).w.toFixed(1));
    salon.style.setProperty("--teinte", color);
    const colors = artworkPalette(art);
    salon.style.setProperty("--charge", `linear-gradient(90deg, ${colors.map((c, i) => `${c} ${i * 20 + 4}%, ${c} ${i * 20 + 15}%`).join(", ")})`);
    link.dataset.oeuvre = artworkId(art);
    link.textContent = `Voir « ${art.title} »`;
    return picture.decode().catch(() => {});
  }

  choices.innerHTML = works
    .map(({ art }, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}" aria-label="${esc(art.title)}">${artworkImage(art, "4rem", { alt: "" })}</button>`)
    .join("");
  picker.hidden = false;

  choices.addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    choices.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    const work = works[button.dataset.i];
    await sweep(106, 800);
    await hang(work);
    if (button.getAttribute("aria-pressed") === "true") sweep(14, 1500);
  });
  range.addEventListener("input", () => {
    run++;
    set(+range.value);
  });

  set(reduced ? 38 : 100);
  // Le tableau de départ est déjà dans la page : ses couleurs sont chargées à l'approche de la section.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    if (choices.querySelector('[aria-pressed="true"]').dataset.i === "0") hang(works[0]);
  }, { rootMargin: "60% 0px" });
  near.observe(salon);
  if (reduced) return;
  // Premier passage du pinceau quand la pièce apparaît.
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    sweep(38, 2200);
  }, { threshold: 0.45 });
  seen.observe(salon);
}

setupSalon();
