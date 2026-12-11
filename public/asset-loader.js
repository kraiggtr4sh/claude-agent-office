// Pixel Art Sprite Asset Loader & Offscreen Tint Cache
// Assets sourced from pablodelucca/pixel-agents (MIT License)

const ASSET_MANIFEST = {
  // In-lab Steins;Gate Lab Members (512x192 3-direction x 8-frame sheets)
  char_kurisu: './assets/characters/kurisu_sheet.png?v=21',
  char_okabe: './assets/characters/okabe_sheet.png?v=21',
  char_okabe_zero: './assets/characters/okabe_zero_sheet.png?v=21',
  char_daru: './assets/characters/daru_sheet.png?v=21',
  char_mayuri: './assets/characters/mayuri_sheet.png?v=21',
  char_suzuha: './assets/characters/suzuha_sheet.png?v=21',
  char_faris: './assets/characters/faris_sheet.png?v=21',
  char_luka: './assets/characters/luka_sheet.png?v=21',
  // Drunken Goddess Reflux — Femme Soule normal & drunk 512x192 sheets
  char_femme: './assets/characters/femme_sheet.png?v=2',
  char_femme_drunk: './assets/characters/femme_drunk_sheet.png?v=2',
  // Official Steins;Gate / Steins;Gate 0 Visual Novel (huke) cutscene sprites & CGs
  vn_okabe_white: './assets/cutscenes/vn/okabe_vn_white.png?v=1',
  vn_okabe_sg0: './assets/cutscenes/vn/okabe_vn_sg0.png?v=1',
  vn_okabe_kyouma: './assets/cutscenes/vn/okabe_vn_kyouma.png?v=1',
  vn_okabe_reawake: './assets/cutscenes/vn/okabe_vn_reawake.png?v=1',
  vn_kurisu_idle: './assets/cutscenes/vn/kurisu_sg_idle.png?v=1',
  vn_kurisu_talk: './assets/cutscenes/vn/kurisu_sg_talk.png?v=1',
  vn_kurisu_shout: './assets/cutscenes/vn/kurisu_sg_shout.png?v=1',
  vn_kurisu_blush: './assets/cutscenes/vn/kurisu_sg_blush.png?v=1',
  vn_kurisu_smile: './assets/cutscenes/vn/kurisu_sg_smile.png?v=1',
  vn_kurisu_kyouma: './assets/cutscenes/vn/kurisu_vn_kyouma.png?v=1',

  // 6 Animated 128x96 character sheets (3 directions x 8 frames @ 16x32)
  char_0: './assets/characters/char_0.png',
  char_1: './assets/characters/char_1.png',
  char_2: './assets/characters/char_2.png',
  char_3: './assets/characters/char_3.png',
  char_4: './assets/characters/char_4.png',
  char_5: './assets/characters/char_5.png',

  // Animated office pets (96x96)
  pet_cat: './assets/pets/gitcat/pet.png',
  pet_claudio: './assets/pets/claudio/pet.png',

  // Desks, tables & seating
  desk_front: './assets/furniture/DESK/DESK_FRONT.png',
  small_table: './assets/furniture/SMALL_TABLE/SMALL_TABLE_FRONT.png',
  coffee_table: './assets/furniture/COFFEE_TABLE/COFFEE_TABLE.png',
  chair_back: './assets/furniture/CUSHIONED_CHAIR/CUSHIONED_CHAIR_BACK.png',
  chair_front: './assets/furniture/CUSHIONED_CHAIR/CUSHIONED_CHAIR_FRONT.png',
  wood_chair_back: './assets/furniture/WOODEN_CHAIR/WOODEN_CHAIR_BACK.png',
  sofa_front: './assets/furniture/SOFA/SOFA_FRONT.png',
  bench_cushioned: './assets/furniture/CUSHIONED_BENCH/CUSHIONED_BENCH.png',
  bench_wood: './assets/furniture/WOODEN_BENCH/WOODEN_BENCH.png',

  // Electronics & desk props
  pc_off: './assets/furniture/PC/PC_FRONT_OFF.png',
  pc_on_1: './assets/furniture/PC/PC_FRONT_ON_1.png',
  pc_on_2: './assets/furniture/PC/PC_FRONT_ON_2.png',
  pc_on_3: './assets/furniture/PC/PC_FRONT_ON_3.png',
  pc_back: './assets/furniture/PC/PC_BACK.png',
  pc_side: './assets/furniture/PC/PC_SIDE.png',
  coffee: './assets/furniture/COFFEE/COFFEE.png',
  pot: './assets/furniture/POT/POT.png',
  bin: './assets/furniture/BIN/BIN.png',

  // Shelves, walls & decor
  bookshelf: './assets/furniture/BOOKSHELF/BOOKSHELF.png',
  double_bookshelf: './assets/furniture/DOUBLE_BOOKSHELF/DOUBLE_BOOKSHELF.png',
  whiteboard: './assets/furniture/WHITEBOARD/WHITEBOARD.png',
  painting_large: './assets/furniture/LARGE_PAINTING/LARGE_PAINTING.png',
  painting_small_1: './assets/furniture/SMALL_PAINTING/SMALL_PAINTING.png',
  painting_small_2: './assets/furniture/SMALL_PAINTING_2/SMALL_PAINTING_2.png',
  clock: './assets/furniture/CLOCK/CLOCK.png',
  plant_1: './assets/furniture/PLANT/PLANT.png',
  plant_2: './assets/furniture/PLANT_2/PLANT_2.png',
  plant_large: './assets/furniture/LARGE_PLANT/LARGE_PLANT.png',
  plant_hanging: './assets/furniture/HANGING_PLANT/HANGING_PLANT.png',
  cactus: './assets/furniture/CACTUS/CACTUS.png',

  // Floor tiles (16x16 grayscale/patterned pixel textures)
  floor_0: './assets/floors/floor_0.png',
  floor_1: './assets/floors/floor_1.png',
  floor_2: './assets/floors/floor_2.png',
  floor_3: './assets/floors/floor_3.png',
  floor_4: './assets/floors/floor_4.png',
  floor_5: './assets/floors/floor_5.png',
  floor_6: './assets/floors/floor_6.png',
  floor_7: './assets/floors/floor_7.png',
  floor_8: './assets/floors/floor_8.png',

  // Open-source 2D pixel art Future Gadget Lab interior & electronics sprites (SkyOffice MIT / LimeZu)
  lab_window_sg: './assets/lab/lab_window_sg.png',
  lab_window_sg0: './assets/lab/lab_window_sg0.png',
  lab_whiteboard_sg: './assets/lab/lab_whiteboard_sg.png',
  lab_whiteboard_sg0: './assets/lab/lab_whiteboard_sg0.png',
  lab_pinboard: './assets/lab/lab_pinboard.png',
  lab_sofa: './assets/lab/lab_sofa.png',
  lab_rug: './assets/lab/lab_rug.png',
  lab_coffee_table: './assets/lab/lab_coffee_table.png',
  lab_fridge: './assets/lab/lab_fridge.png',
  lab_crt_tv: './assets/lab/lab_crt_tv.png',
  lab_wood_desk: './assets/lab/lab_wood_desk.png',
  lab_dark_desk: './assets/lab/lab_dark_desk.png',
  lab_kurisu_setup: './assets/lab/lab_kurisu_setup.png',
  lab_daru_setup: './assets/lab/lab_daru_setup.png',
  lab_phonewave_rig: './assets/lab/lab_phonewave_rig.png',
  lab_shelf: './assets/lab/lab_shelf.png',
  lab_boxes: './assets/lab/lab_boxes.png',
  lab_tools_wall: './assets/lab/lab_tools_wall.png',
  lab_drinks: './assets/lab/lab_drinks.png',
  lab_ibn5100: './assets/lab/lab_ibn5100.png',
  lab_cupboard: './assets/lab/lab_cupboard.png',
  lab_wall_fan: './assets/lab/lab_wall_fan.png',
  lab_steel_door: './assets/lab/lab_steel_door.png',
  lab_counter: './assets/lab/lab_counter.png',
  lab_bath_curtain: './assets/lab/lab_bath_curtain.png',
  lab_cleaning_trolley: './assets/lab/lab_cleaning_trolley.png',

  // Open-source 2D pixel art office furniture, rugs, arcades & racks across all 6 wings (SkyOffice MIT / LimeZu)
  off_bookshelf: './assets/office/off_bookshelf.png',
  off_corkboard: './assets/office/off_corkboard.png',
  off_filing_cabinet: './assets/office/off_filing_cabinet.png',
  off_globe: './assets/office/off_globe.png',
  off_server_rack: './assets/office/off_server_rack.png',
  off_ups_rack: './assets/office/off_ups_rack.png',
  off_telemetry_wall: './assets/office/off_telemetry_wall.png',
  off_ops_setup: './assets/office/off_ops_setup.png',
  off_coding_setup: './assets/office/off_coding_setup.png',
  off_coding_desk: './assets/office/off_coding_desk.png',
  off_qa_desk: './assets/office/off_qa_desk.png',
  off_mini_fridge: './assets/office/off_mini_fridge.png',
  off_device_rack: './assets/office/off_device_rack.png',
  off_bug_board: './assets/office/off_bug_board.png',
  off_coffee_counter: './assets/office/off_coffee_counter.png',
  off_espresso: './assets/office/off_espresso.png',
  off_lounge_sofa: './assets/office/off_lounge_sofa.png',
  off_arcade_1: './assets/office/off_arcade_1.png',
  off_arcade_2: './assets/office/off_arcade_2.png',
  off_plant_1: './assets/office/off_plant_1.png',
  off_plant_2: './assets/office/off_plant_2.png',
  off_chair_dark: './assets/office/off_chair_dark.png',
  off_chair_warm: './assets/office/off_chair_warm.png',
  off_rug_red: './assets/office/off_rug_red.png',
  off_rug_teal: './assets/office/off_rug_teal.png',
  off_rug_purple: './assets/office/off_rug_purple.png',

  // 16-bit Pixel Art Aquarium Creatures & Decor
  aq_clownfish: './assets/aquarium/clownfish.png?v=3',
  aq_neon_tetra: './assets/aquarium/neon_tetra.png?v=3',
  aq_goldfish: './assets/aquarium/goldfish.png?v=3',
  aq_pufferfish: './assets/aquarium/pufferfish.png?v=3',
  aq_pufferfish_puffed: './assets/aquarium/pufferfish_puffed.png?v=3',
  aq_betta: './assets/aquarium/betta.png?v=3',
  aq_turtle: './assets/aquarium/turtle.png?v=3',
  aq_jellyfish: './assets/aquarium/jellyfish.png?v=3',
  aq_clawd_crab: './assets/aquarium/clawd_crab.png?v=3',
  aq_crayfish: './assets/aquarium/crayfish.png',
  aq_angelfish: './assets/aquarium/angelfish.png',
  aq_seahorse: './assets/aquarium/seahorse.png',
  aq_koi: './assets/aquarium/koi.png',
  aq_shrimp: './assets/aquarium/shrimp.png',
  aq_axolotl: './assets/aquarium/axolotl.png',
  aq_chest_closed: './assets/aquarium/chest_closed.png',
  aq_chest_open: './assets/aquarium/chest_open.png',
  aq_coral_reef: './assets/aquarium/coral_reef.png',
  aq_sea_anemone: './assets/aquarium/sea_anemone.png',
  aq_crab_statue: './assets/aquarium/crab_statue.png',
  aq_bubbler_rock: './assets/aquarium/bubbler_rock.png',
  aq_kelp_tall: './assets/aquarium/kelp_tall.png',
  aq_seagrass_med: './assets/aquarium/seagrass_med.png',
  aq_seagrass_short: './assets/aquarium/seagrass_short.png',
  aq_agy_statue: './assets/aquarium/agy_statue.png',
  aq_agy_mascot: './assets/aquarium/agy_mascot.png',
};

const loadedImages = new Map();
const tintedCache = new Map();

for (const [key, src] of Object.entries(ASSET_MANIFEST)) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    loadedImages.set(key, img);
  };
  img.src = src;
}

export function getAsset(key) {
  return loadedImages.get(key) || null;
}

/**
 * Returns an offscreen canvas with a crisp pixel-art sprite tinted softly by color/alpha.
 * Preserves dark outlines and highlights while harmonizing furniture/floors with each wing.
 */
export function getTintedAsset(key, tintColor, alpha = 0.35, mode = 'source-atop') {
  const img = loadedImages.get(key);
  if (!img) return null;
  if (!tintColor || alpha <= 0) return img;

  const cacheKey = `${key}|${tintColor}|${alpha}|${mode}`;
  let cached = tintedCache.get(cacheKey);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0);

  g.globalCompositeOperation = mode;
  g.globalAlpha = alpha;
  g.fillStyle = tintColor;
  g.fillRect(0, 0, c.width, c.height);

  tintedCache.set(cacheKey, c);
  return c;
}

/**
 * Generates a colored 16x16 floor tile canvas by multiplying/blending a pixel floor texture
 * onto a base color so every room gets authentic pixel-art wood/stone/carpet grain.
 */
export function getFloorTile(floorKey, baseColor, textureAlpha = 0.28) {
  const img = loadedImages.get(floorKey);
  if (!img) return null;

  const cacheKey = `floor|${floorKey}|${baseColor}|${textureAlpha}`;
  let cached = tintedCache.get(cacheKey);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = baseColor;
  g.fillRect(0, 0, 16, 16);
  g.globalAlpha = textureAlpha;
  g.globalCompositeOperation = 'multiply';
  g.drawImage(img, 0, 0, 16, 16);
  g.globalAlpha = textureAlpha * 0.45;
  g.globalCompositeOperation = 'screen';
  g.drawImage(img, 0, 0, 16, 16);

  tintedCache.set(cacheKey, c);
  return c;
}
