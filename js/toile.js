/* « Prenez le pinceau » : chaque trait est fait de poils qui déposent la peinture du tableau. */

function setupPainting() {
  const section = document.querySelector("[data-peindre]");
  if (!section) return;
  const works = section.dataset.peindre.split(" ").map((slug) => artworks.find((art) => artworkSlug(art) === slug)).filter(Boolean);
  const frame = section.querySelector(".peindre-toile");
  const canvas = frame.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const choices = section.querySelector(".peindre-choix");
  const label = frame.querySelector(".cartel-papier");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const grid = 16;

  let art;
  let image;
  let pattern;
  let covered = new Set();
  let done = false;
  let run = 0;
  let touched = false;

  choices.innerHTML = works
    .map((w, i) => `<button type="button" data-i="${i}" aria-pressed="false" aria-label="${esc(w.title)}">${artworkImage(w, "4rem", { alt: "" })}</button>`)
    .join("");

  /* Pinceau : positions et caractère des poils, fixés pour garder un trait cohérent. */
  const bristles = Array.from({ length: 34 }, () => ({ r: Math.random() * 2 - 1, w: 0.03 + Math.random() * 0.09, dry: Math.random() }));

  function stroke(ax, ay, bx, by, size) {
    const angle = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    ctx.strokeStyle = pattern;
    ctx.lineCap = "round";
    for (const b of bristles) {
      if (Math.random() < b.dry * 0.22) continue;
      const o = (b.r * size) / 2;
      ctx.lineWidth = b.w * size * (0.75 + Math.random() * 0.5);
      ctx.beginPath();
      ctx.moveTo(ax + nx * o, ay + ny * o);
      ctx.lineTo(bx + nx * o, by + ny * o);
      ctx.stroke();
    }
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / (size / 3)) + 1;
    for (let i = 0; i <= steps; i++) {
      for (const o of [-0.35, 0, 0.35]) {
        const x = ax + ((bx - ax) * i) / steps + nx * o * size;
        const y = ay + ((by - ay) * i) / steps + ny * o * size;
        const cx = Math.floor((x / canvas.width) * grid);
        const cy = Math.floor((y / canvas.height) * grid);
        if (cx >= 0 && cy >= 0 && cx < grid && cy < grid) covered.add(cy * grid + cx);
      }
    }
  }

  const brush = () => canvas.width * 0.13;

  function finish() {
    if (done) return;
    done = true;
    let alpha = 0;
    const id = run;
    const fade = () => {
      if (id !== run) return;
      alpha += reduced ? 1 : 0.035;
      ctx.globalAlpha = Math.min(1, alpha * 0.3);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
      if (alpha < 1) requestAnimationFrame(fade);
      else ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    };
    fade();
    label.innerHTML = `<p class="titre-oeuvre">${esc(art.title)}</p><p>${esc(art.technique)}</p><p>${esc(art.size)}</p><button class="lien" type="button" data-oeuvre="${esc(artworkId(art))}">Voir le tableau</button>`;
    frame.classList.add("finie");
  }

  function clear() {
    run++;
    done = false;
    covered = new Set();
    frame.classList.remove("finie");
    label.innerHTML = "";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  /* Peint tout seul, en larges passages d'un bord à l'autre. */
  function autoPaint(passes = 9, complete = true) {
    if (!image) return;
    if (done) clear();
    const id = ++run;
    if (reduced) return complete && finish();
    const w = canvas.width;
    const h = canvas.height;
    const size = (h / 9) * 1.7;
    let pass = 0;
    let t = 0;
    let last = null;
    const step = () => {
      if (id !== run) return;
      t += 0.05;
      const k = Math.min(1, t);
      const x = (pass % 2 ? 1 - k : k) * w * 1.1 - w * 0.05;
      const y = ((pass + 0.5) / 9) * h + Math.sin(k * 3 + pass) * h * 0.02;
      if (last) stroke(last.x, last.y, x, y, size);
      last = { x, y };
      if (t >= 1) {
        pass++;
        t = 0;
        last = null;
      }
      if (pass < passes) requestAnimationFrame(step);
      else if (complete) finish();
    };
    step();
  }

  async function choose(index) {
    art = works[index];
    choices.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === index)));
    const media = artMedia[art.image];
    const width = Math.min(1100, media.w);
    frame.style.setProperty("--r", artworkRatio(art).toFixed(4));
    canvas.width = width;
    canvas.height = Math.round(width / artworkRatio(art));
    clear();
    const id = run;
    const next = new Image();
    next.className = "peindre-esquisse";
    next.alt = "";
    next.src = `${media.base}-${media.widths.find((w) => w >= 800) || media.widths.at(-1)}.webp`;
    try {
      await next.decode();
    } catch {
      return;
    }
    if (id !== run) return;
    image = next;
    frame.style.setProperty("--fond", `url("${next.src}")`);
    frame.style.setProperty("--cx", `${media.cadre[0] * 100}%`);
    frame.style.setProperty("--cy", `${media.cadre[1] * 100}%`);
    frame.querySelector(".peindre-esquisse")?.remove();
    frame.querySelector(".peindre-papier").after(next);
    pattern = ctx.createPattern(image, "no-repeat");
    pattern.setTransform(new DOMMatrix().scale(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight));
    // Quelques premiers gestes montrent ce que fait la toile.
    if (!touched) autoPaint(2, false);
  }

  let last = null;
  const at = (event) => {
    const box = canvas.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * canvas.width, y: ((event.clientY - box.top) / box.height) * canvas.height };
  };
  canvas.addEventListener("pointermove", (event) => {
    if (!image || done) return;
    if (!touched) {
      touched = true;
      run++;
    }
    const events = event.getCoalescedEvents?.() || [];
    for (const e of events.length ? events : [event]) {
      const p = at(e);
      if (last && Math.hypot(p.x - last.x, p.y - last.y) > 3) stroke(last.x, last.y, p.x, p.y, brush());
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 3) last = p;
    }
    if (covered.size > grid * grid * 0.6) finish();
  });
  ["pointerleave", "pointercancel", "pointerup"].forEach((type) => canvas.addEventListener(type, () => (last = null)));

  choices.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    touched = false;
    choose(+button.dataset.i);
  });
  section.querySelector("[data-peindre-auto]").addEventListener("click", () => {
    touched = true;
    autoPaint();
  });
  section.querySelector("[data-peindre-vider]").addEventListener("click", () => {
    touched = true;
    clear();
  });

  // L'image n'est chargée qu'à l'approche de la section.
  frame.style.setProperty("--r", artworkRatio(works[0]).toFixed(4));
  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    choose(0);
  }, { rootMargin: "-15% 0px" });
  seen.observe(frame);
}

setupPainting();
