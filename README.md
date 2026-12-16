# ⚡ NutriCore — Calculator & Onboarding App

**NutriCore** est une application web moderne et interactive (*Web App*) conçue pour permettre aux utilisateurs de calculer précisément leurs besoins énergétiques journaliers (BMR & TDEE) ainsi que leur répartition en macronutriments (Protéines, Lipides, Glucides) selon leur objectif physique.

---

## 📁 Structure du projet

Le projet est un site statique sans dépendance ni étape de build :

- **`index.html`** : structure de la page (landing, formulaire en 3 étapes, écran de chargement, dashboard, suivi historique).
- **`style.css`** : tous les styles (design anthracite adouci & jaune signature `#F5C518`, responsive, animations).
- **`app.js`** : toute la logique (navigation entre étapes, validation, calculs BMR/TDEE/macros, historique local, avis automatique, export CSV, installation PWA).
- **`manifest.webmanifest`** + **`service-worker.js`** : rendent le site installable comme une application (PWA) et utilisable hors ligne.
- **`icon-192.png`**, **`icon-512.png`**, **`icon-maskable-512.png`**, **`apple-touch-icon.png`** : icônes de l'application (éclair jaune sur fond noir, comme le favicon SVG inline).

---

## 🌟 Fonctionnalités Principales

- **Page d'Accueil personnalisée** : présentation façon App Store « Aujourd'hui », avec la date, un grand « Bonjour » (ou « Bonsoir » à partir de 18 h) suivi du prénom **uniquement si l'utilisateur l'a lui-même renseigné dans le Profil** (aucun prénom par défaut), et l'avatar rond en haut à droite (photo ou initiales du nom saisi) qui mène à l'onglet Profil. Le reste de l'accueil (marque NutriCore, bouton, bilan sauvegardé, encadré d'installation) reste centré verticalement à l'écran quand il y tient.
- **Barre de navigation « glass »** : barre flottante en pilule arrondie en bas de l'écran, effet verre dépoli (`backdrop-filter`), onglet actif en jaune, avec cinq onglets — **Accueil**, **Suivi**, **Conseils** au centre (fiches nutrition dépliables : protéines, sèche, prise de masse propre, hydratation, sommeil et récupération, créatine, suivies d'une FAQ dépliable en 10 questions — calcul des calories BMR/TDEE, IMC et PDC, protéines, moyenne hebdomadaire, plateau de poids, créatine, compléments, données locales, installation sur l'écran d'accueil et effacement des données — puis une zone Contact en bas avec bouton « Écrire au support » ouvrant un e-mail vers nutricore.support@gmail.com, avec mention qu'il s'agit de conseils généraux et non d'un avis médical), **Boutiques** (écran inspiré de l'appli Shop, dans l'identité noir/jaune : avatar du profil menant à l'onglet Profil, recherche « Rechercher une boutique » filtrant en direct, puces de catégories défilantes Toutes / Vêtements / Chaussures / Nutrition / Compléments / Accessoires / Équipement, et grandes cartes arrondies par boutique — logo officiel de la marque dans le rond (repli sur l’initiale si le logo ne charge pas), description courte, tuiles catégories défilantes illustrées chacune par une image officielle différente et cohérente avec son titre (ex. T-shirts, Shorts et Accessoires chez Gymshark) (repli automatique sur un dégradé noir/jaune si une image ne charge pas ; images externes jamais mises en cache) quand une catégorie est choisie, chaque carte ne montre que ses tuiles de cette catégorie, remises en premier, pour rester cohérent (pas d'image nutrition dans Vêtements, et inversement ; en « Toutes », ordre d'origine) et « Parcourir tout » avec flèche ronde, le tout ouvrant le site dans un nouvel onglet ; aucun prix, produit précis, note ou avis, uniquement des accès). Boutiques (32) : Gymshark, Prozis, Nutrimuscle, Bulk, Myprotein, EAFIT, Nike, adidas, Décathlon, Under Armour, Puma, Intersport, Eric Favre, Optimum Nutrition, SBD, Rogue Fitness, New Balance, Asics, Gorilla Wear, BioTechUSA, Eleiko, Foot Locker, Courir, JD Sports, Scitec Nutrition, Yamamoto Nutrition, Applied Nutrition, ESN, Harbinger, Versa Gripps, Again Faster et ATX et **Profil** (voir ci-dessous). Après un déploiement, l’application installée se met à jour toute seule : vérification à l’ouverture et au retour au premier plan, rechargement automatique unique quand le nouveau service worker prend le contrôle, version affichée et bouton de vérification manuelle dans les Paramètres du profil. La barre est masquée pendant le formulaire en 3 étapes et l'écran de chargement pour ne pas gêner le parcours.
- **Formulaire par Étapes (Wizard / Onboarding)** :
  - **Barre de progression dynamique** (33 %, 66 %, 100 %) offrant un retour visuel en temps réel.
  - **Mensurations** (Sexe, Âge, Taille, Poids).
  - **Niveau d'activité physique** (de Sédentaire à Très Actif).
  - **Objectif personnel** (Sèche, Sèche excessive, Maintien, Prise de masse, Prise de masse excessive).
- **Validation & Contrôle Strict des Données** :
  - Blocage de la progression si des champs sont vides.
  - Fenêtre pop-up personnalisée en cas de données invalides.
  - Limites physiologiques réalistes (Âge : 1–120 ans, Taille : 50–280 cm, Poids : 20–600 kg).
  - **Plancher de sécurité** : l'objectif calorique ne descend jamais sous 1 200 kcal par jour ; si ce plancher s'applique, c'est indiqué dans le résultat.
- **Calculs Énergétiques en Arrière-Plan** :
  - **BMR** (*Basal Metabolic Rate*) basé sur la formule de **Mifflin-St Jeor**.
  - **TDEE** (*Total Daily Energy Expenditure*) ajusté selon le niveau d'activité.
  - Répartition précise des **Macronutriments** (2 g/kg de protéines, 1 g/kg de lipides, le reste en glucides).
- **Dashboard Récapitulatif** :
  - Affichage clair de l'objectif calorique et des macros.
  - **Graphique de répartition des macros** : barres proportionnelles animées (protéines, lipides, glucides) avec grammes et pourcentage des calories, en CSS pur.
  - **IMC** calculé depuis la taille et le poids, avec sa catégorie, présenté comme un simple indicateur de référence (il ne tient pas compte de la masse musculaire).
  - **PDC** (notion musculation « poids du corps + X ») affiché juste à côté de l'IMC, en pastille jaune, avec une micro-explication : écart entre le poids en kg et la taille en cm moins 100 (ex. 1m80 et 88 kg → **PDC+8**, 80 kg → **PDC**, 75 kg → **PDC−5**).
  - Explications simples et pédagogiques sous chaque valeur.
  - **Affichage deux colonnes sur grand écran** (à partir de 900 px) : objectif calorique, BMR/TDEE et IMC·PDC à gauche, répartition des macros à droite, boutons d'action pleine largeur en dessous ; une seule colonne sur mobile et tablette.
  - Adaptation dynamique du texte selon l'objectif sélectionné.
  - **Bouton « Copier mon bilan »** : copie un résumé texte propre dans le presse-papiers (partage natif sur mobile quand il est disponible), avec retour visuel « Copié ! ».
- **Profil local** (onglet Profil, tout est optionnel et modifiable/effaçable) :
  - L'utilisateur peut renseigner son **prénom / nom public** (champ vide au départ, jamais pré-rempli), une **photo de profil**, et ses mensurations/objectifs (sexe, âge, taille, poids, activité, objectif).
  - La photo est **recadrée en carré, redimensionnée (256 px maximum) et compressée en JPEG dans le navigateur** avant d'être gardée dans `localStorage` (clé `nutricore:profile:v1`), pour ne pas saturer le quota ; si le stockage refuse malgré tout, un message clair invite à choisir une image plus petite. Bouton pour retirer la photo ; sans photo, l'avatar affiche les initiales du nom saisi.
  - Les infos renseignées **pré-remplissent le formulaire de bilan au moment de le démarrer**, uniquement pour les champs remplis.
  - Le Profil conserve le résumé du dernier bilan, le nombre de bilans, l'export CSV et l'effacement des données ; cet effacement supprime aussi le profil local (prénom, photo et infos), ce qui est précisé dans la confirmation.
  - **Paramètres de confort visuel** (section Paramètres dans le Profil, clé `nutricore:settings:v1`, sans toucher au profil ni aux bilans) : thème sombre adouci / sombre contrasté / clair, couleur d'accent (jaune, orange, vert, bleu, rose, ou palette libre via sélecteur de couleur natif ; la couleur choisie colore la grande bande de fond derrière la carte, intensité ajustée par thème, et la variante texte/boutons est automatiquement éclaircie ou assombrie pour garder un contraste d'au moins 4,5:1), logo affiché dans l'application (éclair, monogramme NC ou haltère), langue français/anglais (l'anglais couvre l'interface principale ; les fiches Conseils et les descriptions des boutiques restent en français), taille du texte normale/grande, animations activées/réduites, et réinitialisation. Application immédiate, persistance locale. La liaison Apple Santé n'est pas disponible dans la version web, et l'espace amis/partage de données demanderait des comptes et un serveur : mention honnête dans les Paramètres, aucune simulation.
  - **Confidentialité** : profil, photo, bilans et suivi restent dans le navigateur de l'appareil (`localStorage`). Aucun compte, aucun envoi de données, rien ne quitte l'appareil.
- **Sauvegarde locale** :
  - Les réponses et le bilan sont enregistrés dans le navigateur (`localStorage`), sans aucun envoi de données.
  - Au retour sur la page, le formulaire est pré-rempli et un bouton « Revoir mon dernier bilan » permet de réafficher le résultat.
  - Un bouton « Effacer mes données sauvegardées » supprime ces données de l'appareil.
- **Suivi historique** (bouton « Mon suivi », depuis l'accueil et le dashboard) :
  - Chaque bilan généré est ajouté à un historique local (`localStorage`, clé `nutricore:history:v1`, 200 bilans maximum) avec date, réponses et résultats complets. L'ancien bilan unique (`nutricore:lastResult:v1`) est migré automatiquement dans l'historique, et les doublons exacts régénérés à quelques secondes d'intervalle sont ignorés.
  - **Tableau récapitulatif** du plus récent au plus ancien : date, poids, objectif, calories cibles, macros (P / L / G, pourcentages en infobulle), IMC et PDC (recalculé à la volée depuis la taille et le poids stockés, donc affiché aussi pour les anciens bilans). Défilement horizontal propre sur mobile.
  - **Avis global automatique** en tête du suivi et sous chaque bilan : évolution du poids, cohérence de l'objectif avec l'IMC, rappel protéines. Ton neutre et encourageant, avec mention explicite que ce n'est pas un avis médical.
  - **Graphique d'évolution du poids** en SVG dès 2 bilans, avec résumé textuel accessible.
  - **Gestion** : suppression d'un bilan (avec confirmation), effacement complet du suivi, **export CSV** téléchargeable (séparateur point-virgule, compatible Excel français), avec une colonne `pdc`.
- **Application installable (PWA)** : voir la section dédiée ci-dessous.
- **Interface & UI/UX** :
  - Design inspiré du style *Fitness Park*, en version adoucie (anthracite `#1a1c1e`, jaune signature `#F5C518`, texte blanc cassé), police système de l'appareil pour un rendu familier type application native, et carte centrée verticalement à l'écran quand elle y tient.
  - Animations de transition fluides (*slide*) de droite à gauche entre les étapes.
  - **100 % Responsive** (parfaitement optimisé pour smartphones, tablettes et ordinateurs).
  - **Accessible** : navigation au clavier, focus visible, cartes d'options en vrais boutons, respect de `prefers-reduced-motion`.

---

## 📱 Application mobile (PWA) — gratuite, sans App Store

NutriCore est une **PWA** (*Progressive Web App*) : le site hébergé gratuitement sur GitHub Pages peut s'installer sur l'écran d'accueil du téléphone et s'utiliser comme une vraie application, **sans payer de compte développeur Apple ou Google** et sans passer par les stores.

- **Sur iPhone / iPad (Safari)** : ouvrir le site, toucher **Partager**, puis **« Sur l'écran d'accueil »**. NutriCore apparaît avec son icône éclair jaune et s'ouvre en plein écran, sans barre d'adresse.
- **Sur Android (Chrome)** : un bouton **« Installer l'application »** apparaît sur la page d'accueil quand le navigateur le propose ; sinon, menu **⋮** → **« Installer l'application »** ou **« Ajouter à l'écran d'accueil »**.
- **Hors ligne** : un service worker met l'application en cache (page, styles, script, icônes). Après une première visite en ligne, le bilan, le suivi et l'export fonctionnent sans connexion. Les données restent dans le navigateur de l'appareil, comme avant.
- **Mises à jour** : automatiques et renforcées. Vérification à l'ouverture, au retour au premier plan et toutes les 30 minutes, script du service worker et page toujours récupérés hors cache HTTP, rechargement unique quand la nouvelle version prend le contrôle (différé pendant le formulaire). La version en cours est affichée dans Profil > Paramètres, avec un bouton « Vérifier les mises à jour » pour forcer un contrôle immédiat.
- **Limites** : pas de présence sur l'App Store ni Google Play (donc pas de découverte via les stores), pas de notifications push sur iOS sans passer par les stores, et sur iPhone l'installation se fait manuellement via le menu Partager (Apple ne propose pas de bouton d'installation automatique). Si l'utilisateur efface les données du navigateur, le suivi local est perdu, comme pour le site classique.

Un petit encadré discret sur la page d'accueil explique l'installation selon l'appareil ; il peut être refermé définitivement (choix mémorisé sur l'appareil) et disparaît une fois l'application installée.

---

## 🛠️ Technologies Utilisées

- **HTML5** : Structure de l'application et accessibilité.
- **CSS3** : Flexbox, CSS Grid, variables CSS (`:root`), animations de transition et design sombre (*Dark Theme*).
- **JavaScript (ES6+)** : Gestion des étapes du formulaire, validation des données, algorithmes de calcul nutritionnel et manipulation dynamique du DOM.

---

## 🚀 Déploiement Rapide sur GitHub Pages

Puisque ce projet fonctionne entièrement côté client (*Frontend Client-Side*), il ne nécessite aucun serveur Node.js distant pour être exécuté.

1. Crée un nouveau dépôt public sur votre compte [GitHub](https://github.com/).
2. Déposez tous les fichiers du projet (`index.html`, `style.css`, `app.js`, `manifest.webmanifest`, `service-worker.js` et les icônes PNG) à la racine du dépôt.
3. Allez dans **Settings** > **Pages**.
4. Sous **Build and deployment**, sélectionnez la branche `main` (ou `master`) et cliquez sur **Save**.
5. Votre site sera disponible en quelques secondes à l'adresse :
   `https://<votre-pseudo>.github.io/<nom-du-depot>/`

---

## 📊 Formules de Calcul Utilisées

1. **Métabolisme de Base (BMR - Mifflin-St Jeor)** :
   - Hommes = (10 × poids) + (6,25 × taille) − (5 × âge) + 5
   - Femmes = (10 × poids) + (6,25 × taille) − (5 × âge) − 161

2. **Dépense Totale (TDEE)** :
   TDEE = BMR × Facteur d'activité (1,2 à 1,725)

3. **Objectif calorique** : TDEE ajusté selon l'objectif (−800, −500, +0, +300 ou +600 kcal), avec un plancher de sécurité à 1 200 kcal.

4. **IMC** : poids (kg) ÷ taille (m)². Catégories : moins de 18,5 insuffisance pondérale, 18,5 à 25 corpulence normale, 25 à 30 surpoids, 30 et plus obésité.

5. **PDC** : poids (kg) − (taille (cm) − 100). Affiché « PDC+X » au-dessus, « PDC−X » en dessous, « PDC » à égalité, avec une décimale seulement si le poids en comporte une (ex. PDC+7,5).

6. **Pourcentages des macros** : part de chaque nutriment dans les calories des macros affichées (protéines et glucides 4 kcal/g, lipides 9 kcal/g), pour un total de 100 %.

---

## 📄 Licence

Ce projet est distribué sous la licence **MIT**. Libre à vous de l'utiliser et de le modifier !
