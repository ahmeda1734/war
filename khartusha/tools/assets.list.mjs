// Poly Haven ids (all CC0) and how far each may be reduced. All but the saw and the can stand at the other end of the room, where one point of the picture is a centimetre wide.
const far = { ratio: 0.22, error: 0.012 };
export const MODELS = {
  handsaw_wood: {}, can_rusted: { ratio: 0.5, error: 0.006 },
  vintage_oil_lamp: far, brass_diya_lantern: { ratio: 0.12, error: 0.012 }, brass_pot_01: far, brass_pot_02: far, brass_vase_03: far, brass_vase_04: far, brass_pan_01: far,
  ceiling_fan: { ratio: 0.12, error: 0.01 }, hanging_picture_frame_01: far, hanging_picture_frame_02: far,
  wooden_crate_01: { ratio: 0.12, error: 0.012 }, painted_wooden_bench: {}, painted_wooden_stool: {},
  jug_01: far, mantel_clock_01: { ratio: 0.07, error: 0.012 }, round_wooden_table_02: far, wooden_lantern_01: far,
  chinese_tea_table: { ratio: 0.4, error: 0.01 }, painted_wooden_cabinet: { ratio: 0.4, error: 0.01 }, Lantern_01: { ratio: 0.06, error: 0.012 },
};
export const TEXTURES = {
  yellow_bricks: {}, red_brick_plaster_patch_02: {}, damaged_plaster: {}, dark_wooden_planks: {}, wood_table_worn: {}, dark_wood: {},
  worn_tile_floor: {}, fabric_pattern_07: {}, fabric_pattern_05: {}, rusty_metal_02: {}, fabric_leather_02: {}, 
};
