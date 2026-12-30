# Design de Minecraft-Stats

Les règles visuelles du site. Les valeurs vivent dans le code, ce document dit comment s'en servir :

- `frontend/app/index.css` : couleurs, arrondis, ombre, polices ;
- `frontend/app/core/lib/theme-colors.ts` : les mêmes couleurs pour les canvas (graphes) et les couleurs des marques tierces ;
- `frontend/app/ui/components/` : boutons, cartes, champs, menus, badges.

Si une valeur change dans le code, mettre à jour les tableaux ci-dessous.

## Direction

Un outil de stats précis, sombre et chaleureux : fond presque noir, un seul orange vif, formes très arrondies, gros chiffres.

- **Les données d'abord.** Un graphe reste une courbe précise et lisible. On habille l'interface, jamais les données.
- **Une seule couleur de marque.** L'orange désigne l'action principale, l'élément actif et la donnée principale. S'il est partout, il ne désigne plus rien.
- **Sa propre identité, pas celle de Minecraft.** Pas de pixels, de blocs ni de textures dans l'interface. La police Minecraft sert uniquement à afficher ce qui vient du jeu (MOTD, liste des joueurs). Là, on suit le jeu au pixel près : dimensions de `ui/motd/layout.ts`, largeurs de `ui/motd/glyphTable.ts`, et un message de version trop long dépasse à gauche du MOTD, comme dans la liste des serveurs.
- **Épuré.** Pas de dégradé décoratif, pas de texte en capitales espacées, pas d'emoji.

## Logo et mascotte

### Le logo

Un « m » dont la deuxième bosse est plus haute que la première, comme une courbe en hausse, et un point pour le direct. Composant `Logo`, qui suit les couleurs du thème.

- Toujours dans son carré orange arrondi, avec le « m » presque noir. Ne pas le tourner, l'étirer ni changer ses couleurs.
- `frontend/public/logo.svg` est le fichier de référence, à utiliser hors du site. Les images de `frontend/public/` (`logo.webp`, `icon-*.png`, `favicon.ico`, `apple-touch-icon.png`, `opengraph.webp`) et de `.github/assets/` reprennent le même dessin : les refaire si le logo change.
- L'icône d'onglet est notre logo sur toutes les pages, y compris celles des serveurs : le nom du serveur est déjà dans le titre de l'onglet.
- Elle reste en PNG (`icon-192.png`), à une adresse qui ne change pas : Google n'accepte ni le WebP ni le SVG.

### Taupi, la mascotte

Un bout de courbe avec deux yeux, qui sort de la ligne comme une petite taupe sort de terre. Composant `Taupi`.

**Le nom ne change pas : c'est « Taupi », dans toutes les langues.**

- C'est un prénom. Une majuscule, jamais d'article, jamais traduit ni écrit dans un autre alphabet : « Taupi est inquiet ». En français, on en parle au masculin.
- Ne pas l'appeler « le Pic », son ancien nom : « Le Pic est inquiet » se lisait comme une information sur la courbe.
- Le mot « pic » est réservé aux données (« Pic habituel », « pics d'affluence »).
- Le même nom sert dans le code : `Taupi`, `HeroTaupi`, `TaupiStatus`, classes `taupi-*`, textes `serverDetail.taupi`.

Ses règles :

- Sur la page d'un serveur, sa hauteur suit les joueurs actuels par rapport au maximum de la période, et son humeur vient des données (`getServerMood`), de la plus rare à la plus courante : endormi (hors ligne), nouveau (moins d'une semaine), record (24 h), surpris (afflux en une heure), somnolent (peu de monde), content, inquiet ou tranquille (évolution sur 30 jours).
- Ailleurs : `searching` (aucun résultat), `lost` (page introuvable), `alert` (notifications actives ; il dort quand elles sont coupées), `duel` (page Comparer : vide, puis pendant une comparaison, posé sur le trait de l'en-tête ; l'orange et le bleu sont les couleurs des deux premières courbes), `first` (premier d'un classement), `breathless` (trop de requêtes, `RateLimitNotice` : essoufflé, avec des traits de vitesse derrière lui ; le Taupi de la page se cache pendant ce temps).
- Une nouvelle humeur se dessine avec la courbe, les yeux et des éléments de graphe. Pas de bouche.
- Il illustre, il n'informe pas : le chiffre est toujours écrit à côté. Sur la page d'un serveur, une bulle (`TaupiStatus`) s'ouvre au survol ou au toucher : l'humeur en titre, sa raison en une ligne, rien d'autre.
- Une seule fois par écran, jamais sur les cartes de la liste.
- Son pied reste posé sur sa ligne : il s'étire, se tasse ou se penche, il ne décolle jamais. Dans le hero, son pied est au milieu de la ligne et tous ses mouvements partent de là : au bord, un trait de fond apparaîtrait ; plus bas, il dépasserait.
- Dans le hero (`HeroLine`, `HeroTaupi`), il jaillit de la ligne orange du bas, sous le nombre total de joueurs, puis ouvre les yeux. Il ne passe jamais devant ni derrière le texte. C'est la seule place où sa hauteur est fixe, où il a un reflet et une lueur, où il se penche nettement vers la souris et rebondit quand on clique. Sur mobile, il reste plus étroit que l'écran pour que la ligne se voie des deux côtés.

## Couleurs

Toujours passer par les classes de thème (`bg-card`, `text-muted-foreground`…), jamais par un code couleur dans un composant.

| Rôle | Variable | Clair | Sombre |
| --- | --- | --- | --- |
| Fond de page | `--background` | `#f6f6f8` | `#141416` |
| Texte | `--foreground` | `#141416` | `#f6f3ee` |
| Carte, menu, bulle | `--card`, `--popover` | `#ffffff` | `#1e1e21` |
| Surface discrète, survol | `--muted`, `--secondary`, `--accent` | `#ededf0` | `#2a2a2e` |
| Texte secondaire | `--muted-foreground` | `#5c5c66` | `#aeaaa3` |
| Bordure | `--border` | `#e2e2e7` | `#323237` |
| Bordure de champ | `--input` | `#d6d6dd` | `#3a3a40` |
| Orange, aplat | `--primary` | `#f55a12` | `#ff7a3d` |
| Orange, texte | `--primary-text` | `#bf3f08` | `#ff7a3d` |
| Focus | `--ring` | `#bf3f08` | `#ff7a3d` |
| Succès, aplat | `--success` | `#12a366` | `#6fdc9b` |
| Succès, texte | `--success-text` | `#047857` | `#6fdc9b` |
| Attention | `--warning` | `#955800` | `#fbbf24` |
| Information | `--info` | `#2563eb` | `#6ea8ff` |
| Erreur, baisse | `--destructive` | `#be123c` | `#ff9b8f` |

### L'orange a deux tons

En thème clair, l'orange vif n'est pas assez contrasté pour du texte sur fond blanc (3,3:1). `text-primary` et `text-success` utilisent donc automatiquement un ton plus foncé, alors que `bg-primary` et `bg-success` restent vifs. Il n'y a rien à faire de plus que d'utiliser la bonne classe.

Sur un aplat orange, le texte est presque noir (`text-primary-foreground`), jamais blanc.

### Thème clair

Le thème clair n'est pas une inversion du sombre. Ses gris sont neutres : pas de beige ni de crème. Les cartes blanches se détachent du fond grâce à la bordure et à une ombre douce (`shadow-card`), qui n'existe pas en sombre.

### Marques tierces

Lunar Client et LabyClient gardent leurs propres couleurs (`BRAND_COLORS` dans `theme-colors.ts`), y compris dans leurs blocs d'infos. Même chose pour les icônes des réseaux sociaux et de Java. Ne pas les passer à l'orange.

## Texte

**Plus Jakarta Sans** partout, hébergée sur le site. `font-display` pour les titres et les grands chiffres, `font-sans` pour le reste.

| Usage | Classes |
| --- | --- |
| Titre du hero | `text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight` |
| Titre de page | `text-3xl sm:text-4xl font-extrabold tracking-tight` |
| Titre de section | `text-xl font-bold tracking-tight` |
| Grand chiffre | `font-display text-2xl` ou `text-3xl`, `font-extrabold tabular-nums` |
| Texte courant, boutons | `text-sm` |
| Détail | `text-xs` (13 px) |
| Badge, compteur | `text-2xs` (12 px), le minimum |

- `tabular-nums` sur tout chiffre qui change ou qui s'aligne avec d'autres.
- `font-mono` est réservée aux valeurs techniques brutes : identifiants, version envoyée par un serveur.
- Libellés en minuscules avec une majuscule initiale : « Suivi depuis », pas « SUIVI DEPUIS ».

## Formes

| Élément | Arrondi |
| --- | --- |
| Boutons, onglets, filtres, badges, étiquettes | `rounded-full` |
| Cartes, fenêtres, notifications | `rounded-2xl` (20 px) |
| Champs, menus déroulants, bulles | `rounded-xl` (16 px) |
| Petites images, infobulles | `rounded-lg` (12 px) |

- Carte : `rounded-2xl border bg-card shadow-card`, avec `p-5` en général.
- Les ombres plus fortes sont réservées à ce qui flotte au-dessus de la page.
- Largeurs de page : passer par `PageContainer` (`content` par défaut, `wide` pour l'accueil, `full` pour le détail et la comparaison, `prose` pour les textes légaux).

## Composants

### Boutons et onglets

- Un seul bouton orange plein par zone, pour l'action principale. Les autres sont en `outline`, `secondary` ou `ghost`.
- Un filtre ou un onglet actif est un aplat orange. Dans le menu du haut, la page active est plus discrète : texte très gras, presque noir sur orange pâle en clair, orange sur gris en sombre.
- Dans un menu où les choix se ressemblent, une icône par choix, qui dit ce qu'il fait (le tri des serveurs, par exemple).

### Carte de serveur

- Toute la carte est un vrai lien (`<a>`), pour que le clic molette et le clic droit marchent partout. Pas de navigation en JavaScript.
- Ce qui réagit à la souris (copie de l'IP, bouton « +3 », graphe) passe au-dessus du lien. Le graphe et les drapeaux portent leur propre copie du lien.
- Le nom du serveur est le seul lien vu par le clavier et les lecteurs d'écran.

### Mon espace

- « Mes serveurs » est un tableau de suivi, pas une copie de l'accueil : une ligne par serveur avec sa courbe, ses joueurs, son évolution et son record. Sur mobile, chaque ligne devient une carte. Les filtres et le tri sont ceux de l'accueil (`FilteredServerList`).
- Les actions d'une ligne (alertes, modification) sont toujours visibles, jamais seulement au survol.
- Les alertes sont regroupées par serveur. Une alerte s'écrit comme ce qui la déclenche : « Dépasse 500 joueurs » (`AlertRules`). La liste et le formulaire (`AlertForm`) sont les mêmes que sur la page d'un serveur.

### Catégories et langues

- Catégories : teinte orange légère en clair, simple contour en sombre.
- La liste ne doit jamais agrandir son bloc. Le surplus passe dans un bouton « +3 » qui ouvre une bulle avec la liste complète. Tout est dans `TaxonomyBadges`.
- Un drapeau affiché seul donne le nom de la langue au survol.

### Bloc d'infos d'un serveur

Une seule ligne sur grand écran. Si un champ prend trop de place, on réduit ce qu'il montre et on met le reste dans une bulle.

### Fenêtre, bulle ou infobulle

- **Bulle** (`Popover`) : un complément court, ouvert au clic.
- **Fenêtre** (`Dialog`) : un formulaire ou une confirmation.
- **Infobulle** : une valeur au survol, jamais une information qu'on ne trouve pas ailleurs sur mobile.
- Les notifications ont un fond plein, pour rester lisibles par-dessus la page.

## Graphes

| Série | Variable | Clair | Sombre |
| --- | --- | --- | --- |
| 1, principale | `--chart-1` | `#f55a12` | `#ff7a3d` |
| 2 | `--chart-2` | `#2563eb` | `#5b9dff` |
| 3 | `--chart-3` | `#0f9d6b` | `#2fb574` |
| 4 | `--chart-4` | `#9333ea` | `#b86bf5` |
| 5 | `--chart-5` | `#b7860b` | `#c99a1a` |
| Grille | `--chart-grid` | `#ededf0` | `#2a2a2e` |
| Texte des axes | `--chart-axis-text` | `#5c5c66` | `#aeaaa3` |

- Toujours des courbes pour l'évolution des joueurs. Trait de 2 px (2,5 px sur le mini graphe) et remplissage léger, entre 10 et 15 %.
- Un trou dans les données reste un trou : on ne relie pas les points.
- Au survol, la valeur exacte et sa date, y compris sur le mini graphe des cartes.
- Le repère de survol est une petite capsule de la couleur de la courbe, posée sur un trait fin qui traverse toute la hauteur du graphe (`cursorMarkerPoints` et `cursorMarkerPlugin`). Tous les graphes utilisent le même.
- Sélection d'une période à la souris : la courbe reste nette entre deux repères de survol, le reste du graphe s'efface sous un voile couleur carte. Une pilule en haut donne la durée et les dates. Pas de cadre ni de fond coloré (`useRangeSelectionPlugin`).
- Le record d'un serveur est signalé sur la courbe par un point, une tige et une pilule orange pleine, dès que la période affichée le contient (`useRecordMarkerPlugin`).
- Une période comparée est en bleu (`--info`), à côté de la courbe orange.
- Classements : barre arrondie orange, prolongée par un trait fin (`bg-chart-1/35`) jusqu'au bout de la ligne pour situer la valeur. Le premier a une barre plus épaisse et un chiffre plus grand.
- Heures d'affluence : le pic en orange plein, les autres heures en orange pâle.
- Une hausse ou une baisse se lit par la couleur, l'icône et le signe, jamais par la couleur seule.
- Un canvas ne lit pas les classes Tailwind : utiliser `resolveToken("--chart-1")`.

## Animations

Une animation accompagne une arrivée ou un changement de donnée. Rien ne tourne en continu pour décorer : Taupi cligne des yeux et fait un court geste toutes les quelques secondes, et rien ne se calcule entre deux.

- **Chiffres** (`RollingNumber`) : ils roulent jusqu'à leur valeur à l'arrivée sur l'accueil, puis seulement les chiffres qui changent. La vraie valeur est toujours dans le HTML du serveur.
- **Cartes** (`rise-in`) : elles montent l'une après l'autre. **Courbes** (`curve-draw`) : elles se tracent une fois, de gauche à droite.
- Tout en CSS, sur `transform` et `opacity` autant que possible, pour démarrer avant le JavaScript et rester léger sur téléphone. Le suivi de la souris n'existe que sur ordinateur et s'arrête quand Taupi est immobile.
- Avec `prefers-reduced-motion`, les grands mouvements disparaissent (jaillissement, rebond, gestes, inclinaison, tracé). Restent les chiffres, les yeux et les fondus.

## Accessibilité

- Contraste d'au moins 4,5:1 pour le texte, dans les deux thèmes.
- Viser 44 px pour les zones cliquables principales. Un petit bouton garde une zone de clic plus grande que son dessin.
- Le focus clavier est toujours visible, avec `ring`.
- Un bouton sans texte a un `aria-label`. Une icône décorative a `aria-hidden`.
- Les animations respectent `prefers-reduced-motion` (voir Animations).

## Avant de valider un changement

1. Le regarder en clair et en sombre.
2. Le regarder à 390 px de large, sans défilement horizontal.
3. Essayer avec beaucoup de données (Hypixel : 9 catégories, 17 langues) et avec très peu.
4. Passer les textes par les fichiers de traduction, et prévoir qu'ils soient plus longs dans une autre langue.
