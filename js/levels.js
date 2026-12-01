// Les niveaux. Coordonnées dans un écran de 540 x 960.
// walls : segments épais [x1, y1, x2, y2] · pins : goupilles (a = poignée, on tire de b vers a)
// fills : zones remplies de billes · hero / cats : position des pieds
// guards : goupilles qui retiennent un chat ; si toutes sont retirées et qu'il est encore là, il attaque
// need : part des croquettes que Brutus doit manger · solution : un ordre qui marche (pour l'indice)
window.TG = window.TG || {};
(function (TG) {
  'use strict';

  const L = [40, 140, 40, 900], R = [500, 140, 500, 900], F = [40, 900, 500, 900];

  // Le godet : l'eau arrive par un toboggan à gauche, la lave et les croquettes tombent du haut,
  // et la goupille du fond (C) vide le tout sur la pente qui descend vers Brutus.
  const cup = () => ({
    walls: [L, R, [40, 840, 500, 900], [150, 140, 150, 425], [40, 440, 152, 512], [150, 522, 150, 610], [390, 140, 390, 610]],
    pins: [
      { id: 'E', a: [520, 275], b: [150, 275] },
      { id: 'B', a: [520, 415], b: [150, 415] },
      { id: 'A', a: [20, 425], b: [150, 425] },
      { id: 'C', a: [520, 610], b: [150, 610] },
    ],
    fills: [{ type: 'gold', rect: [164, 160, 376, 262] }, { type: 'lava', rect: [164, 300, 376, 402] }, { type: 'water', rect: [56, 200, 136, 412] }],
    hero: [440, 892],
  });

  TG.LEVELS = [
    {
      name: 'Pluie de croquettes',
      tip: 'Touche la goupille pour la retirer !',
      walls: [L, R, F],
      pins: [{ id: 'A', a: [520, 420], b: [40, 420] }],
      fills: [{ type: 'gold', rect: [56, 260, 484, 404] }],
      hero: [270, 900], cats: [], need: 0.35, solution: ['A'],
    },
    {
      name: 'Chat mouillé',
      tip: 'Les chats détestent l\'eau…',
      walls: [L, R, F, [270, 140, 270, 590]],
      pins: [
        { id: 'A', a: [20, 420], b: [270, 420] },
        { id: 'B', a: [520, 420], b: [270, 420] },
        { id: 'C', a: [270, 560], b: [270, 906] },
      ],
      fills: [{ type: 'water', rect: [56, 250, 256, 404] }, { type: 'gold', rect: [284, 250, 484, 404] }],
      hero: [390, 900], cats: [{ x: 150, y: 900, img: 'cat-bow', guards: ['C'] }], need: 0.35, solution: ['A', 'B'],
    },
    Object.assign(cup(), {
      name: 'Surtout pas la lave d\'abord',
      tip: 'Eau + lave = pierre. Vide le godet quand il n\'y a plus de danger',
      cats: [], need: 0.2, solution: ['A', 'B', 'E', 'C'],
    }),
    {
      name: 'Le chat grillé',
      tip: 'Une goupille de trop, et la lave coule…',
      walls: [L, R, F, [270, 140, 270, 590]],
      pins: [
        { id: 'A', a: [20, 420], b: [270, 420] },
        { id: 'B', a: [520, 420], b: [270, 420] },
        { id: 'C', a: [270, 560], b: [270, 906] },
      ],
      fills: [{ type: 'lava', rect: [56, 300, 256, 404] }, { type: 'gold', rect: [284, 250, 484, 404] }],
      hero: [390, 900], cats: [{ x: 150, y: 900, img: 'cat-scar', guards: ['C'] }], need: 0.35, solution: ['A', 'B'],
    },
    Object.assign(cup(), {
      name: 'Le chat dans le godet',
      tip: 'Un chat vivant mange les croquettes qui le touchent',
      // ici la lave est en haut et les croquettes juste au-dessus du chat
      fills: [{ type: 'lava', rect: [164, 160, 376, 262] }, { type: 'gold', rect: [164, 300, 376, 402] }, { type: 'water', rect: [56, 200, 136, 412] }],
      cats: [{ x: 270, y: 602, img: 'cat-monocle', guards: [] }], need: 0.12, solution: ['A', 'E', 'B', 'C'],
    }),
    {
      name: 'Les deux matous',
      tip: 'Chaque chat a sa faiblesse',
      walls: [L, R, F, [190, 140, 190, 600], [350, 140, 350, 600]],
      pins: [
        { id: 'A', a: [20, 430], b: [190, 430] },
        { id: 'B', a: [204, 430], b: [350, 430] },
        { id: 'C', a: [520, 430], b: [350, 430] },
        { id: 'D', a: [190, 570], b: [190, 906] },
        { id: 'E', a: [350, 570], b: [350, 906] },
      ],
      fills: [{ type: 'water', rect: [56, 270, 176, 414] }, { type: 'gold', rect: [206, 250, 334, 414] }, { type: 'lava', rect: [364, 310, 484, 414] }],
      hero: [270, 900],
      cats: [{ x: 110, y: 900, img: 'cat-crown', guards: ['D'] }, { x: 430, y: 900, img: 'cat-moustache', guards: ['E'] }],
      need: 0.35, solution: ['A', 'C', 'B'],
    },
  ];
})(window.TG);
