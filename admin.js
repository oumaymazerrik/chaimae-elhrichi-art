/* Espace artiste. Le mot de passe est lisible dans ce fichier public : il écarte
   les curieux mais ne protège pas de vraies données. */
const adminPassword = "chaimae2026";
const adminSessionKey = "chaimae-admin-session";
const adminPrivatePage = "admin-espace.html";
const adminLoginPage = "admin.html";
const imageMaxSide = 1600;

function isAdminConnected() {
  return localStorage.getItem(adminSessionKey) === "true";
}

/* Réduit la photo pour qu'elle tienne dans l'espace du navigateur (environ 5 Mo). */
async function prepareImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, imageMaxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { image: canvas.toDataURL("image/jpeg", 0.85), w: canvas.width, h: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function setupAdminLogin() {
  const form = document.querySelector("#adminLogin");
  if (!form) return;
  if (isAdminConnected()) {
    location.replace(adminPrivatePage);
    return;
  }
  const input = document.querySelector("#adminPassword");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    setMessage("#adminLoginMessage", "", true);
    if (!validateForm(form)) return;
    if (input.value === adminPassword) {
      localStorage.setItem(adminSessionKey, "true");
      location.href = adminPrivatePage;
      return;
    }
    setMessage("#adminLoginMessage", "Mot de passe incorrect.", true);
    input.select();
  });
}

function setupAdminPrivate() {
  const panel = document.querySelector("#adminPanel");
  if (!panel) return;
  if (!isAdminConnected()) {
    location.replace(adminLoginPage);
    return;
  }
  panel.hidden = false;

  const $ = (selector) => panel.querySelector(selector);
  const form = $("#adminArtworkForm");
  const preview = $("#adminPreview");
  let editing = null;

  /* Tableau */
  function render() {
    const stored = getStoredArtworks();
    const all = getAllArtworks();
    const local = new Set(stored.map(artworkId));
    const usage = (localStorage.getItem(storedArtworksKey) || "").length / 1e6;

    $("[data-total]").textContent = all.length;
    $("#adminStats").innerHTML = [
      ["Au catalogue", all.length],
      ["Publiés sur le site", artworks.length],
      ["Dans ce navigateur", stored.length],
      ["Espace utilisé", `${usage.toFixed(1).replace(".", ",")} / 5 Mo`],
    ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");
    $("#adminLocalNotice").hidden = !stored.length;

    const query = normalize($("#adminSearch").value.trim());
    const category = $("#adminCategory").value;
    const state = $("#adminState").value;
    const rows = all.filter((art) => {
      const isLocal = local.has(artworkId(art));
      return normalize(`${art.title} ${art.technique}`).includes(query) && (!category || art.category === category) && (!state || (state === "local") === isLocal);
    });

    $("#adminCount").textContent = `${rows.length} tableau${rows.length > 1 ? "x" : ""}`;
    $(".tableau").hidden = !rows.length;
    $("#adminEmpty").hidden = !!rows.length;
    $("#adminEmpty").textContent = state === "local" && !stored.length ? "Aucun nouveau tableau ajouté pour le moment." : "Aucun tableau ne correspond à ces critères.";
    $("#adminArtList").innerHTML = rows
      .map((art) => {
        const id = esc(artworkId(art));
        const isLocal = local.has(artworkId(art));
        return `
          <tr>
            <td>${artworkImage(art, "3.5rem", { alt: "" })}</td>
            <td><span class="titre-oeuvre">${esc(art.title)}</span><br /><span class="discret">${esc(art.technique)}</span></td>
            <td>${esc(categoryLabel[art.category] || art.category)}</td>
            <td>${esc(art.size)}</td>
            <td>${esc(art.price)}</td>
            <td><span class="etat${isLocal ? " local" : ""}">${isLocal ? "Ce navigateur" : "Publié"}</span></td>
            <td class="fin">${
              isLocal
                ? `<button type="button" data-edit-art="${id}" aria-label="Modifier ${esc(art.title)}">Modifier</button><button class="danger" type="button" data-delete-art="${id}" aria-label="Supprimer ${esc(art.title)}">Supprimer</button>`
                : `<a href="galerie.html#${esc(artworkSlug(art))}" aria-label="Voir ${esc(art.title)}">Voir</a>`
            }</td>
          </tr>`;
      })
      .join("");
  }

  ["#adminSearch", "#adminCategory", "#adminState"].forEach((selector) => $(selector).addEventListener("input", render));

  /* Navigation entre les vues */
  function show(focus) {
    const wanted = location.hash.slice(1);
    const view = $(`[data-vue="${CSS.escape(wanted)}"]`) ? wanted : "tableaux";
    panel.querySelectorAll("[data-vue]").forEach((section) => (section.hidden = section.dataset.vue !== view));
    panel.querySelectorAll("[data-vue-lien]").forEach((link) => {
      if (link.dataset.vueLien === view) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    if (view !== "ajouter" && editing) resetForm();
    if (focus) {
      window.scrollTo(0, 0);
      $(`[data-vue="${view}"] h1`).focus({ preventScroll: true });
    }
  }
  addEventListener("hashchange", () => show(true));

  /* Ajout et modification */
  function resetForm() {
    editing = null;
    form.reset();
    form.elements.image.required = true;
    preview.hidden = true;
    preview.removeAttribute("src");
    form.querySelectorAll(".erreur").forEach((el) => (el.textContent = ""));
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    $("#adminFormTitle").textContent = "Ajouter un tableau";
    $("#adminSubmit").textContent = "Ajouter le tableau";
    setMessage("#adminFormMessage", "");
  }

  function edit(id) {
    const art = findArtwork(id);
    if (!art) return;
    resetForm();
    editing = id;
    ["title", "category", "technique", "size", "year", "price", "note"].forEach((field) => (form.elements[field].value = art[field] || ""));
    form.elements.image.required = false;
    preview.src = art.image;
    preview.hidden = false;
    $("#adminFormTitle").textContent = "Modifier le tableau";
    $("#adminSubmit").textContent = "Enregistrer les changements";
    location.hash = "ajouter";
  }

  form.elements.image.addEventListener("change", () => {
    const file = form.elements.image.files[0];
    if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
    preview.hidden = !file;
    if (file) preview.src = URL.createObjectURL(file);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateForm(form)) return;
    const submit = $("#adminSubmit");
    const data = new FormData(form);
    const file = data.get("image");
    const value = (name, fallback) => String(data.get(name) || "").trim() || fallback;
    submit.disabled = true;
    setMessage("#adminFormMessage", "Préparation de l'image…");
    try {
      const current = editing ? findArtwork(editing) : null;
      const picture = file?.size ? await prepareImage(file) : { image: current.image, w: current.w, h: current.h };
      const artwork = {
        id: current?.id || `custom-${Date.now()}`,
        title: value("title", "Sans titre"),
        category: value("category", "commande"),
        ...picture,
        technique: value("technique", "Technique non précisée"),
        size: value("size", "Format non précisé"),
        year: value("year", "2026"),
        price: value("price", "Sur demande"),
        note: value("note", "Nouveau tableau ajouté par l'artiste."),
      };
      const stored = getStoredArtworks();
      const next = current ? stored.map((art) => (artworkId(art) === editing ? artwork : art)) : [artwork, ...stored];
      if (!saveStoredArtworks(next)) {
        setMessage("#adminFormMessage", "L'espace de ce navigateur est plein. Supprimez un tableau ajouté ou choisissez une image plus légère.", true);
        return;
      }
      const done = current ? `« ${artwork.title} » est modifié.` : `« ${artwork.title} » est ajouté dans ce navigateur.`;
      resetForm();
      render();
      location.hash = "tableaux";
      showCartNotice(done);
    } catch {
      setMessage("#adminFormMessage", "Cette image est impossible à lire. Essayez un fichier JPEG, PNG ou WebP.", true);
    } finally {
      submit.disabled = false;
    }
  });

  $("#adminCancel").addEventListener("click", () => {
    resetForm();
    location.hash = "tableaux";
  });

  $("#adminArtList").addEventListener("click", (event) => {
    const editButton = event.target.closest("[data-edit-art]");
    if (editButton) return edit(editButton.dataset.editArt);
    const deleteButton = event.target.closest("[data-delete-art]");
    if (!deleteButton) return;
    const id = deleteButton.dataset.deleteArt;
    const box = $("#adminConfirm");
    $("#adminConfirmText").textContent = `« ${findArtwork(id)?.title} » sera retiré de ce navigateur. Cette action ne peut pas être annulée.`;
    box.returnValue = "non";
    box.onclose = () => {
      if (box.returnValue !== "oui") return;
      saveStoredArtworks(getStoredArtworks().filter((art) => artworkId(art) !== id));
      render();
      showCartNotice("Tableau supprimé.");
    };
    box.showModal();
  });

  $("#adminLogoutButton").addEventListener("click", () => {
    localStorage.removeItem(adminSessionKey);
    location.href = adminLoginPage;
  });

  render();
  show(false);
}

setupAdminLogin();
setupAdminPrivate();
