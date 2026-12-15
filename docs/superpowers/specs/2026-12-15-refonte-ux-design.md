# Refonte de l'expérience de jeu du blind test

Date : 2026-12-15

## Intention

Le blind test fonctionne, mais il a l'allure d'un formulaire : un accueil en deux cartes
numérotées, des réponses en liste grise, aucune réaction quand on répond, un clic obligatoire
entre chaque manche, un écran de résultat réduit à un chiffre.

Le but est de lui donner le rythme et le retour sensoriel des meilleurs jeux du genre
(SongPop, Kahoot, Heardle, Wordle), sans changer les règles.

Situation de jeu : **une seule personne tient le clavier ou le téléphone et il y a un seul
score, mais plusieurs personnes regardent le même écran et jouent ensemble.** L'écran doit
donc se lire à deux ou trois mètres, et le moment de la révélation doit laisser au groupe le
temps de réagir.

## Objectifs

- Lancer une partie en un geste quand on revient sur la page.
- Rendre la vitesse visible : on voit les points fondre pendant l'écoute.
- Donner un retour immédiat à chaque réponse : animation, son, série en cours.
- Enchaîner les manches sans clic obligatoire.
- Faire de la révélation un temps fort : pochette en grand, ambiance aux couleurs du titre.
- Donner une raison de rejouer : record, statistiques, résultat à partager.
- Rester lisible de loin sur un écran d'ordinateur ou une télévision, et confortable sur
  téléphone.

## Hors périmètre

- Plusieurs joueurs, équipes, classement, téléphones utilisés comme manettes.
- Changement du calcul des points (50 points pour la bonne réponse, jusqu'à 50 pour la
  vitesse). La série de bonnes réponses s'affiche mais ne rapporte rien.
- Nouvelles sources de musique, réponse en saisie libre.
- Compte utilisateur, serveur, stockage ailleurs que dans le navigateur.
- Nouvelle dépendance d'exécution : tout se fait en CSS, en React et avec l'API Web Audio.
- Décompte « 3, 2, 1 » avant la première manche : la lecture doit démarrer dans le geste de
  l'utilisateur, sinon certains navigateurs la bloquent.

## Ce qui ferait échouer la refonte même si elle marche

- Des animations qui ralentissent le jeu : aucune ne doit retarder le moment où l'on peut
  répondre ou passer à la suite.
- Un retour qui ne passe que par la couleur : chaque état se lit aussi par une forme, une
  icône ou un texte.
- Un écran illisible de loin, ou des réponses trop petites pour le pouce.
- Un extrait qui ne démarre plus sur un navigateur où il démarrait avant.
- Des mouvements imposés à qui a demandé à les réduire (`prefers-reduced-motion`).

## Contraintes

- Projet Vite, React 19, TypeScript, tests Vitest. La logique pure vit dans `src/lib` et elle
  est testée ; on garde ce découpage.
- La page est servie en statique sous `/blindtest/`. Le résultat du build est versionné dans
  le dépôt `perso_site` par `tools/build_blindtest.py`. Aucun déploiement sans demande
  explicite.
- Les liens d'extraits Deezer expirent après 15 minutes. Le renouvellement existant
  (`freshUrl` dans `Game.tsx`) reste en place.
- Les serveurs Deezer des extraits (`cdnt-preview.dzcdn.net`) et des pochettes
  (`cdn-images.dzcdn.net`) répondent avec `Access-Control-Allow-Origin: *` (vérifié le
  2026-12-15). L'analyse du son en direct est donc possible.
- Raccourcis existants conservés : touches 1 à 4 pour répondre.

## Approches envisagées

**A. Retouche.** On garde les écrans actuels et on ajoute des animations et des sons. Peu
coûteux, mais l'accueil reste un formulaire et le clic entre les manches demeure : le
reproche de départ tient toujours.

**B. Refonte des trois écrans, mêmes règles.** Accueil, jeu et résultat sont redessinés ; la
logique de partie et les sources ne bougent pas. C'est l'approche retenue : elle traite tout
ce qui a été jugé « basique » sans toucher à ce qui marche.

**C. Mode soirée.** Équipes, classement entre les manches, téléphones comme manettes. Écarté :
il faudrait un serveur, et une seule personne répond pour le groupe.

L'utilisateur a validé l'approche B telle que décrite ci-dessous, après avoir précisé la
situation de jeu.

## Le design

### Accueil

- En tête, un grand bouton **Jouer** accompagné d'un résumé des réglages qu'il va utiliser,
  par exemple « Top du moment · 10 manches · 20 s ». À la première visite, ce sont les
  réglages par défaut ; ensuite, ceux de la dernière partie lancée, gardés dans le
  navigateur.
- Sous ce bouton, les cinq sources (Top du moment, Genres, Thème, Mes titres, Liste spéciale)
  sont de grandes tuiles illustrées au lieu d'onglets texte. Choisir une tuile ouvre dessous
  le même contenu qu'aujourd'hui : pastilles de genres, recherche de playlists, sélecteur de
  titres.
- Le nombre de manches et le temps d'écoute sont repliés dans une ligne « Réglages » qui
  rappelle les valeurs en cours.
- Les messages d'erreur et le message « il manque une source » restent.
- **Un seul bouton Jouer, un seul état.** Le bouton lance toujours ce qui est sélectionné
  dessous, et son résumé suit la sélection en direct. Il est inactif tant que la tuile
  ouverte est incomplète (Genres sans genre choisi, Thème sans playlist, Mes titres avec
  moins de quatre titres).
- À l'ouverture de la page, la sélection reprend la dernière partie lancée. Pour une
  playlist, la tuile Thème montre cette playlist comme choix en cours, sans relancer la
  recherche qui y avait mené.

### Démarrage de la lecture

- **Jouer** lance la partie et le premier extrait sans écran intermédiaire. Le clic sert à
  débloquer le son dans le navigateur ; l'extrait part dès que la liste est chargée.
- Si le navigateur refuse quand même ce démarrage, l'écran de jeu affiche le bouton
  « Démarrer » actuel : un geste de plus, mais l'extrait part toujours.
- Même règle pour « Rejouer » et pour l'enchaînement automatique : si la manche suivante ne
  peut pas démarrer seule, le bouton « Manche suivante » attend un appui.

### Écran de jeu

```
▰▰▰▱▱▱▱▱▱▱  3/10      série 2      240 pts   [menu]

            ╭──────────╮
            │  vinyle  │  anneau = temps restant
            │   +87    │  points à gagner maintenant
            ╰──────────╯
           ▁▃▅▇▅▃▁ onde du son

 ┌ 1 ───────────┐ ┌ 2 ───────────┐
 │ Titre        │ │ Titre        │
 │ Artiste      │ │ Artiste      │
 └──────────────┘ └──────────────┘
 ┌ 3 ───────────┐ ┌ 4 ───────────┐
 │ Titre        │ │ Titre        │
 │ Artiste      │ │ Artiste      │
 └──────────────┘ └──────────────┘
```

- L'écran de jeu occupe toute la fenêtre ; la limite de largeur actuelle de 860 px saute
  pour cet écran. Le titre « Blind Test » et le crédit Deezer s'effacent pendant la partie
  (le crédit reste sur l'accueil et le résultat).
- **Barre de progression** : un segment par manche, qui prend l'état de la manche une fois
  jouée (bonne réponse, mauvaise réponse, pas de réponse). Au-delà de 20 manches, une barre
  continue remplace les segments.
- **Score** et **série** en haut. La série apparaît à partir de deux bonnes réponses de
  suite.
- **Volume** et **Quitter** passent dans un menu discret, avec un réglage pour couper les
  effets sonores.
- **Vinyle** : grand, au centre. L'anneau montre le temps restant et change d'aspect dans le
  dernier quart. Au centre du vinyle, les points que rapporterait une bonne réponse à cet
  instant, qui descendent de 100 à 50.
- **Onde** : des barres qui suivent le son réel de l'extrait.
- **Réponses** : quatre grandes tuiles, deux par deux sur grand écran, empilées sur
  téléphone, placées en bas. Chaque tuile a sa couleur, son chiffre de raccourci, le titre
  en gros et l'artiste dessous.

### Révélation

- Bonne réponse : la tuile choisie passe à l'état « juste » avec une icône, un son court
  retentit, les points gagnés rejoignent le score, qui défile jusqu'à sa nouvelle valeur. La
  série augmente.
- Mauvaise réponse : la tuile choisie tremble et passe à l'état « faux » avec une icône, la
  bonne tuile est mise en avant, un son différent retentit. La série retombe à zéro.
- Temps écoulé : mention « Temps écoulé », la bonne tuile est mise en avant, son
  spécifique. La série retombe à zéro.
- Dans tous les cas, le vinyle se retourne pour montrer la pochette en grand, le titre et
  l'artiste s'affichent en très gros, et le fond de l'écran prend l'ambiance de la pochette
  (la pochette elle-même, très floutée et assombrie). L'extrait continue de jouer.
- **Enchaînement automatique** : la manche suivante démarre seule après 5 secondes. Le
  bouton « Manche suivante » porte une jauge qui montre ce délai. Entrée, ou un appui sur le
  bouton, passe tout de suite. Espace, ou un appui sur « Pause », suspend le délai pour
  laisser le groupe discuter ; un second appui le reprend. Après la dernière manche, le
  même délai mène à l'écran de résultat.

### Écran de résultat

- Le score défile jusqu'à sa valeur, suivi du verdict actuel.
- Quatre statistiques : bonnes réponses, temps de réponse moyen, meilleure série, réponse la
  plus rapide (avec son titre).
- **Record** : le meilleur score est gardé dans le navigateur pour la même source, le même
  nombre de manches réellement jouées et le même temps d'écoute. L'écran indique « Nouveau
  record » ou rappelle le record à battre. « La même source » veut dire : le Top, le même
  genre, la même playlist, la Liste spéciale, ou pour Mes titres exactement la même liste
  de titres (modifier la liste ouvre un nouveau record).
- **Partager** : copie un texte dans le presse-papiers, sans adresse puisque la page est
  cachée. Exemple :

  ```
  Blind Test · Top du moment
  🟩🟩🟥🟩⬛🟩🟩🟩🟥🟩  640/1000
  Série max 3 · 4,2 s en moyenne
  ```

  🟩 bonne réponse, 🟥 mauvaise, ⬛ pas de réponse.
- La liste des titres de la partie reste, avec le temps de réponse à côté des points.
- « Rejouer » et « Changer les réglages » restent.

### Sons

Quatre effets courts, fabriqués avec l'API Web Audio (pas de fichiers) : bonne réponse,
mauvaise réponse, temps écoulé, fin de partie. Ils suivent le réglage de volume, restent en
dessous de la musique et peuvent être coupés. Ce choix est gardé dans le navigateur.

### Lisibilité et accessibilité

- Sur grand écran, les titres des réponses, le score et le titre révélé sont dimensionnés
  pour se lire à deux ou trois mètres ; les tailles suivent la largeur de la fenêtre.
- Chaque état (juste, faux, sans réponse) se distingue par une icône ou un texte, pas
  seulement par la couleur.
- Avec `prefers-reduced-motion`, le vinyle ne tourne pas, les retournements et tremblements
  deviennent de simples fondus, l'onde est figée.
- Tout reste utilisable au clavier : 1 à 4 pour répondre, Entrée pour passer, Espace pour
  suspendre.

## Choix techniques arrêtés

Ces choix sont les miens (Claude), pas des décisions de l'utilisateur ; ils découlent du
design validé.

- **Données d'une manche** : `RoundResult` gagne le temps de réponse en millisecondes (absent
  si aucune réponse) et l'identifiant de la réponse choisie. La série, la moyenne, la
  réponse la plus rapide et le texte de partage s'en déduisent par des fonctions pures dans
  `src/lib`, testées.
- **Stockage** : `src/lib/storage.ts` garde en plus les derniers réglages, les records et le
  choix « effets sonores coupés », avec la même tolérance qu'aujourd'hui (stockage plein ou
  bloqué : le jeu marche quand même, sans mémoire).
- **Appareils visés** : Chrome, Edge et Firefox sur ordinateur (y compris un ordinateur
  branché sur une télévision), Chrome et Safari sur téléphone. Le navigateur intégré d'une
  télévision et la navigation à la télécommande ne sont pas visés. Safari sur iPhone ne
  peut pas être testé depuis le poste de développement : les replis décrits dans
  « Démarrage de la lecture » le couvrent, et un essai sur un vrai iPhone reste à faire à
  la main si cet appareil sert à jouer.
- **Lecteur** : un seul élément audio pour toute la visite, créé dans `App` et débloqué au
  premier clic sur Jouer, pour que les lectures suivantes puissent partir sans geste.
- **Clé d'un record** : type de source et son identifiant (pour Mes titres, une empreinte
  des identifiants de titres triés), nombre de manches réellement jouées, temps d'écoute.
- **Onde** : un `AnalyserNode` branché sur l'élément audio de `usePlayer`, ce qui demande
  `crossOrigin = 'anonymous'` sur cet élément. Si la lecture échoue dans ce mode, on
  réessaie sans, et l'onde devient une animation simulée : l'extrait passe avant l'onde.
  Les barres sont mises à jour hors du rendu React.
- **Ambiance de la pochette** : la pochette en fond, floutée et assombrie en CSS. Pas
  d'extraction de couleur.
- **Animations** : CSS uniquement.

## Laissé au constructeur

- Palette exacte des quatre tuiles, pictogrammes et illustrations des tuiles de source.
- Forme précise de l'onde et nombre de barres.
- Timbre des quatre effets sonores.
- Durées et courbes des animations, dans la limite « ne jamais retarder le jeu ».
- Découpage en composants et en fichiers CSS.
- Aspect du menu Volume / Quitter.
