// Each frame specifies the atlas, left/right bounds and the top of the veil.
// Optional lower bounds separate flared hems from neighbouring sleeves.
// Eye coordinates locate the two small glow sprites in the zombie atlas.
export const roster = {
  Baker: {
    normal: ["normal-a", 0, 393, 6],
    zombie: ["zombie-a", 0, 393, 3],
    eyes: [181, 98, 220, 98],
  },
  Elder: {
    normal: ["normal-a", 393, 707, 89],
    zombie: ["zombie-a", 393, 707, 88],
    eyes: [531, 166, 569, 166],
  },
  Grin: {
    normal: ["normal-a", 710, 1043, 0],
    zombie: ["zombie-a", 710, 1043, 0],
    eyes: [867, 87, 906, 87],
  },
  Charmer: {
    normal: ["charmer", 206, 717, 7],
    zombie: ["charmer", 807, 1318, 7],
    eyes: [1035, 103, 1072, 98],
  },
  "Mother Superior": {
    normal: ["normal-a", 1406, 1774, 11],
    zombie: ["zombie-a", 1406, 1774, 11],
    eyes: [1565, 99, 1602, 98],
  },
  Soloist: {
    normal: ["normal-b", 0, 394, 0],
    zombie: ["zombie-b", 0, 379, 0],
    eyes: [184, 64, 225, 64],
  },
  "Before Coffee": {
    normal: ["normal-b", 395, 716, 12],
    zombie: ["zombie-b", 379, 676, 11, 379, 690],
    eyes: [500, 119, 537, 109],
  },
  Librarian: {
    normal: ["normal-b", 717, 1074, 0, 720, 1051],
    zombie: ["zombie-b", 678, 1041, 0, 693, 1021],
    eyes: [826, 105, 865, 105],
  },
  Boxer: {
    normal: ["normal-b", 1074, 1396, 11, 1051, 1396],
    zombie: ["zombie-b", 1041, 1384, 11, 1021, 1384],
    eyes: [1166, 111, 1206, 106],
  },
  Gardener: {
    normal: ["normal-b", 1396, 1774, 9],
    zombie: ["zombie-b", 1384, 1774, 9],
    eyes: [1565, 108, 1607, 101],
  },
};
export const looks = Object.keys(roster);
