# Site de Chaimae Elhrichi, artiste peintre

Galerie d'art en ligne : site statique en HTML, CSS et JavaScript, sans étape de compilation. Il se publie tel quel sur GitHub Pages.

Pour le voir sur votre ordinateur, ouvrez `index.html` dans un navigateur, ou lancez un petit serveur local :

```
python -m http.server 8000
```

## Pages

| Fichier | Contenu |
| --- | --- |
| `index.html` | Accueil : ouverture plein écran, œuvres à la même échelle, vidéo, avant/après, collections, étapes d'une commande |
| `galerie.html` | Filtres, visionneuse avec zoom, mode exposition |
| `apropos.html` | Démarche de l'artiste |
| `commander.html` | Demande de commande (WhatsApp ou email) |
| `contact.html` | Instagram, WhatsApp, email |
| `favoris.html`, `panier.html` | Wishlist et panier |
| `compte.html`, `inscription.html` | Compte client |
| `admin.html`, `admin-espace.html` | Espace artiste |

Liens directs utiles : `galerie.html?categorie=portrait`, `galerie.html#oeuvre-05`, `galerie.html#exposition`, `commander.html?tableau=Titre`.

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `data.js` | Le catalogue : titres, catégories, techniques, formats, prix, descriptions |
| `media.js` | Dimensions des images web (fichier généré, ne pas modifier à la main) |
| `script.js` | Panier, wishlist, compte, formulaires, recherche, en-tête, thème |
| `js/visite.js` | Visionneuse et mode exposition |
| `js/motion.js` | Apparitions, barre de progression, zoom au survol, boutons |
| `js/cinema.js` | Scènes liées au défilement (accueil et À propos), avec GSAP et Lenis |
| `js/salon.js` | « La transformation par l'art » : salon avant/après et choix du tableau accroché |
| `js/toile.js` | « Prenez le pinceau » : toile de l'accueil où le visiteur peint et révèle un tableau |
| `admin.js` | Espace artiste |
| `styles.css` | Couleurs, typographies et espacements en variables CSS au début du fichier, puis les composants |

GSAP, ScrollTrigger et Lenis sont dans `js/vendor`, les polices dans `fonts` : le site n'appelle aucun service extérieur pour s'afficher.

## Ajouter une œuvre au site

1. Déposer la photo dans `CHAMASITE`, par exemple `oeuvre-17.jpeg`.
2. Ajouter l'œuvre dans `data.js`, sur le modèle des autres.
3. Facultatif mais conseillé, pour une image nette et légère : ajouter les quatre coins de la toile dans `outils/generer-images.py`, puis lancer `pip install pillow` et `python outils/generer-images.py`.

Les photos d'origine ne sont jamais modifiées. Le script crée des copies redressées dans `CHAMASITE/web`. La visionneuse permet de voir la photo d'origine.

## Coordonnées

Le numéro WhatsApp et l'email sont au début de `script.js`. Ils apparaissent aussi dans `contact.html` et dans le pied de page de chaque page (WhatsApp).

Après une modification de `styles.css` ou d'un script, changer le numéro `?v=` dans les pages HTML pour que les visiteurs reçoivent la nouvelle version.

## Limites à connaître

Le site n'a pas de serveur. Cela a des conséquences :

- **Espace artiste.** Le mot de passe est lisible dans `admin.js`, qui est public. Il ne protège rien de confidentiel.
- **Tableaux ajoutés dans l'espace artiste.** Ils restent dans le navigateur utilisé et les visiteurs ne les voient pas. Pour les publier, il faut passer par `data.js`.
- **Comptes clients.** Ils existent seulement dans le navigateur du client, sans vérification d'email ni récupération de mot de passe.
- **Commandes.** Elles partent par WhatsApp ou email. Aucune n'est enregistrée sur le site.
- **Paiement.** Il n'y en a pas en ligne. Il faudrait un serveur et un compte Stripe, PayPal, CMI ou Payzone.
- **Image de référence.** Le client doit la joindre lui-même dans la conversation WhatsApp.

## Accessibilité et mouvement

Le site se parcourt au clavier. Dans la visionneuse : flèches pour changer d'œuvre, `+`, `-` et `0` pour le zoom, Échap pour fermer. Dans le mode exposition : flèches, Espace pour la visite guidée, Échap pour sortir.

Si le système demande de réduire les animations, les scènes animées, le défilement fluide et la lecture automatique de la vidéo sont désactivés.

## Couleurs et matière

- Les couleurs du site (`:root` dans `styles.css`) sont inspirées des tableaux : nuit, océan, soleil, corail, rose, forêt, sur un fond de toile ivoire.
- Les coups de pinceau (`CHAMASITE/web/touche-*.webp`) sont des détails des tableaux de Chaimae découpés par un masque de brosse. `outils/generer-images.py` les fabrique (liste `TOUCHES`), ainsi que les cinq couleurs de chaque tableau (`palette` dans `media.js`). Un tableau ajouté depuis l'espace artiste n'a pas de palette : elle est simplement masquée.
- Les tableaux proposés dans « Prenez le pinceau » se choisissent dans `index.html`, attribut `data-peindre`.

## Cadre et salon

- Tous les tableaux portent le même cadre, noyer à filet doré, dessiné par `encadrer()` dans `outils/generer-images.py`. Les cadres réels des photos sont laissés de côté ; la photo d'origine reste visible dans la vue agrandie. Une œuvre ajoutée depuis l'espace artiste reçoit le même cadre à l'affichage (`framedImage` dans `script.js`).
- Le salon avant/après utilise `CHAMASITE/salon-avant.png` : le script en tire le dessin au crayon et la zone du mur à colorer. Les tableaux proposés et la couleur du mur se règlent dans `index.html`, attribut `data-accrocher` (`oeuvre:couleur`). C'est un aperçu décoratif : la taille du tableau est approchée d'après son format.
