# Tire la Goupille ! · Chats contre Chiens

Jeu de logique du genre « pull the pin » : Brutus a faim, il faut retirer les goupilles dans le bon
ordre pour que les croquettes lui tombent dans la gueule, sans qu'il se brûle et sans qu'un chat
lui vole son repas.

Ouvrir `index.html` (aucune installation). `?debug` débloque tous les niveaux, `?level=3` lance un niveau.

## Règles

- Touche une goupille (son anneau doré ou la tige) pour la retirer.
- 💧 L'eau fait fuir les chats. 🔥 La lave brûle les chats… et Brutus.
- 💧 + 🔥 = 🪨 : l'eau change la lave en pierre, et la pierre encore fumante refroidit la lave qui la touche.
- Un chat vivant mange les croquettes qui passent près de lui.
- Si on retire toutes les goupilles qui enferment un chat, il fonce sur Brutus.
- Gagné quand il n'y a plus de chat et que Brutus a mangé assez de croquettes ; 1 à 3 étoiles selon ce qu'il a mangé.
- 💡 montre la prochaine goupille à retirer, ↺ recommence (touches H et R).

## 6 niveaux

1. Pluie de croquettes · 2. Chat mouillé · 3. Surtout pas la lave d'abord · 4. Le chat grillé ·
5. Le chat dans le godet · 6. Les deux matous

## Technique

- `js/sim.js` : simulation sans rendu. Billes résolues par contraintes de position (piles stables),
  grille spatiale pour ne tester que les voisines, murs et goupilles en segments épais, réactions
  (pierre, flair de Brutus, gourmandise des chats), conditions de victoire et de défaite.
- `js/levels.js` : les niveaux, avec pour chacun un ordre de goupilles qui marche (utilisé par l'indice).
- `js/app.js` : rendu Canvas 2D (billes pré-dessinées), sons Web Audio, écrans.

Chaque niveau est vérifié automatiquement : sa solution gagne, et les mauvais ordres perdent pour la
bonne raison (66 parties simulées, chaque cas joué 3 fois car l'écoulement a une part de hasard).

## Crédits

- Personnages : univers « Chats contre Chiens ».
- Police : Luckiest Guy, Astigmatic, licence Apache 2.0 (`fonts/LuckiestGuy-LICENSE.txt`).
