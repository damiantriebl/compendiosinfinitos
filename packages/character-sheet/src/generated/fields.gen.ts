// GENERADO por scripts/gen.mjs — no editar
// Fuente: packages/character-sheet/source/dnd-2024-sheet.map.json
import type { Field } from "../types";

/** Clave de cada uno de los 410 campos de la hoja. */
export type FieldKey =
  | "name"
  | "background"
  | "class"
  | "species"
  | "subclass"
  | "level"
  | "xp"
  | "ac"
  | "hp_current"
  | "hp_temp"
  | "hp_max"
  | "hit_dice_spent"
  | "hit_dice_max"
  | "death_success_1"
  | "death_success_2"
  | "death_success_3"
  | "death_failure_1"
  | "death_failure_2"
  | "death_failure_3"
  | "proficiency_bonus"
  | "initiative"
  | "speed"
  | "size"
  | "passive_perception"
  | "str.mod"
  | "str.score"
  | "str.save"
  | "str.save_prof"
  | "str.athletics"
  | "str.athletics_prof"
  | "dex.mod"
  | "dex.score"
  | "dex.save"
  | "dex.save_prof"
  | "dex.acrobatics"
  | "dex.acrobatics_prof"
  | "dex.sleight_of_hand"
  | "dex.sleight_of_hand_prof"
  | "dex.stealth"
  | "dex.stealth_prof"
  | "con.mod"
  | "con.score"
  | "con.save"
  | "con.save_prof"
  | "int.mod"
  | "int.score"
  | "int.save"
  | "int.save_prof"
  | "int.arcana"
  | "int.arcana_prof"
  | "int.history"
  | "int.history_prof"
  | "int.investigation"
  | "int.investigation_prof"
  | "int.nature"
  | "int.nature_prof"
  | "int.religion"
  | "int.religion_prof"
  | "wis.mod"
  | "wis.score"
  | "wis.save"
  | "wis.save_prof"
  | "wis.medicine"
  | "wis.medicine_prof"
  | "wis.perception"
  | "wis.perception_prof"
  | "wis.insight"
  | "wis.insight_prof"
  | "wis.survival"
  | "wis.survival_prof"
  | "wis.animal_handling"
  | "wis.animal_handling_prof"
  | "cha.mod"
  | "cha.score"
  | "cha.save"
  | "cha.save_prof"
  | "cha.deception"
  | "cha.deception_prof"
  | "cha.performance"
  | "cha.performance_prof"
  | "cha.intimidation"
  | "cha.intimidation_prof"
  | "cha.persuasion"
  | "cha.persuasion_prof"
  | "heroic_inspiration"
  | "weapons_and_cantrips.1.name"
  | "weapons_and_cantrips.1.attack_bonus_dc"
  | "weapons_and_cantrips.1.damage_type"
  | "weapons_and_cantrips.1.notes"
  | "weapons_and_cantrips.2.name"
  | "weapons_and_cantrips.2.attack_bonus_dc"
  | "weapons_and_cantrips.2.damage_type"
  | "weapons_and_cantrips.2.notes"
  | "weapons_and_cantrips.3.name"
  | "weapons_and_cantrips.3.attack_bonus_dc"
  | "weapons_and_cantrips.3.damage_type"
  | "weapons_and_cantrips.3.notes"
  | "weapons_and_cantrips.4.name"
  | "weapons_and_cantrips.4.attack_bonus_dc"
  | "weapons_and_cantrips.4.damage_type"
  | "weapons_and_cantrips.4.notes"
  | "weapons_and_cantrips.5.name"
  | "weapons_and_cantrips.5.attack_bonus_dc"
  | "weapons_and_cantrips.5.damage_type"
  | "weapons_and_cantrips.5.notes"
  | "weapons_and_cantrips.6.name"
  | "weapons_and_cantrips.6.attack_bonus_dc"
  | "weapons_and_cantrips.6.damage_type"
  | "weapons_and_cantrips.6.notes"
  | "class_features_col1"
  | "class_features_col2"
  | "species_traits"
  | "feats"
  | "armor_light"
  | "armor_medium"
  | "armor_heavy"
  | "shields"
  | "weapons"
  | "tools"
  | "spellcasting_ability"
  | "spellcasting_mod"
  | "spell_save_dc"
  | "spell_attack_bonus"
  | "slots_1.total"
  | "slots_1.expended_1"
  | "slots_1.expended_2"
  | "slots_1.expended_3"
  | "slots_1.expended_4"
  | "slots_2.total"
  | "slots_2.expended_1"
  | "slots_2.expended_2"
  | "slots_2.expended_3"
  | "slots_3.total"
  | "slots_3.expended_1"
  | "slots_3.expended_2"
  | "slots_3.expended_3"
  | "slots_4.total"
  | "slots_4.expended_1"
  | "slots_4.expended_2"
  | "slots_4.expended_3"
  | "slots_5.total"
  | "slots_5.expended_1"
  | "slots_5.expended_2"
  | "slots_5.expended_3"
  | "slots_6.total"
  | "slots_6.expended_1"
  | "slots_6.expended_2"
  | "slots_7.total"
  | "slots_7.expended_1"
  | "slots_7.expended_2"
  | "slots_8.total"
  | "slots_8.expended_1"
  | "slots_9.total"
  | "slots_9.expended_1"
  | "cantrips_and_spells.1.level"
  | "cantrips_and_spells.1.name"
  | "cantrips_and_spells.1.casting_time"
  | "cantrips_and_spells.1.range"
  | "cantrips_and_spells.1.concentration"
  | "cantrips_and_spells.1.ritual"
  | "cantrips_and_spells.1.material"
  | "cantrips_and_spells.1.notes"
  | "cantrips_and_spells.2.level"
  | "cantrips_and_spells.2.name"
  | "cantrips_and_spells.2.casting_time"
  | "cantrips_and_spells.2.range"
  | "cantrips_and_spells.2.concentration"
  | "cantrips_and_spells.2.ritual"
  | "cantrips_and_spells.2.material"
  | "cantrips_and_spells.2.notes"
  | "cantrips_and_spells.3.level"
  | "cantrips_and_spells.3.name"
  | "cantrips_and_spells.3.casting_time"
  | "cantrips_and_spells.3.range"
  | "cantrips_and_spells.3.concentration"
  | "cantrips_and_spells.3.ritual"
  | "cantrips_and_spells.3.material"
  | "cantrips_and_spells.3.notes"
  | "cantrips_and_spells.4.level"
  | "cantrips_and_spells.4.name"
  | "cantrips_and_spells.4.casting_time"
  | "cantrips_and_spells.4.range"
  | "cantrips_and_spells.4.concentration"
  | "cantrips_and_spells.4.ritual"
  | "cantrips_and_spells.4.material"
  | "cantrips_and_spells.4.notes"
  | "cantrips_and_spells.5.level"
  | "cantrips_and_spells.5.name"
  | "cantrips_and_spells.5.casting_time"
  | "cantrips_and_spells.5.range"
  | "cantrips_and_spells.5.concentration"
  | "cantrips_and_spells.5.ritual"
  | "cantrips_and_spells.5.material"
  | "cantrips_and_spells.5.notes"
  | "cantrips_and_spells.6.level"
  | "cantrips_and_spells.6.name"
  | "cantrips_and_spells.6.casting_time"
  | "cantrips_and_spells.6.range"
  | "cantrips_and_spells.6.concentration"
  | "cantrips_and_spells.6.ritual"
  | "cantrips_and_spells.6.material"
  | "cantrips_and_spells.6.notes"
  | "cantrips_and_spells.7.level"
  | "cantrips_and_spells.7.name"
  | "cantrips_and_spells.7.casting_time"
  | "cantrips_and_spells.7.range"
  | "cantrips_and_spells.7.concentration"
  | "cantrips_and_spells.7.ritual"
  | "cantrips_and_spells.7.material"
  | "cantrips_and_spells.7.notes"
  | "cantrips_and_spells.8.level"
  | "cantrips_and_spells.8.name"
  | "cantrips_and_spells.8.casting_time"
  | "cantrips_and_spells.8.range"
  | "cantrips_and_spells.8.concentration"
  | "cantrips_and_spells.8.ritual"
  | "cantrips_and_spells.8.material"
  | "cantrips_and_spells.8.notes"
  | "cantrips_and_spells.9.level"
  | "cantrips_and_spells.9.name"
  | "cantrips_and_spells.9.casting_time"
  | "cantrips_and_spells.9.range"
  | "cantrips_and_spells.9.concentration"
  | "cantrips_and_spells.9.ritual"
  | "cantrips_and_spells.9.material"
  | "cantrips_and_spells.9.notes"
  | "cantrips_and_spells.10.level"
  | "cantrips_and_spells.10.name"
  | "cantrips_and_spells.10.casting_time"
  | "cantrips_and_spells.10.range"
  | "cantrips_and_spells.10.concentration"
  | "cantrips_and_spells.10.ritual"
  | "cantrips_and_spells.10.material"
  | "cantrips_and_spells.10.notes"
  | "cantrips_and_spells.11.level"
  | "cantrips_and_spells.11.name"
  | "cantrips_and_spells.11.casting_time"
  | "cantrips_and_spells.11.range"
  | "cantrips_and_spells.11.concentration"
  | "cantrips_and_spells.11.ritual"
  | "cantrips_and_spells.11.material"
  | "cantrips_and_spells.11.notes"
  | "cantrips_and_spells.12.level"
  | "cantrips_and_spells.12.name"
  | "cantrips_and_spells.12.casting_time"
  | "cantrips_and_spells.12.range"
  | "cantrips_and_spells.12.concentration"
  | "cantrips_and_spells.12.ritual"
  | "cantrips_and_spells.12.material"
  | "cantrips_and_spells.12.notes"
  | "cantrips_and_spells.13.level"
  | "cantrips_and_spells.13.name"
  | "cantrips_and_spells.13.casting_time"
  | "cantrips_and_spells.13.range"
  | "cantrips_and_spells.13.concentration"
  | "cantrips_and_spells.13.ritual"
  | "cantrips_and_spells.13.material"
  | "cantrips_and_spells.13.notes"
  | "cantrips_and_spells.14.level"
  | "cantrips_and_spells.14.name"
  | "cantrips_and_spells.14.casting_time"
  | "cantrips_and_spells.14.range"
  | "cantrips_and_spells.14.concentration"
  | "cantrips_and_spells.14.ritual"
  | "cantrips_and_spells.14.material"
  | "cantrips_and_spells.14.notes"
  | "cantrips_and_spells.15.level"
  | "cantrips_and_spells.15.name"
  | "cantrips_and_spells.15.casting_time"
  | "cantrips_and_spells.15.range"
  | "cantrips_and_spells.15.concentration"
  | "cantrips_and_spells.15.ritual"
  | "cantrips_and_spells.15.material"
  | "cantrips_and_spells.15.notes"
  | "cantrips_and_spells.16.level"
  | "cantrips_and_spells.16.name"
  | "cantrips_and_spells.16.casting_time"
  | "cantrips_and_spells.16.range"
  | "cantrips_and_spells.16.concentration"
  | "cantrips_and_spells.16.ritual"
  | "cantrips_and_spells.16.material"
  | "cantrips_and_spells.16.notes"
  | "cantrips_and_spells.17.level"
  | "cantrips_and_spells.17.name"
  | "cantrips_and_spells.17.casting_time"
  | "cantrips_and_spells.17.range"
  | "cantrips_and_spells.17.concentration"
  | "cantrips_and_spells.17.ritual"
  | "cantrips_and_spells.17.material"
  | "cantrips_and_spells.17.notes"
  | "cantrips_and_spells.18.level"
  | "cantrips_and_spells.18.name"
  | "cantrips_and_spells.18.casting_time"
  | "cantrips_and_spells.18.range"
  | "cantrips_and_spells.18.concentration"
  | "cantrips_and_spells.18.ritual"
  | "cantrips_and_spells.18.material"
  | "cantrips_and_spells.18.notes"
  | "cantrips_and_spells.19.level"
  | "cantrips_and_spells.19.name"
  | "cantrips_and_spells.19.casting_time"
  | "cantrips_and_spells.19.range"
  | "cantrips_and_spells.19.concentration"
  | "cantrips_and_spells.19.ritual"
  | "cantrips_and_spells.19.material"
  | "cantrips_and_spells.19.notes"
  | "cantrips_and_spells.20.level"
  | "cantrips_and_spells.20.name"
  | "cantrips_and_spells.20.casting_time"
  | "cantrips_and_spells.20.range"
  | "cantrips_and_spells.20.concentration"
  | "cantrips_and_spells.20.ritual"
  | "cantrips_and_spells.20.material"
  | "cantrips_and_spells.20.notes"
  | "cantrips_and_spells.21.level"
  | "cantrips_and_spells.21.name"
  | "cantrips_and_spells.21.casting_time"
  | "cantrips_and_spells.21.range"
  | "cantrips_and_spells.21.concentration"
  | "cantrips_and_spells.21.ritual"
  | "cantrips_and_spells.21.material"
  | "cantrips_and_spells.21.notes"
  | "cantrips_and_spells.22.level"
  | "cantrips_and_spells.22.name"
  | "cantrips_and_spells.22.casting_time"
  | "cantrips_and_spells.22.range"
  | "cantrips_and_spells.22.concentration"
  | "cantrips_and_spells.22.ritual"
  | "cantrips_and_spells.22.material"
  | "cantrips_and_spells.22.notes"
  | "cantrips_and_spells.23.level"
  | "cantrips_and_spells.23.name"
  | "cantrips_and_spells.23.casting_time"
  | "cantrips_and_spells.23.range"
  | "cantrips_and_spells.23.concentration"
  | "cantrips_and_spells.23.ritual"
  | "cantrips_and_spells.23.material"
  | "cantrips_and_spells.23.notes"
  | "cantrips_and_spells.24.level"
  | "cantrips_and_spells.24.name"
  | "cantrips_and_spells.24.casting_time"
  | "cantrips_and_spells.24.range"
  | "cantrips_and_spells.24.concentration"
  | "cantrips_and_spells.24.ritual"
  | "cantrips_and_spells.24.material"
  | "cantrips_and_spells.24.notes"
  | "cantrips_and_spells.25.level"
  | "cantrips_and_spells.25.name"
  | "cantrips_and_spells.25.casting_time"
  | "cantrips_and_spells.25.range"
  | "cantrips_and_spells.25.concentration"
  | "cantrips_and_spells.25.ritual"
  | "cantrips_and_spells.25.material"
  | "cantrips_and_spells.25.notes"
  | "cantrips_and_spells.26.level"
  | "cantrips_and_spells.26.name"
  | "cantrips_and_spells.26.casting_time"
  | "cantrips_and_spells.26.range"
  | "cantrips_and_spells.26.concentration"
  | "cantrips_and_spells.26.ritual"
  | "cantrips_and_spells.26.material"
  | "cantrips_and_spells.26.notes"
  | "cantrips_and_spells.27.level"
  | "cantrips_and_spells.27.name"
  | "cantrips_and_spells.27.casting_time"
  | "cantrips_and_spells.27.range"
  | "cantrips_and_spells.27.concentration"
  | "cantrips_and_spells.27.ritual"
  | "cantrips_and_spells.27.material"
  | "cantrips_and_spells.27.notes"
  | "cantrips_and_spells.28.level"
  | "cantrips_and_spells.28.name"
  | "cantrips_and_spells.28.casting_time"
  | "cantrips_and_spells.28.range"
  | "cantrips_and_spells.28.concentration"
  | "cantrips_and_spells.28.ritual"
  | "cantrips_and_spells.28.material"
  | "cantrips_and_spells.28.notes"
  | "cantrips_and_spells.29.level"
  | "cantrips_and_spells.29.name"
  | "cantrips_and_spells.29.casting_time"
  | "cantrips_and_spells.29.range"
  | "cantrips_and_spells.29.concentration"
  | "cantrips_and_spells.29.ritual"
  | "cantrips_and_spells.29.material"
  | "cantrips_and_spells.29.notes"
  | "cantrips_and_spells.30.level"
  | "cantrips_and_spells.30.name"
  | "cantrips_and_spells.30.casting_time"
  | "cantrips_and_spells.30.range"
  | "cantrips_and_spells.30.concentration"
  | "cantrips_and_spells.30.ritual"
  | "cantrips_and_spells.30.material"
  | "cantrips_and_spells.30.notes"
  | "appearance"
  | "backstory_personality"
  | "alignment"
  | "languages"
  | "equipment"
  | "attunement_1_active"
  | "attunement_1"
  | "attunement_2_active"
  | "attunement_2"
  | "attunement_3_active"
  | "attunement_3"
  | "cp"
  | "sp"
  | "ep"
  | "gp"
  | "pp";

/** Los 410 campos, en orden de página / sección / fila / celda. */
export const FIELDS: readonly (Field & { key: FieldKey })[] = [
  { key: "name", label: "Nombre del personaje", type: "text", multiline: false, pdfId: "text_1weyj", bbox: [27, 17, 222, 12], page: 1, section: "identity" },
  { key: "background", label: "Trasfondo", type: "text", multiline: false, pdfId: "text_3urha", bbox: [26, 39, 117, 12], page: 1, section: "identity" },
  { key: "class", label: "Clase", type: "text", multiline: false, pdfId: "text_4ukbt", bbox: [148, 38, 93, 12], page: 1, section: "identity" },
  { key: "species", label: "Especie", type: "text", multiline: false, pdfId: "text_5dsdi", bbox: [26, 60, 117, 12], page: 1, section: "identity" },
  { key: "subclass", label: "Subclase", type: "text", multiline: false, pdfId: "text_6mnxb", bbox: [149, 60, 97, 12], page: 1, section: "identity" },
  { key: "level", label: "Nivel", type: "text", multiline: false, pdfId: "text_7dbfu", bbox: [262, 28, 28, 18], page: 1, section: "identity" },
  { key: "xp", label: "PX", type: "text", multiline: false, pdfId: "text_8fqim", bbox: [258, 58, 36, 11], page: 1, section: "identity" },
  { key: "ac", label: "Clase de armadura", type: "text", multiline: false, pdfId: "text_9qrjl", bbox: [318, 29, 41, 28], page: 1, section: "defense" },
  { key: "hp_current", label: "Actuales", type: "text", multiline: false, pdfId: "text_10akuy", bbox: [379, 43, 48, 28], page: 1, section: "hit_points" },
  { key: "hp_temp", label: "Temp", type: "text", multiline: false, pdfId: "text_13yp", bbox: [439, 36, 43, 13], page: 1, section: "hit_points" },
  { key: "hp_max", label: "Máx.", type: "text", multiline: false, pdfId: "text_12komw", bbox: [438, 58, 43, 13], page: 1, section: "hit_points" },
  { key: "hit_dice_spent", label: "Gastados", type: "text", multiline: false, pdfId: "text_16dbal", bbox: [491, 36, 43, 13], page: 1, section: "hit_dice" },
  { key: "hit_dice_max", label: "Máx.", type: "text", multiline: false, pdfId: "text_15tqgm", bbox: [490, 58, 43, 13], page: 1, section: "hit_dice" },
  { key: "death_success_1", label: "Éxito 1", type: "checkbox", multiline: false, pdfId: "checkbox_17egwo", bbox: [543, 42, 6, 6], page: 1, section: "death_saves", shape: "diamond" },
  { key: "death_success_2", label: "Éxito 2", type: "checkbox", multiline: false, pdfId: "checkbox_18wior", bbox: [554, 42, 6, 6], page: 1, section: "death_saves", shape: "diamond" },
  { key: "death_success_3", label: "Éxito 3", type: "checkbox", multiline: false, pdfId: "checkbox_19ncmf", bbox: [565, 42, 6, 6], page: 1, section: "death_saves", shape: "diamond" },
  { key: "death_failure_1", label: "Fallo 1", type: "checkbox", multiline: false, pdfId: "checkbox_20umc", bbox: [543, 64, 6, 6], page: 1, section: "death_saves", shape: "diamond" },
  { key: "death_failure_2", label: "Fallo 2", type: "checkbox", multiline: false, pdfId: "checkbox_21cnof", bbox: [554, 63, 6, 6], page: 1, section: "death_saves", shape: "diamond" },
  { key: "death_failure_3", label: "Fallo 3", type: "checkbox", multiline: false, pdfId: "checkbox_22xezs", bbox: [565, 64, 6, 6], page: 1, section: "death_saves", shape: "diamond" },
  { key: "proficiency_bonus", label: "Bonificador por competencia", type: "text", multiline: false, pdfId: "text_23pthx", bbox: [45, 138, 24, 23], page: 1, section: "proficiency_bonus" },
  { key: "initiative", label: "Iniciativa", type: "text", multiline: false, pdfId: "text_36firk", bbox: [245, 130, 35, 20], page: 1, section: "quick_stats" },
  { key: "speed", label: "Velocidad", type: "text", multiline: false, pdfId: "text_37epxh", bbox: [340, 130, 35, 20], page: 1, section: "quick_stats" },
  { key: "size", label: "Tamaño", type: "text", multiline: false, pdfId: "text_39blus", bbox: [434, 130, 35, 20], page: 1, section: "quick_stats" },
  { key: "passive_perception", label: "Percepción pasiva", type: "text", multiline: false, pdfId: "text_38rqpa", bbox: [528, 130, 35, 20], page: 1, section: "quick_stats" },
  { key: "str.mod", label: "Modificador", type: "text", multiline: false, pdfId: "text_26jkkf", bbox: [32, 210, 23, 25], page: 1, section: "ability_str", role: "círculo grande" },
  { key: "str.score", label: "Puntuación", type: "text", multiline: false, pdfId: "text_27qbxl", bbox: [66, 219, 17, 18], page: 1, section: "ability_str", role: "caja chica a la derecha del círculo" },
  { key: "str.save", label: "Tirada de salvación", type: "text", multiline: false, pdfId: "text_84ojgh", bbox: [26, 258, 20, 12], page: 1, section: "ability_str" },
  { key: "str.save_prof", label: "Competencia en salvación", type: "checkbox", multiline: false, pdfId: "checkbox_141nwuh", bbox: [18, 262, 7, 7], page: 1, section: "ability_str", shape: "circle" },
  { key: "str.athletics", label: "Atletismo", type: "text", multiline: false, pdfId: "text_85zgjd", bbox: [26, 278, 20, 12], page: 1, section: "ability_str" },
  { key: "str.athletics_prof", label: "Competencia en Atletismo", type: "checkbox", multiline: false, pdfId: "checkbox_142tvzy", bbox: [18, 281, 7, 7], page: 1, section: "ability_str", shape: "circle" },
  { key: "dex.mod", label: "Modificador", type: "text", multiline: false, pdfId: "text_28awod", bbox: [32, 329, 23, 25], page: 1, section: "ability_dex", role: "círculo grande" },
  { key: "dex.score", label: "Puntuación", type: "text", multiline: false, pdfId: "text_29mwcm", bbox: [66, 337, 17, 18], page: 1, section: "ability_dex", role: "caja chica a la derecha del círculo" },
  { key: "dex.save", label: "Tirada de salvación", type: "text", multiline: false, pdfId: "text_86fuxw", bbox: [27, 376, 20, 12], page: 1, section: "ability_dex" },
  { key: "dex.save_prof", label: "Competencia en salvación", type: "checkbox", multiline: false, pdfId: "checkbox_143xquq", bbox: [18, 380, 7, 7], page: 1, section: "ability_dex", shape: "circle" },
  { key: "dex.acrobatics", label: "Acrobacias", type: "text", multiline: false, pdfId: "text_87hsjd", bbox: [27, 396, 20, 12], page: 1, section: "ability_dex" },
  { key: "dex.acrobatics_prof", label: "Competencia en Acrobacias", type: "checkbox", multiline: false, pdfId: "checkbox_144udpp", bbox: [18, 399, 7, 7], page: 1, section: "ability_dex", shape: "circle" },
  { key: "dex.sleight_of_hand", label: "Juego de manos", type: "text", multiline: false, pdfId: "text_88jopa", bbox: [27, 410, 20, 12], page: 1, section: "ability_dex" },
  { key: "dex.sleight_of_hand_prof", label: "Competencia en Juego de manos", type: "checkbox", multiline: false, pdfId: "checkbox_145cbvb", bbox: [18, 413, 7, 7], page: 1, section: "ability_dex", shape: "circle" },
  { key: "dex.stealth", label: "Sigilo", type: "text", multiline: false, pdfId: "text_89iuey", bbox: [26, 423, 20, 12], page: 1, section: "ability_dex" },
  { key: "dex.stealth_prof", label: "Competencia en Sigilo", type: "checkbox", multiline: false, pdfId: "checkbox_146jfgd", bbox: [18, 428, 7, 7], page: 1, section: "ability_dex", shape: "circle" },
  { key: "con.mod", label: "Modificador", type: "text", multiline: false, pdfId: "text_31dott", bbox: [32, 475, 23, 25], page: 1, section: "ability_con", role: "círculo grande" },
  { key: "con.score", label: "Puntuación", type: "text", multiline: false, pdfId: "text_30nien", bbox: [64, 483, 17, 18], page: 1, section: "ability_con", role: "caja chica a la derecha del círculo" },
  { key: "con.save", label: "Tirada de salvación", type: "text", multiline: false, pdfId: "text_90ekng", bbox: [27, 522, 20, 12], page: 1, section: "ability_con" },
  { key: "con.save_prof", label: "Competencia en salvación", type: "checkbox", multiline: false, pdfId: "checkbox_147opdy", bbox: [18, 526, 7, 7], page: 1, section: "ability_con", shape: "circle" },
  { key: "int.mod", label: "Modificador", type: "text", multiline: false, pdfId: "text_24imzb", bbox: [138, 133, 23, 25], page: 1, section: "ability_int", role: "círculo grande" },
  { key: "int.score", label: "Puntuación", type: "text", multiline: false, pdfId: "text_25bfax", bbox: [172, 142, 17, 18], page: 1, section: "ability_int", role: "caja chica a la derecha del círculo" },
  { key: "int.save", label: "Tirada de salvación", type: "text", multiline: false, pdfId: "text_78mpyx", bbox: [132, 181, 20, 12], page: 1, section: "ability_int" },
  { key: "int.save_prof", label: "Competencia en salvación", type: "checkbox", multiline: false, pdfId: "checkbox_135neti", bbox: [124, 185, 7, 7], page: 1, section: "ability_int", shape: "circle" },
  { key: "int.arcana", label: "Conocimiento arcano", type: "text", multiline: false, pdfId: "text_79atqo", bbox: [132, 201, 20, 12], page: 1, section: "ability_int" },
  { key: "int.arcana_prof", label: "Competencia en Conocimiento arcano", type: "checkbox", multiline: false, pdfId: "checkbox_136ylob", bbox: [124, 204, 7, 7], page: 1, section: "ability_int", shape: "circle" },
  { key: "int.history", label: "Historia", type: "text", multiline: false, pdfId: "text_80zdys", bbox: [132, 215, 20, 12], page: 1, section: "ability_int" },
  { key: "int.history_prof", label: "Competencia en Historia", type: "checkbox", multiline: false, pdfId: "checkbox_137nexy", bbox: [124, 218, 7, 7], page: 1, section: "ability_int", shape: "circle" },
  { key: "int.investigation", label: "Investigación", type: "text", multiline: false, pdfId: "text_81ojxd", bbox: [132, 229, 20, 12], page: 1, section: "ability_int" },
  { key: "int.investigation_prof", label: "Competencia en Investigación", type: "checkbox", multiline: false, pdfId: "checkbox_138kgxt", bbox: [124, 232, 7, 7], page: 1, section: "ability_int", shape: "circle" },
  { key: "int.nature", label: "Naturaleza", type: "text", multiline: false, pdfId: "text_82eypu", bbox: [132, 243, 20, 12], page: 1, section: "ability_int" },
  { key: "int.nature_prof", label: "Competencia en Naturaleza", type: "checkbox", multiline: false, pdfId: "checkbox_139sftp", bbox: [124, 246, 7, 7], page: 1, section: "ability_int", shape: "circle" },
  { key: "int.religion", label: "Religión", type: "text", multiline: false, pdfId: "text_83rcnd", bbox: [132, 256, 20, 12], page: 1, section: "ability_int" },
  { key: "int.religion_prof", label: "Competencia en Religión", type: "checkbox", multiline: false, pdfId: "checkbox_140qeac", bbox: [124, 260, 7, 7], page: 1, section: "ability_int", shape: "circle" },
  { key: "wis.mod", label: "Modificador", type: "text", multiline: false, pdfId: "text_32sjya", bbox: [138, 307, 23, 25], page: 1, section: "ability_wis", role: "círculo grande" },
  { key: "wis.score", label: "Puntuación", type: "text", multiline: false, pdfId: "text_33kngx", bbox: [171, 317, 17, 18], page: 1, section: "ability_wis", role: "caja chica a la derecha del círculo" },
  { key: "wis.save", label: "Tirada de salvación", type: "text", multiline: false, pdfId: "text_91anwl", bbox: [132, 355, 20, 12], page: 1, section: "ability_wis" },
  { key: "wis.save_prof", label: "Competencia en salvación", type: "checkbox", multiline: false, pdfId: "checkbox_149oans", bbox: [124, 358, 7, 7], page: 1, section: "ability_wis", shape: "circle" },
  { key: "wis.medicine", label: "Medicina", type: "text", multiline: false, pdfId: "text_92gbem", bbox: [132, 374, 20, 12], page: 1, section: "ability_wis" },
  { key: "wis.medicine_prof", label: "Competencia en Medicina", type: "checkbox", multiline: false, pdfId: "checkbox_150txxa", bbox: [124, 378, 7, 7], page: 1, section: "ability_wis", shape: "circle" },
  { key: "wis.perception", label: "Percepción", type: "text", multiline: false, pdfId: "text_93riiz", bbox: [132, 388, 20, 12], page: 1, section: "ability_wis" },
  { key: "wis.perception_prof", label: "Competencia en Percepción", type: "checkbox", multiline: false, pdfId: "checkbox_151vxmq", bbox: [124, 392, 7, 7], page: 1, section: "ability_wis", shape: "circle" },
  { key: "wis.insight", label: "Perspicacia", type: "text", multiline: false, pdfId: "text_94blys", bbox: [132, 403, 20, 12], page: 1, section: "ability_wis" },
  { key: "wis.insight_prof", label: "Competencia en Perspicacia", type: "checkbox", multiline: false, pdfId: "checkbox_152swym", bbox: [124, 406, 7, 7], page: 1, section: "ability_wis", shape: "circle" },
  { key: "wis.survival", label: "Supervivencia", type: "text", multiline: false, pdfId: "text_95cznl", bbox: [132, 416, 20, 12], page: 1, section: "ability_wis" },
  { key: "wis.survival_prof", label: "Competencia en Supervivencia", type: "checkbox", multiline: false, pdfId: "checkbox_153hzti", bbox: [124, 420, 7, 7], page: 1, section: "ability_wis", shape: "circle" },
  { key: "wis.animal_handling", label: "Trato con animales", type: "text", multiline: false, pdfId: "text_96jviq", bbox: [132, 431, 20, 12], page: 1, section: "ability_wis" },
  { key: "wis.animal_handling_prof", label: "Competencia en Trato con animales", type: "checkbox", multiline: false, pdfId: "checkbox_154dulu", bbox: [124, 434, 7, 7], page: 1, section: "ability_wis", shape: "circle" },
  { key: "cha.mod", label: "Modificador", type: "text", multiline: false, pdfId: "text_34avru", bbox: [138, 481, 23, 25], page: 1, section: "ability_cha", role: "círculo grande" },
  { key: "cha.score", label: "Puntuación", type: "text", multiline: false, pdfId: "text_35vpzz", bbox: [173, 490, 17, 18], page: 1, section: "ability_cha", role: "caja chica a la derecha del círculo" },
  { key: "cha.save", label: "Tirada de salvación", type: "text", multiline: false, pdfId: "text_97wakv", bbox: [132, 529, 20, 12], page: 1, section: "ability_cha" },
  { key: "cha.save_prof", label: "Competencia en salvación", type: "checkbox", multiline: false, pdfId: "checkbox_155jttn", bbox: [124, 532, 7, 7], page: 1, section: "ability_cha", shape: "circle" },
  { key: "cha.deception", label: "Engaño", type: "text", multiline: false, pdfId: "text_98dtgs", bbox: [132, 549, 20, 12], page: 1, section: "ability_cha" },
  { key: "cha.deception_prof", label: "Competencia en Engaño", type: "checkbox", multiline: false, pdfId: "checkbox_156zocz", bbox: [124, 552, 7, 7], page: 1, section: "ability_cha", shape: "circle" },
  { key: "cha.performance", label: "Interpretación", type: "text", multiline: false, pdfId: "text_99tzuz", bbox: [132, 562, 20, 12], page: 1, section: "ability_cha" },
  { key: "cha.performance_prof", label: "Competencia en Interpretación", type: "checkbox", multiline: false, pdfId: "checkbox_157muqf", bbox: [124, 566, 7, 7], page: 1, section: "ability_cha", shape: "circle" },
  { key: "cha.intimidation", label: "Intimidación", type: "text", multiline: false, pdfId: "text_100sjpc", bbox: [132, 577, 20, 12], page: 1, section: "ability_cha" },
  { key: "cha.intimidation_prof", label: "Competencia en Intimidación", type: "checkbox", multiline: false, pdfId: "checkbox_158cszu", bbox: [124, 580, 7, 7], page: 1, section: "ability_cha", shape: "circle" },
  { key: "cha.persuasion", label: "Persuasión", type: "text", multiline: false, pdfId: "text_101mdca", bbox: [132, 591, 20, 12], page: 1, section: "ability_cha" },
  { key: "cha.persuasion_prof", label: "Competencia en Persuasión", type: "checkbox", multiline: false, pdfId: "checkbox_159qmfs", bbox: [124, 594, 7, 7], page: 1, section: "ability_cha", shape: "circle" },
  { key: "heroic_inspiration", label: "Inspiración heroica", type: "checkbox", multiline: false, pdfId: "checkbox_148ljtb", bbox: [53, 587, 10, 10], page: 1, section: "heroic_inspiration", shape: "diamond" },
  { key: "weapons_and_cantrips.1.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_109nooe", bbox: [228, 201, 105, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.1.attack_bonus_dc", label: "Bonif. atq./CD", type: "text", multiline: false, pdfId: "text_115cpox", bbox: [336, 201, 44, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.1.damage_type", label: "Daño y tipo", type: "text", multiline: false, pdfId: "text_121rmed", bbox: [384, 201, 75, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.1.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_128twga", bbox: [462, 202, 125, 11], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.2.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_110xhvc", bbox: [227, 221, 105, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.2.attack_bonus_dc", label: "Bonif. atq./CD", type: "text", multiline: false, pdfId: "text_116dhmz", bbox: [336, 220, 44, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.2.damage_type", label: "Daño y tipo", type: "text", multiline: false, pdfId: "text_122njec", bbox: [385, 220, 75, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.2.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_130hqpa", bbox: [462, 221, 125, 11], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.3.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_111dkfr", bbox: [228, 240, 105, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.3.attack_bonus_dc", label: "Bonif. atq./CD", type: "text", multiline: false, pdfId: "text_117ghxd", bbox: [336, 240, 44, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.3.damage_type", label: "Daño y tipo", type: "text", multiline: false, pdfId: "text_123feoc", bbox: [384, 240, 75, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.3.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_131jgsb", bbox: [462, 241, 125, 11], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.4.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_112qkui", bbox: [228, 260, 105, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.4.attack_bonus_dc", label: "Bonif. atq./CD", type: "text", multiline: false, pdfId: "text_118uxqv", bbox: [336, 259, 44, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.4.damage_type", label: "Daño y tipo", type: "text", multiline: false, pdfId: "text_124okmn", bbox: [384, 259, 75, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.4.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_132fuuk", bbox: [462, 260, 125, 11], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.5.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_113sk", bbox: [228, 279, 105, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.5.attack_bonus_dc", label: "Bonif. atq./CD", type: "text", multiline: false, pdfId: "text_119vrad", bbox: [336, 278, 44, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.5.damage_type", label: "Daño y tipo", type: "text", multiline: false, pdfId: "text_125phui", bbox: [384, 278, 75, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.5.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_133vsvp", bbox: [462, 280, 125, 11], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.6.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_114ienr", bbox: [228, 298, 105, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.6.attack_bonus_dc", label: "Bonif. atq./CD", type: "text", multiline: false, pdfId: "text_120sgbw", bbox: [336, 298, 44, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.6.damage_type", label: "Daño y tipo", type: "text", multiline: false, pdfId: "text_126wkmo", bbox: [384, 298, 75, 12], page: 1, section: "weapons_and_cantrips" },
  { key: "weapons_and_cantrips.6.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_134iiik", bbox: [462, 299, 125, 11], page: 1, section: "weapons_and_cantrips" },
  { key: "class_features_col1", label: "Columna izquierda", type: "text", multiline: true, pdfId: "textarea_105svaq", bbox: [227, 348, 178, 204], page: 1, section: "class_features" },
  { key: "class_features_col2", label: "Columna derecha", type: "text", multiline: true, pdfId: "textarea_106ops", bbox: [408, 348, 178, 204], page: 1, section: "class_features" },
  { key: "species_traits", label: "Atributos de especie", type: "text", multiline: true, pdfId: "textarea_107pasw", bbox: [227, 588, 167, 166], page: 1, section: "species_traits" },
  { key: "feats", label: "Dotes", type: "text", multiline: true, pdfId: "textarea_108cwup", bbox: [411, 588, 179, 166], page: 1, section: "feats" },
  { key: "armor_light", label: "Armaduras: Ligeras", type: "checkbox", multiline: false, pdfId: "checkbox_161hkoo", bbox: [59, 645, 7, 7], page: 1, section: "equipment_training", shape: "diamond" },
  { key: "armor_medium", label: "Armaduras: Medias", type: "checkbox", multiline: false, pdfId: "checkbox_162myce", bbox: [94, 645, 7, 7], page: 1, section: "equipment_training", shape: "diamond" },
  { key: "armor_heavy", label: "Armaduras: Pesadas", type: "checkbox", multiline: false, pdfId: "checkbox_163lcjx", bbox: [138, 645, 7, 7], page: 1, section: "equipment_training", shape: "diamond" },
  { key: "shields", label: "Armaduras: Escudos", type: "checkbox", multiline: false, pdfId: "checkbox_164ofpm", bbox: [175, 645, 7, 7], page: 1, section: "equipment_training", shape: "diamond" },
  { key: "weapons", label: "Armas", type: "text", multiline: true, pdfId: "textarea_103aftu", bbox: [17, 667, 192, 49], page: 1, section: "equipment_training" },
  { key: "tools", label: "Herramientas", type: "text", multiline: false, pdfId: "textarea_104kjc", bbox: [16, 727, 194, 21], page: 1, section: "equipment_training" },
  { key: "spellcasting_ability", label: "Aptitud mágica (atributo)", type: "text", multiline: false, pdfId: "text_1flvu", bbox: [28, 19, 105, 12], page: 2, section: "spellcasting" },
  { key: "spellcasting_mod", label: "Modificador por aptitud mágica", type: "text", multiline: false, pdfId: "text_2rgrr", bbox: [18, 48, 25, 22], page: 2, section: "spellcasting" },
  { key: "spell_save_dc", label: "CD de salvación de conjuros", type: "text", multiline: false, pdfId: "text_3natu", bbox: [18, 74, 25, 22], page: 2, section: "spellcasting" },
  { key: "spell_attack_bonus", label: "Bonificador de ataque de conjuros", type: "text", multiline: false, pdfId: "text_4qmkr", bbox: [18, 102, 25, 22], page: 2, section: "spellcasting" },
  { key: "slots_1.total", label: "Nivel 1 total", type: "text", multiline: false, pdfId: "text_5kpmj", bbox: [180, 85, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_1.expended_1", label: "Nivel 1 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_177vpju", bbox: [198, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_1.expended_2", label: "Nivel 1 gastado 2", type: "checkbox", multiline: false, pdfId: "checkbox_178rt", bbox: [208, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_1.expended_3", label: "Nivel 1 gastado 3", type: "checkbox", multiline: false, pdfId: "checkbox_179pryj", bbox: [217, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_1.expended_4", label: "Nivel 1 gastado 4", type: "checkbox", multiline: false, pdfId: "checkbox_180vfuc", bbox: [227, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_2.total", label: "Nivel 2 total", type: "text", multiline: false, pdfId: "text_6lgt", bbox: [180, 100, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_2.expended_1", label: "Nivel 2 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_195kogv", bbox: [198, 100, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_2.expended_2", label: "Nivel 2 gastado 2", type: "checkbox", multiline: false, pdfId: "checkbox_194dulg", bbox: [208, 100, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_2.expended_3", label: "Nivel 2 gastado 3", type: "checkbox", multiline: false, pdfId: "checkbox_193ddte", bbox: [217, 100, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_3.total", label: "Nivel 3 total", type: "text", multiline: false, pdfId: "text_7pee", bbox: [180, 113, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_3.expended_1", label: "Nivel 3 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_196szgo", bbox: [198, 114, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_3.expended_2", label: "Nivel 3 gastado 2", type: "checkbox", multiline: false, pdfId: "checkbox_197jcln", bbox: [208, 114, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_3.expended_3", label: "Nivel 3 gastado 3", type: "checkbox", multiline: false, pdfId: "checkbox_198xico", bbox: [217, 114, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_4.total", label: "Nivel 4 total", type: "text", multiline: false, pdfId: "text_8xodp", bbox: [269, 85, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_4.expended_1", label: "Nivel 4 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_181dhjj", bbox: [286, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_4.expended_2", label: "Nivel 4 gastado 2", type: "checkbox", multiline: false, pdfId: "checkbox_182pbsy", bbox: [296, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_4.expended_3", label: "Nivel 4 gastado 3", type: "checkbox", multiline: false, pdfId: "checkbox_183qwek", bbox: [306, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_5.total", label: "Nivel 5 total", type: "text", multiline: false, pdfId: "text_9iwga", bbox: [269, 99, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_5.expended_1", label: "Nivel 5 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_190howt", bbox: [286, 100, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_5.expended_2", label: "Nivel 5 gastado 2", type: "checkbox", multiline: false, pdfId: "checkbox_191utor", bbox: [296, 100, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_5.expended_3", label: "Nivel 5 gastado 3", type: "checkbox", multiline: false, pdfId: "checkbox_192ukc", bbox: [305, 101, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_6.total", label: "Nivel 6 total", type: "text", multiline: false, pdfId: "text_10weat", bbox: [269, 113, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_6.expended_1", label: "Nivel 6 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_189jauc", bbox: [286, 114, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_6.expended_2", label: "Nivel 6 gastado 2", type: "checkbox", multiline: false, pdfId: "checkbox_188ymji", bbox: [296, 114, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_7.total", label: "Nivel 7 total", type: "text", multiline: false, pdfId: "text_11yqio", bbox: [347, 85, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_7.expended_1", label: "Nivel 7 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_184bqdy", bbox: [365, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_7.expended_2", label: "Nivel 7 gastado 2", type: "checkbox", multiline: false, pdfId: "checkbox_185hnwb", bbox: [375, 86, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_8.total", label: "Nivel 8 total", type: "text", multiline: false, pdfId: "text_12emou", bbox: [348, 99, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_8.expended_1", label: "Nivel 8 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_186clbj", bbox: [365, 100, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "slots_9.total", label: "Nivel 9 total", type: "text", multiline: false, pdfId: "text_13sfs", bbox: [348, 113, 15, 11], page: 2, section: "spell_slots" },
  { key: "slots_9.expended_1", label: "Nivel 9 gastado 1", type: "checkbox", multiline: false, pdfId: "checkbox_187rhib", bbox: [365, 114, 9, 9], page: 2, section: "spell_slots", shape: "diamond" },
  { key: "cantrips_and_spells.1.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_14nezt", bbox: [18, 181, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.1.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_44giaa", bbox: [43, 181, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.1.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_74hyun", bbox: [154, 182, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.1.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_104jxlv", bbox: [189, 182, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.1.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_199etan", bbox: [238, 181, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.1.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_200jtg", bbox: [260, 181, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.1.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_201hfsr", bbox: [282, 181, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.1.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_147dngd", bbox: [304, 176, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.2.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_15vcik", bbox: [18, 199, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.2.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_45hafl", bbox: [42, 200, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.2.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_75tmwm", bbox: [154, 201, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.2.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_105hdcb", bbox: [189, 201, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.2.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_202mfdq", bbox: [239, 200, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.2.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_231dsgr", bbox: [260, 201, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.2.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_232fqyu", bbox: [282, 201, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.2.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_148jqbt", bbox: [304, 196, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.3.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_16jfqu", bbox: [18, 219, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.3.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_46jswg", bbox: [44, 220, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.3.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_76gjme", bbox: [154, 219, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.3.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_106odbo", bbox: [189, 219, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.3.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_203fegj", bbox: [239, 219, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.3.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_233oioc", bbox: [260, 219, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.3.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_234pxbi", bbox: [283, 220, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.3.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_149zxob", bbox: [304, 216, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.4.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_17uomz", bbox: [18, 238, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.4.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_47asyq", bbox: [43, 240, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.4.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_77fkcy", bbox: [154, 239, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.4.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_107yegr", bbox: [189, 239, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.4.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_204uqoh", bbox: [239, 239, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.4.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_235ppil", bbox: [260, 239, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.4.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_236bryl", bbox: [282, 239, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.4.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_150uatq", bbox: [304, 235, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.5.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_18vetu", bbox: [18, 258, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.5.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_48sohq", bbox: [43, 259, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.5.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_78rguc", bbox: [154, 259, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.5.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_108ynwn", bbox: [188, 259, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.5.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_205fecn", bbox: [239, 259, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.5.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_237owtf", bbox: [261, 259, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.5.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_238iwzx", bbox: [282, 259, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.5.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_151fvls", bbox: [304, 255, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.6.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_19uwul", bbox: [18, 278, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.6.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_49wmzs", bbox: [43, 278, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.6.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_79reyb", bbox: [154, 278, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.6.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_109paqb", bbox: [189, 279, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.6.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_206fnct", bbox: [238, 278, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.6.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_239kgha", bbox: [261, 278, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.6.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_240gtrb", bbox: [282, 278, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.6.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_152nlkv", bbox: [304, 274, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.7.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_20xuco", bbox: [18, 296, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.7.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_50ymbp", bbox: [42, 297, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.7.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_80mnwy", bbox: [154, 297, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.7.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_110vwir", bbox: [188, 297, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.7.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_207amzp", bbox: [239, 297, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.7.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_241xpcz", bbox: [261, 297, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.7.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_242qess", bbox: [282, 297, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.7.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_153vbqk", bbox: [304, 293, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.8.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_21jqqs", bbox: [18, 316, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.8.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_51vpxz", bbox: [43, 317, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.8.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_81aoyq", bbox: [154, 317, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.8.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_111havc", bbox: [188, 317, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.8.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_208mdne", bbox: [239, 317, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.8.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_243ohww", bbox: [261, 317, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.8.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_244dzme", bbox: [282, 317, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.8.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_154wyme", bbox: [304, 313, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.9.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_22typw", bbox: [18, 335, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.9.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_52vrmb", bbox: [43, 336, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.9.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_82xjge", bbox: [154, 336, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.9.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_112qjzw", bbox: [188, 336, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.9.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_209sjmn", bbox: [239, 336, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.9.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_245ilhl", bbox: [261, 336, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.9.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_246hko", bbox: [283, 336, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.9.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_155ouzd", bbox: [304, 333, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.10.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_23ifdb", bbox: [18, 355, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.10.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_53tyzb", bbox: [43, 356, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.10.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_83yioi", bbox: [154, 355, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.10.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_113dycl", bbox: [188, 355, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.10.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_210gkab", bbox: [238, 356, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.10.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_247tdua", bbox: [261, 356, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.10.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_248jmoo", bbox: [282, 356, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.10.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_156pl", bbox: [304, 351, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.11.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_24cvxg", bbox: [18, 374, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.11.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_54gdwl", bbox: [43, 375, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.11.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_84udyg", bbox: [154, 375, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.11.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_114wrzf", bbox: [189, 376, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.11.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_211idxu", bbox: [238, 376, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.11.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_249wtsp", bbox: [261, 376, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.11.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_250fbih", bbox: [282, 376, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.11.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_157psbb", bbox: [304, 371, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.12.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_25axud", bbox: [18, 394, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.12.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_55tyhl", bbox: [43, 395, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.12.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_85fmxy", bbox: [154, 395, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.12.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_115eliq", bbox: [189, 394, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.12.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_212kxqw", bbox: [238, 394, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.12.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_251vpwn", bbox: [261, 395, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.12.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_252zaxq", bbox: [282, 395, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.12.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_158dpbi", bbox: [304, 391, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.13.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_26uvrx", bbox: [18, 413, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.13.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_56dyov", bbox: [43, 414, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.13.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_86wvqg", bbox: [154, 415, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.13.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_116gszg", bbox: [189, 414, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.13.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_213hrfj", bbox: [238, 414, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.13.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_253kxuo", bbox: [260, 414, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.13.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_254xlnn", bbox: [282, 414, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.13.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_159fxjb", bbox: [304, 411, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.14.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_27zkui", bbox: [18, 433, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.14.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_57az", bbox: [43, 434, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.14.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_87qlfe", bbox: [154, 433, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.14.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_117naa", bbox: [188, 434, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.14.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_214uaby", bbox: [238, 434, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.14.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_255hqah", bbox: [260, 434, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.14.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_256qzaj", bbox: [282, 434, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.14.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_160acpp", bbox: [304, 429, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.15.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_28fqcc", bbox: [18, 452, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.15.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_58lhlw", bbox: [43, 453, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.15.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_88bqtz", bbox: [154, 453, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.15.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_118iyuj", bbox: [189, 453, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.15.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_215nvga", bbox: [238, 453, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.15.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_257recl", bbox: [260, 453, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.15.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_258rvxv", bbox: [282, 453, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.15.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_161knld", bbox: [304, 449, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.16.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_29ynli", bbox: [18, 472, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.16.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_59zkun", bbox: [43, 473, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.16.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_89zgki", bbox: [154, 472, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.16.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_119sylm", bbox: [189, 472, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.16.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_216sflj", bbox: [238, 472, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.16.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_259asnn", bbox: [261, 473, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.16.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_260kfyt", bbox: [282, 473, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.16.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_162egii", bbox: [304, 468, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.17.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_30lggh", bbox: [18, 491, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.17.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_60frax", bbox: [42, 492, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.17.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_90bcru", bbox: [154, 492, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.17.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_120kylu", bbox: [189, 492, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.17.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_217xnpl", bbox: [238, 492, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.17.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_261rbli", bbox: [261, 492, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.17.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_262kbdk", bbox: [283, 492, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.17.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_163mejc", bbox: [304, 487, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.18.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_31vftj", bbox: [18, 510, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.18.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_61ifwk", bbox: [43, 511, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.18.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_91ueqo", bbox: [154, 511, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.18.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_121xftl", bbox: [189, 511, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.18.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_218xswa", bbox: [239, 511, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.18.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_263rohu", bbox: [261, 512, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.18.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_264ixpu", bbox: [282, 512, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.18.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_164tukw", bbox: [304, 506, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.19.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_32iajp", bbox: [18, 530, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.19.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_62cjb", bbox: [43, 530, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.19.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_92qtjt", bbox: [154, 531, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.19.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_122rcuw", bbox: [188, 531, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.19.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_219sbrh", bbox: [239, 531, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.19.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_265jiio", bbox: [260, 531, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.19.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_266bmdh", bbox: [282, 531, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.19.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_165msvb", bbox: [304, 527, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.20.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_33oqjh", bbox: [18, 550, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.20.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_63mpht", bbox: [42, 550, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.20.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_93mfua", bbox: [154, 550, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.20.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_123jccr", bbox: [189, 550, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.20.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_220uytg", bbox: [238, 550, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.20.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_267hhek", bbox: [261, 550, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.20.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_268etha", bbox: [282, 550, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.20.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_166qtan", bbox: [304, 546, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.21.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_34", bbox: [18, 569, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.21.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_64khyb", bbox: [43, 570, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.21.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_94nkct", bbox: [154, 569, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.21.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_124kjej", bbox: [189, 570, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.21.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_221cayt", bbox: [238, 570, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.21.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_269qdbq", bbox: [260, 570, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.21.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_270nklc", bbox: [282, 570, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.21.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_167emfw", bbox: [304, 565, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.22.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_35glgy", bbox: [18, 588, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.22.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_65aghz", bbox: [43, 589, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.22.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_95eeee", bbox: [154, 590, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.22.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_125vgqw", bbox: [189, 589, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.22.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_222vvyb", bbox: [238, 589, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.22.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_271dhli", bbox: [260, 589, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.22.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_272smlb", bbox: [282, 589, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.22.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_168rezw", bbox: [304, 584, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.23.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_36ptrr", bbox: [18, 608, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.23.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_66gxsc", bbox: [43, 609, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.23.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_96blgv", bbox: [154, 609, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.23.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_126mzog", bbox: [189, 608, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.23.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_223rbt", bbox: [238, 608, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.23.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_273rcde", bbox: [261, 608, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.23.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_274licl", bbox: [282, 609, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.23.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_169tapy", bbox: [304, 604, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.24.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_37njmt", bbox: [18, 628, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.24.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_67zjbl", bbox: [43, 628, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.24.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_97eylx", bbox: [155, 628, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.24.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_127nfyy", bbox: [188, 628, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.24.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_224duwj", bbox: [238, 628, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.24.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_275dkqa", bbox: [261, 628, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.24.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_276iltg", bbox: [283, 628, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.24.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_170gimo", bbox: [304, 623, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.25.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_38okci", bbox: [18, 647, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.25.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_68hlsp", bbox: [43, 648, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.25.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_98raca", bbox: [154, 647, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.25.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_128gslh", bbox: [189, 647, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.25.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_225fhjp", bbox: [238, 648, 8, 8], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.25.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_277rifw", bbox: [261, 648, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.25.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_278nmfz", bbox: [282, 647, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.25.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_171dcrs", bbox: [304, 643, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.26.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_39knfj", bbox: [18, 667, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.26.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_69mojf", bbox: [42, 667, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.26.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_99awwt", bbox: [154, 667, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.26.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_129lsar", bbox: [188, 667, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.26.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_226spen", bbox: [238, 667, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.26.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_279cxmp", bbox: [261, 667, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.26.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_280gvpz", bbox: [282, 667, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.26.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_172xygk", bbox: [304, 662, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.27.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_40mnvz", bbox: [18, 685, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.27.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_70ewps", bbox: [43, 686, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.27.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_100saof", bbox: [154, 686, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.27.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_130tloi", bbox: [189, 686, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.27.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_227ofvc", bbox: [238, 686, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.27.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_281oqlo", bbox: [261, 686, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.27.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_282gib", bbox: [282, 686, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.27.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_173kfmd", bbox: [304, 682, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.28.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_41jlif", bbox: [18, 705, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.28.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_71uycl", bbox: [43, 706, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.28.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_101pszc", bbox: [154, 706, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.28.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_131vved", bbox: [188, 705, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.28.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_228nmvb", bbox: [239, 706, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.28.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_283qkax", bbox: [261, 706, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.28.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_284edng", bbox: [282, 706, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.28.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_174svfq", bbox: [304, 701, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.29.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_42npuu", bbox: [18, 725, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.29.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_72sqwm", bbox: [43, 725, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.29.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_102yowc", bbox: [154, 726, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.29.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_132bwrj", bbox: [188, 725, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.29.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_229xgaf", bbox: [238, 725, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.29.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_285suul", bbox: [261, 725, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.29.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_286ckxt", bbox: [282, 726, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.29.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_175gwty", bbox: [304, 721, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.30.level", label: "Nivel", type: "text", multiline: false, pdfId: "text_43zlf", bbox: [18, 745, 19, 15], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.30.name", label: "Nombre", type: "text", multiline: false, pdfId: "text_73gfpt", bbox: [42, 744, 107, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.30.casting_time", label: "Tiempo de lanzamiento", type: "text", multiline: false, pdfId: "text_103rtud", bbox: [154, 745, 31, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.30.range", label: "Alcance", type: "text", multiline: false, pdfId: "text_133rwaf", bbox: [189, 744, 41, 12], page: 2, section: "cantrips_and_spells" },
  { key: "cantrips_and_spells.30.concentration", label: "C", type: "checkbox", multiline: false, pdfId: "checkbox_230fcjc", bbox: [239, 745, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.30.ritual", label: "R", type: "checkbox", multiline: false, pdfId: "checkbox_287mqyz", bbox: [260, 745, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.30.material", label: "M", type: "checkbox", multiline: false, pdfId: "checkbox_288zcqm", bbox: [282, 745, 9, 9], page: 2, section: "cantrips_and_spells", shape: "diamond" },
  { key: "cantrips_and_spells.30.notes", label: "Notas", type: "text", multiline: false, pdfId: "textarea_176rasf", bbox: [304, 740, 91, 16], page: 2, section: "cantrips_and_spells" },
  { key: "appearance", label: "Aspecto", type: "text", multiline: true, pdfId: "textarea_143pwzm", bbox: [410, 32, 180, 69], page: 2, section: "appearance" },
  { key: "backstory_personality", label: "Historia y personalidad", type: "text", multiline: true, pdfId: "textarea_144epju", bbox: [410, 137, 180, 137], page: 2, section: "backstory_personality" },
  { key: "alignment", label: "Alineamiento", type: "text", multiline: false, pdfId: "text_139axaw", bbox: [412, 290, 174, 12], page: 2, section: "backstory_personality" },
  { key: "languages", label: "Idiomas", type: "text", multiline: true, pdfId: "textarea_145otkp", bbox: [410, 340, 180, 36], page: 2, section: "languages" },
  { key: "equipment", label: "Equipo", type: "text", multiline: true, pdfId: "textarea_146iitz", bbox: [411, 408, 180, 174], page: 2, section: "equipment" },
  { key: "attunement_1_active", label: "Sintonización 1", type: "checkbox", multiline: false, pdfId: "checkbox_289zhlc", bbox: [419, 599, 9, 9], page: 2, section: "equipment", shape: "diamond" },
  { key: "attunement_1", label: "Objeto sintonizado 1", type: "text", multiline: false, pdfId: "text_140inuv", bbox: [430, 598, 154, 12], page: 2, section: "equipment" },
  { key: "attunement_2_active", label: "Sintonización 2", type: "checkbox", multiline: false, pdfId: "checkbox_290ddxo", bbox: [419, 619, 9, 9], page: 2, section: "equipment", shape: "diamond" },
  { key: "attunement_2", label: "Objeto sintonizado 2", type: "text", multiline: false, pdfId: "text_141foyp", bbox: [430, 616, 154, 12], page: 2, section: "equipment" },
  { key: "attunement_3_active", label: "Sintonización 3", type: "checkbox", multiline: false, pdfId: "checkbox_291ykcc", bbox: [419, 639, 9, 9], page: 2, section: "equipment", shape: "diamond" },
  { key: "attunement_3", label: "Objeto sintonizado 3", type: "text", multiline: false, pdfId: "text_142wuva", bbox: [430, 636, 154, 12], page: 2, section: "equipment" },
  { key: "cp", label: "PC (cobre)", type: "text", multiline: false, pdfId: "text_134pfgd", bbox: [415, 708, 27, 12], page: 2, section: "coins" },
  { key: "sp", label: "PP (plata)", type: "text", multiline: false, pdfId: "text_135uiaj", bbox: [450, 708, 27, 12], page: 2, section: "coins" },
  { key: "ep", label: "PE (electro)", type: "text", multiline: false, pdfId: "text_136upbh", bbox: [486, 708, 27, 12], page: 2, section: "coins" },
  { key: "gp", label: "PO (oro)", type: "text", multiline: false, pdfId: "text_137zvqn", bbox: [521, 708, 27, 12], page: 2, section: "coins" },
  { key: "pp", label: "PPT (platino)", type: "text", multiline: false, pdfId: "text_138inws", bbox: [556, 708, 27, 12], page: 2, section: "coins" },
];

export const FIELDS_BY_KEY: Readonly<Record<FieldKey, Field & { key: FieldKey }>> =
  Object.fromEntries(FIELDS.map((f) => [f.key, f])) as Record<FieldKey, Field & { key: FieldKey }>;

/** Nombre accesible único de cada campo (aria-label). En tablas: "Armas, fila 3, Daño y tipo". */
export const ACCESSIBLE_NAME: Readonly<Record<FieldKey, string>> = {
  "name": "Nombre del personaje",
  "background": "Trasfondo",
  "class": "Clase",
  "species": "Especie",
  "subclass": "Subclase",
  "level": "Nivel",
  "xp": "PX",
  "ac": "Clase de armadura",
  "hp_current": "Actuales",
  "hp_temp": "Temp",
  "hp_max": "Puntos de golpe: Máx.",
  "hit_dice_spent": "Gastados",
  "hit_dice_max": "Dados de golpe: Máx.",
  "death_success_1": "Éxito 1",
  "death_success_2": "Éxito 2",
  "death_success_3": "Éxito 3",
  "death_failure_1": "Fallo 1",
  "death_failure_2": "Fallo 2",
  "death_failure_3": "Fallo 3",
  "proficiency_bonus": "Bonificador por competencia",
  "initiative": "Iniciativa",
  "speed": "Velocidad",
  "size": "Tamaño",
  "passive_perception": "Percepción pasiva",
  "str.mod": "Fuerza: Modificador",
  "str.score": "Fuerza: Puntuación",
  "str.save": "Fuerza: Tirada de salvación",
  "str.save_prof": "Fuerza: Competencia en salvación",
  "str.athletics": "Atletismo",
  "str.athletics_prof": "Competencia en Atletismo",
  "dex.mod": "Destreza: Modificador",
  "dex.score": "Destreza: Puntuación",
  "dex.save": "Destreza: Tirada de salvación",
  "dex.save_prof": "Destreza: Competencia en salvación",
  "dex.acrobatics": "Acrobacias",
  "dex.acrobatics_prof": "Competencia en Acrobacias",
  "dex.sleight_of_hand": "Juego de manos",
  "dex.sleight_of_hand_prof": "Competencia en Juego de manos",
  "dex.stealth": "Sigilo",
  "dex.stealth_prof": "Competencia en Sigilo",
  "con.mod": "Constitución: Modificador",
  "con.score": "Constitución: Puntuación",
  "con.save": "Constitución: Tirada de salvación",
  "con.save_prof": "Constitución: Competencia en salvación",
  "int.mod": "Inteligencia: Modificador",
  "int.score": "Inteligencia: Puntuación",
  "int.save": "Inteligencia: Tirada de salvación",
  "int.save_prof": "Inteligencia: Competencia en salvación",
  "int.arcana": "Conocimiento arcano",
  "int.arcana_prof": "Competencia en Conocimiento arcano",
  "int.history": "Historia",
  "int.history_prof": "Competencia en Historia",
  "int.investigation": "Investigación",
  "int.investigation_prof": "Competencia en Investigación",
  "int.nature": "Naturaleza",
  "int.nature_prof": "Competencia en Naturaleza",
  "int.religion": "Religión",
  "int.religion_prof": "Competencia en Religión",
  "wis.mod": "Sabiduría: Modificador",
  "wis.score": "Sabiduría: Puntuación",
  "wis.save": "Sabiduría: Tirada de salvación",
  "wis.save_prof": "Sabiduría: Competencia en salvación",
  "wis.medicine": "Medicina",
  "wis.medicine_prof": "Competencia en Medicina",
  "wis.perception": "Percepción",
  "wis.perception_prof": "Competencia en Percepción",
  "wis.insight": "Perspicacia",
  "wis.insight_prof": "Competencia en Perspicacia",
  "wis.survival": "Supervivencia",
  "wis.survival_prof": "Competencia en Supervivencia",
  "wis.animal_handling": "Trato con animales",
  "wis.animal_handling_prof": "Competencia en Trato con animales",
  "cha.mod": "Carisma: Modificador",
  "cha.score": "Carisma: Puntuación",
  "cha.save": "Carisma: Tirada de salvación",
  "cha.save_prof": "Carisma: Competencia en salvación",
  "cha.deception": "Engaño",
  "cha.deception_prof": "Competencia en Engaño",
  "cha.performance": "Interpretación",
  "cha.performance_prof": "Competencia en Interpretación",
  "cha.intimidation": "Intimidación",
  "cha.intimidation_prof": "Competencia en Intimidación",
  "cha.persuasion": "Persuasión",
  "cha.persuasion_prof": "Competencia en Persuasión",
  "heroic_inspiration": "Inspiración heroica",
  "weapons_and_cantrips.1.name": "Armas, fila 1, Nombre",
  "weapons_and_cantrips.1.attack_bonus_dc": "Armas, fila 1, Bonif. atq./CD",
  "weapons_and_cantrips.1.damage_type": "Armas, fila 1, Daño y tipo",
  "weapons_and_cantrips.1.notes": "Armas, fila 1, Notas",
  "weapons_and_cantrips.2.name": "Armas, fila 2, Nombre",
  "weapons_and_cantrips.2.attack_bonus_dc": "Armas, fila 2, Bonif. atq./CD",
  "weapons_and_cantrips.2.damage_type": "Armas, fila 2, Daño y tipo",
  "weapons_and_cantrips.2.notes": "Armas, fila 2, Notas",
  "weapons_and_cantrips.3.name": "Armas, fila 3, Nombre",
  "weapons_and_cantrips.3.attack_bonus_dc": "Armas, fila 3, Bonif. atq./CD",
  "weapons_and_cantrips.3.damage_type": "Armas, fila 3, Daño y tipo",
  "weapons_and_cantrips.3.notes": "Armas, fila 3, Notas",
  "weapons_and_cantrips.4.name": "Armas, fila 4, Nombre",
  "weapons_and_cantrips.4.attack_bonus_dc": "Armas, fila 4, Bonif. atq./CD",
  "weapons_and_cantrips.4.damage_type": "Armas, fila 4, Daño y tipo",
  "weapons_and_cantrips.4.notes": "Armas, fila 4, Notas",
  "weapons_and_cantrips.5.name": "Armas, fila 5, Nombre",
  "weapons_and_cantrips.5.attack_bonus_dc": "Armas, fila 5, Bonif. atq./CD",
  "weapons_and_cantrips.5.damage_type": "Armas, fila 5, Daño y tipo",
  "weapons_and_cantrips.5.notes": "Armas, fila 5, Notas",
  "weapons_and_cantrips.6.name": "Armas, fila 6, Nombre",
  "weapons_and_cantrips.6.attack_bonus_dc": "Armas, fila 6, Bonif. atq./CD",
  "weapons_and_cantrips.6.damage_type": "Armas, fila 6, Daño y tipo",
  "weapons_and_cantrips.6.notes": "Armas, fila 6, Notas",
  "class_features_col1": "Columna izquierda",
  "class_features_col2": "Columna derecha",
  "species_traits": "Atributos de especie",
  "feats": "Dotes",
  "armor_light": "Armaduras: Ligeras",
  "armor_medium": "Armaduras: Medias",
  "armor_heavy": "Armaduras: Pesadas",
  "shields": "Armaduras: Escudos",
  "weapons": "Armas",
  "tools": "Herramientas",
  "spellcasting_ability": "Aptitud mágica (atributo)",
  "spellcasting_mod": "Modificador por aptitud mágica",
  "spell_save_dc": "CD de salvación de conjuros",
  "spell_attack_bonus": "Bonificador de ataque de conjuros",
  "slots_1.total": "Nivel 1 total",
  "slots_1.expended_1": "Nivel 1 gastado 1",
  "slots_1.expended_2": "Nivel 1 gastado 2",
  "slots_1.expended_3": "Nivel 1 gastado 3",
  "slots_1.expended_4": "Nivel 1 gastado 4",
  "slots_2.total": "Nivel 2 total",
  "slots_2.expended_1": "Nivel 2 gastado 1",
  "slots_2.expended_2": "Nivel 2 gastado 2",
  "slots_2.expended_3": "Nivel 2 gastado 3",
  "slots_3.total": "Nivel 3 total",
  "slots_3.expended_1": "Nivel 3 gastado 1",
  "slots_3.expended_2": "Nivel 3 gastado 2",
  "slots_3.expended_3": "Nivel 3 gastado 3",
  "slots_4.total": "Nivel 4 total",
  "slots_4.expended_1": "Nivel 4 gastado 1",
  "slots_4.expended_2": "Nivel 4 gastado 2",
  "slots_4.expended_3": "Nivel 4 gastado 3",
  "slots_5.total": "Nivel 5 total",
  "slots_5.expended_1": "Nivel 5 gastado 1",
  "slots_5.expended_2": "Nivel 5 gastado 2",
  "slots_5.expended_3": "Nivel 5 gastado 3",
  "slots_6.total": "Nivel 6 total",
  "slots_6.expended_1": "Nivel 6 gastado 1",
  "slots_6.expended_2": "Nivel 6 gastado 2",
  "slots_7.total": "Nivel 7 total",
  "slots_7.expended_1": "Nivel 7 gastado 1",
  "slots_7.expended_2": "Nivel 7 gastado 2",
  "slots_8.total": "Nivel 8 total",
  "slots_8.expended_1": "Nivel 8 gastado 1",
  "slots_9.total": "Nivel 9 total",
  "slots_9.expended_1": "Nivel 9 gastado 1",
  "cantrips_and_spells.1.level": "Conjuros, fila 1, Nivel",
  "cantrips_and_spells.1.name": "Conjuros, fila 1, Nombre",
  "cantrips_and_spells.1.casting_time": "Conjuros, fila 1, Tiempo de lanzamiento",
  "cantrips_and_spells.1.range": "Conjuros, fila 1, Alcance",
  "cantrips_and_spells.1.concentration": "Conjuros, fila 1, Concentración (C)",
  "cantrips_and_spells.1.ritual": "Conjuros, fila 1, Ritual (R)",
  "cantrips_and_spells.1.material": "Conjuros, fila 1, Material necesario (M)",
  "cantrips_and_spells.1.notes": "Conjuros, fila 1, Notas",
  "cantrips_and_spells.2.level": "Conjuros, fila 2, Nivel",
  "cantrips_and_spells.2.name": "Conjuros, fila 2, Nombre",
  "cantrips_and_spells.2.casting_time": "Conjuros, fila 2, Tiempo de lanzamiento",
  "cantrips_and_spells.2.range": "Conjuros, fila 2, Alcance",
  "cantrips_and_spells.2.concentration": "Conjuros, fila 2, Concentración (C)",
  "cantrips_and_spells.2.ritual": "Conjuros, fila 2, Ritual (R)",
  "cantrips_and_spells.2.material": "Conjuros, fila 2, Material necesario (M)",
  "cantrips_and_spells.2.notes": "Conjuros, fila 2, Notas",
  "cantrips_and_spells.3.level": "Conjuros, fila 3, Nivel",
  "cantrips_and_spells.3.name": "Conjuros, fila 3, Nombre",
  "cantrips_and_spells.3.casting_time": "Conjuros, fila 3, Tiempo de lanzamiento",
  "cantrips_and_spells.3.range": "Conjuros, fila 3, Alcance",
  "cantrips_and_spells.3.concentration": "Conjuros, fila 3, Concentración (C)",
  "cantrips_and_spells.3.ritual": "Conjuros, fila 3, Ritual (R)",
  "cantrips_and_spells.3.material": "Conjuros, fila 3, Material necesario (M)",
  "cantrips_and_spells.3.notes": "Conjuros, fila 3, Notas",
  "cantrips_and_spells.4.level": "Conjuros, fila 4, Nivel",
  "cantrips_and_spells.4.name": "Conjuros, fila 4, Nombre",
  "cantrips_and_spells.4.casting_time": "Conjuros, fila 4, Tiempo de lanzamiento",
  "cantrips_and_spells.4.range": "Conjuros, fila 4, Alcance",
  "cantrips_and_spells.4.concentration": "Conjuros, fila 4, Concentración (C)",
  "cantrips_and_spells.4.ritual": "Conjuros, fila 4, Ritual (R)",
  "cantrips_and_spells.4.material": "Conjuros, fila 4, Material necesario (M)",
  "cantrips_and_spells.4.notes": "Conjuros, fila 4, Notas",
  "cantrips_and_spells.5.level": "Conjuros, fila 5, Nivel",
  "cantrips_and_spells.5.name": "Conjuros, fila 5, Nombre",
  "cantrips_and_spells.5.casting_time": "Conjuros, fila 5, Tiempo de lanzamiento",
  "cantrips_and_spells.5.range": "Conjuros, fila 5, Alcance",
  "cantrips_and_spells.5.concentration": "Conjuros, fila 5, Concentración (C)",
  "cantrips_and_spells.5.ritual": "Conjuros, fila 5, Ritual (R)",
  "cantrips_and_spells.5.material": "Conjuros, fila 5, Material necesario (M)",
  "cantrips_and_spells.5.notes": "Conjuros, fila 5, Notas",
  "cantrips_and_spells.6.level": "Conjuros, fila 6, Nivel",
  "cantrips_and_spells.6.name": "Conjuros, fila 6, Nombre",
  "cantrips_and_spells.6.casting_time": "Conjuros, fila 6, Tiempo de lanzamiento",
  "cantrips_and_spells.6.range": "Conjuros, fila 6, Alcance",
  "cantrips_and_spells.6.concentration": "Conjuros, fila 6, Concentración (C)",
  "cantrips_and_spells.6.ritual": "Conjuros, fila 6, Ritual (R)",
  "cantrips_and_spells.6.material": "Conjuros, fila 6, Material necesario (M)",
  "cantrips_and_spells.6.notes": "Conjuros, fila 6, Notas",
  "cantrips_and_spells.7.level": "Conjuros, fila 7, Nivel",
  "cantrips_and_spells.7.name": "Conjuros, fila 7, Nombre",
  "cantrips_and_spells.7.casting_time": "Conjuros, fila 7, Tiempo de lanzamiento",
  "cantrips_and_spells.7.range": "Conjuros, fila 7, Alcance",
  "cantrips_and_spells.7.concentration": "Conjuros, fila 7, Concentración (C)",
  "cantrips_and_spells.7.ritual": "Conjuros, fila 7, Ritual (R)",
  "cantrips_and_spells.7.material": "Conjuros, fila 7, Material necesario (M)",
  "cantrips_and_spells.7.notes": "Conjuros, fila 7, Notas",
  "cantrips_and_spells.8.level": "Conjuros, fila 8, Nivel",
  "cantrips_and_spells.8.name": "Conjuros, fila 8, Nombre",
  "cantrips_and_spells.8.casting_time": "Conjuros, fila 8, Tiempo de lanzamiento",
  "cantrips_and_spells.8.range": "Conjuros, fila 8, Alcance",
  "cantrips_and_spells.8.concentration": "Conjuros, fila 8, Concentración (C)",
  "cantrips_and_spells.8.ritual": "Conjuros, fila 8, Ritual (R)",
  "cantrips_and_spells.8.material": "Conjuros, fila 8, Material necesario (M)",
  "cantrips_and_spells.8.notes": "Conjuros, fila 8, Notas",
  "cantrips_and_spells.9.level": "Conjuros, fila 9, Nivel",
  "cantrips_and_spells.9.name": "Conjuros, fila 9, Nombre",
  "cantrips_and_spells.9.casting_time": "Conjuros, fila 9, Tiempo de lanzamiento",
  "cantrips_and_spells.9.range": "Conjuros, fila 9, Alcance",
  "cantrips_and_spells.9.concentration": "Conjuros, fila 9, Concentración (C)",
  "cantrips_and_spells.9.ritual": "Conjuros, fila 9, Ritual (R)",
  "cantrips_and_spells.9.material": "Conjuros, fila 9, Material necesario (M)",
  "cantrips_and_spells.9.notes": "Conjuros, fila 9, Notas",
  "cantrips_and_spells.10.level": "Conjuros, fila 10, Nivel",
  "cantrips_and_spells.10.name": "Conjuros, fila 10, Nombre",
  "cantrips_and_spells.10.casting_time": "Conjuros, fila 10, Tiempo de lanzamiento",
  "cantrips_and_spells.10.range": "Conjuros, fila 10, Alcance",
  "cantrips_and_spells.10.concentration": "Conjuros, fila 10, Concentración (C)",
  "cantrips_and_spells.10.ritual": "Conjuros, fila 10, Ritual (R)",
  "cantrips_and_spells.10.material": "Conjuros, fila 10, Material necesario (M)",
  "cantrips_and_spells.10.notes": "Conjuros, fila 10, Notas",
  "cantrips_and_spells.11.level": "Conjuros, fila 11, Nivel",
  "cantrips_and_spells.11.name": "Conjuros, fila 11, Nombre",
  "cantrips_and_spells.11.casting_time": "Conjuros, fila 11, Tiempo de lanzamiento",
  "cantrips_and_spells.11.range": "Conjuros, fila 11, Alcance",
  "cantrips_and_spells.11.concentration": "Conjuros, fila 11, Concentración (C)",
  "cantrips_and_spells.11.ritual": "Conjuros, fila 11, Ritual (R)",
  "cantrips_and_spells.11.material": "Conjuros, fila 11, Material necesario (M)",
  "cantrips_and_spells.11.notes": "Conjuros, fila 11, Notas",
  "cantrips_and_spells.12.level": "Conjuros, fila 12, Nivel",
  "cantrips_and_spells.12.name": "Conjuros, fila 12, Nombre",
  "cantrips_and_spells.12.casting_time": "Conjuros, fila 12, Tiempo de lanzamiento",
  "cantrips_and_spells.12.range": "Conjuros, fila 12, Alcance",
  "cantrips_and_spells.12.concentration": "Conjuros, fila 12, Concentración (C)",
  "cantrips_and_spells.12.ritual": "Conjuros, fila 12, Ritual (R)",
  "cantrips_and_spells.12.material": "Conjuros, fila 12, Material necesario (M)",
  "cantrips_and_spells.12.notes": "Conjuros, fila 12, Notas",
  "cantrips_and_spells.13.level": "Conjuros, fila 13, Nivel",
  "cantrips_and_spells.13.name": "Conjuros, fila 13, Nombre",
  "cantrips_and_spells.13.casting_time": "Conjuros, fila 13, Tiempo de lanzamiento",
  "cantrips_and_spells.13.range": "Conjuros, fila 13, Alcance",
  "cantrips_and_spells.13.concentration": "Conjuros, fila 13, Concentración (C)",
  "cantrips_and_spells.13.ritual": "Conjuros, fila 13, Ritual (R)",
  "cantrips_and_spells.13.material": "Conjuros, fila 13, Material necesario (M)",
  "cantrips_and_spells.13.notes": "Conjuros, fila 13, Notas",
  "cantrips_and_spells.14.level": "Conjuros, fila 14, Nivel",
  "cantrips_and_spells.14.name": "Conjuros, fila 14, Nombre",
  "cantrips_and_spells.14.casting_time": "Conjuros, fila 14, Tiempo de lanzamiento",
  "cantrips_and_spells.14.range": "Conjuros, fila 14, Alcance",
  "cantrips_and_spells.14.concentration": "Conjuros, fila 14, Concentración (C)",
  "cantrips_and_spells.14.ritual": "Conjuros, fila 14, Ritual (R)",
  "cantrips_and_spells.14.material": "Conjuros, fila 14, Material necesario (M)",
  "cantrips_and_spells.14.notes": "Conjuros, fila 14, Notas",
  "cantrips_and_spells.15.level": "Conjuros, fila 15, Nivel",
  "cantrips_and_spells.15.name": "Conjuros, fila 15, Nombre",
  "cantrips_and_spells.15.casting_time": "Conjuros, fila 15, Tiempo de lanzamiento",
  "cantrips_and_spells.15.range": "Conjuros, fila 15, Alcance",
  "cantrips_and_spells.15.concentration": "Conjuros, fila 15, Concentración (C)",
  "cantrips_and_spells.15.ritual": "Conjuros, fila 15, Ritual (R)",
  "cantrips_and_spells.15.material": "Conjuros, fila 15, Material necesario (M)",
  "cantrips_and_spells.15.notes": "Conjuros, fila 15, Notas",
  "cantrips_and_spells.16.level": "Conjuros, fila 16, Nivel",
  "cantrips_and_spells.16.name": "Conjuros, fila 16, Nombre",
  "cantrips_and_spells.16.casting_time": "Conjuros, fila 16, Tiempo de lanzamiento",
  "cantrips_and_spells.16.range": "Conjuros, fila 16, Alcance",
  "cantrips_and_spells.16.concentration": "Conjuros, fila 16, Concentración (C)",
  "cantrips_and_spells.16.ritual": "Conjuros, fila 16, Ritual (R)",
  "cantrips_and_spells.16.material": "Conjuros, fila 16, Material necesario (M)",
  "cantrips_and_spells.16.notes": "Conjuros, fila 16, Notas",
  "cantrips_and_spells.17.level": "Conjuros, fila 17, Nivel",
  "cantrips_and_spells.17.name": "Conjuros, fila 17, Nombre",
  "cantrips_and_spells.17.casting_time": "Conjuros, fila 17, Tiempo de lanzamiento",
  "cantrips_and_spells.17.range": "Conjuros, fila 17, Alcance",
  "cantrips_and_spells.17.concentration": "Conjuros, fila 17, Concentración (C)",
  "cantrips_and_spells.17.ritual": "Conjuros, fila 17, Ritual (R)",
  "cantrips_and_spells.17.material": "Conjuros, fila 17, Material necesario (M)",
  "cantrips_and_spells.17.notes": "Conjuros, fila 17, Notas",
  "cantrips_and_spells.18.level": "Conjuros, fila 18, Nivel",
  "cantrips_and_spells.18.name": "Conjuros, fila 18, Nombre",
  "cantrips_and_spells.18.casting_time": "Conjuros, fila 18, Tiempo de lanzamiento",
  "cantrips_and_spells.18.range": "Conjuros, fila 18, Alcance",
  "cantrips_and_spells.18.concentration": "Conjuros, fila 18, Concentración (C)",
  "cantrips_and_spells.18.ritual": "Conjuros, fila 18, Ritual (R)",
  "cantrips_and_spells.18.material": "Conjuros, fila 18, Material necesario (M)",
  "cantrips_and_spells.18.notes": "Conjuros, fila 18, Notas",
  "cantrips_and_spells.19.level": "Conjuros, fila 19, Nivel",
  "cantrips_and_spells.19.name": "Conjuros, fila 19, Nombre",
  "cantrips_and_spells.19.casting_time": "Conjuros, fila 19, Tiempo de lanzamiento",
  "cantrips_and_spells.19.range": "Conjuros, fila 19, Alcance",
  "cantrips_and_spells.19.concentration": "Conjuros, fila 19, Concentración (C)",
  "cantrips_and_spells.19.ritual": "Conjuros, fila 19, Ritual (R)",
  "cantrips_and_spells.19.material": "Conjuros, fila 19, Material necesario (M)",
  "cantrips_and_spells.19.notes": "Conjuros, fila 19, Notas",
  "cantrips_and_spells.20.level": "Conjuros, fila 20, Nivel",
  "cantrips_and_spells.20.name": "Conjuros, fila 20, Nombre",
  "cantrips_and_spells.20.casting_time": "Conjuros, fila 20, Tiempo de lanzamiento",
  "cantrips_and_spells.20.range": "Conjuros, fila 20, Alcance",
  "cantrips_and_spells.20.concentration": "Conjuros, fila 20, Concentración (C)",
  "cantrips_and_spells.20.ritual": "Conjuros, fila 20, Ritual (R)",
  "cantrips_and_spells.20.material": "Conjuros, fila 20, Material necesario (M)",
  "cantrips_and_spells.20.notes": "Conjuros, fila 20, Notas",
  "cantrips_and_spells.21.level": "Conjuros, fila 21, Nivel",
  "cantrips_and_spells.21.name": "Conjuros, fila 21, Nombre",
  "cantrips_and_spells.21.casting_time": "Conjuros, fila 21, Tiempo de lanzamiento",
  "cantrips_and_spells.21.range": "Conjuros, fila 21, Alcance",
  "cantrips_and_spells.21.concentration": "Conjuros, fila 21, Concentración (C)",
  "cantrips_and_spells.21.ritual": "Conjuros, fila 21, Ritual (R)",
  "cantrips_and_spells.21.material": "Conjuros, fila 21, Material necesario (M)",
  "cantrips_and_spells.21.notes": "Conjuros, fila 21, Notas",
  "cantrips_and_spells.22.level": "Conjuros, fila 22, Nivel",
  "cantrips_and_spells.22.name": "Conjuros, fila 22, Nombre",
  "cantrips_and_spells.22.casting_time": "Conjuros, fila 22, Tiempo de lanzamiento",
  "cantrips_and_spells.22.range": "Conjuros, fila 22, Alcance",
  "cantrips_and_spells.22.concentration": "Conjuros, fila 22, Concentración (C)",
  "cantrips_and_spells.22.ritual": "Conjuros, fila 22, Ritual (R)",
  "cantrips_and_spells.22.material": "Conjuros, fila 22, Material necesario (M)",
  "cantrips_and_spells.22.notes": "Conjuros, fila 22, Notas",
  "cantrips_and_spells.23.level": "Conjuros, fila 23, Nivel",
  "cantrips_and_spells.23.name": "Conjuros, fila 23, Nombre",
  "cantrips_and_spells.23.casting_time": "Conjuros, fila 23, Tiempo de lanzamiento",
  "cantrips_and_spells.23.range": "Conjuros, fila 23, Alcance",
  "cantrips_and_spells.23.concentration": "Conjuros, fila 23, Concentración (C)",
  "cantrips_and_spells.23.ritual": "Conjuros, fila 23, Ritual (R)",
  "cantrips_and_spells.23.material": "Conjuros, fila 23, Material necesario (M)",
  "cantrips_and_spells.23.notes": "Conjuros, fila 23, Notas",
  "cantrips_and_spells.24.level": "Conjuros, fila 24, Nivel",
  "cantrips_and_spells.24.name": "Conjuros, fila 24, Nombre",
  "cantrips_and_spells.24.casting_time": "Conjuros, fila 24, Tiempo de lanzamiento",
  "cantrips_and_spells.24.range": "Conjuros, fila 24, Alcance",
  "cantrips_and_spells.24.concentration": "Conjuros, fila 24, Concentración (C)",
  "cantrips_and_spells.24.ritual": "Conjuros, fila 24, Ritual (R)",
  "cantrips_and_spells.24.material": "Conjuros, fila 24, Material necesario (M)",
  "cantrips_and_spells.24.notes": "Conjuros, fila 24, Notas",
  "cantrips_and_spells.25.level": "Conjuros, fila 25, Nivel",
  "cantrips_and_spells.25.name": "Conjuros, fila 25, Nombre",
  "cantrips_and_spells.25.casting_time": "Conjuros, fila 25, Tiempo de lanzamiento",
  "cantrips_and_spells.25.range": "Conjuros, fila 25, Alcance",
  "cantrips_and_spells.25.concentration": "Conjuros, fila 25, Concentración (C)",
  "cantrips_and_spells.25.ritual": "Conjuros, fila 25, Ritual (R)",
  "cantrips_and_spells.25.material": "Conjuros, fila 25, Material necesario (M)",
  "cantrips_and_spells.25.notes": "Conjuros, fila 25, Notas",
  "cantrips_and_spells.26.level": "Conjuros, fila 26, Nivel",
  "cantrips_and_spells.26.name": "Conjuros, fila 26, Nombre",
  "cantrips_and_spells.26.casting_time": "Conjuros, fila 26, Tiempo de lanzamiento",
  "cantrips_and_spells.26.range": "Conjuros, fila 26, Alcance",
  "cantrips_and_spells.26.concentration": "Conjuros, fila 26, Concentración (C)",
  "cantrips_and_spells.26.ritual": "Conjuros, fila 26, Ritual (R)",
  "cantrips_and_spells.26.material": "Conjuros, fila 26, Material necesario (M)",
  "cantrips_and_spells.26.notes": "Conjuros, fila 26, Notas",
  "cantrips_and_spells.27.level": "Conjuros, fila 27, Nivel",
  "cantrips_and_spells.27.name": "Conjuros, fila 27, Nombre",
  "cantrips_and_spells.27.casting_time": "Conjuros, fila 27, Tiempo de lanzamiento",
  "cantrips_and_spells.27.range": "Conjuros, fila 27, Alcance",
  "cantrips_and_spells.27.concentration": "Conjuros, fila 27, Concentración (C)",
  "cantrips_and_spells.27.ritual": "Conjuros, fila 27, Ritual (R)",
  "cantrips_and_spells.27.material": "Conjuros, fila 27, Material necesario (M)",
  "cantrips_and_spells.27.notes": "Conjuros, fila 27, Notas",
  "cantrips_and_spells.28.level": "Conjuros, fila 28, Nivel",
  "cantrips_and_spells.28.name": "Conjuros, fila 28, Nombre",
  "cantrips_and_spells.28.casting_time": "Conjuros, fila 28, Tiempo de lanzamiento",
  "cantrips_and_spells.28.range": "Conjuros, fila 28, Alcance",
  "cantrips_and_spells.28.concentration": "Conjuros, fila 28, Concentración (C)",
  "cantrips_and_spells.28.ritual": "Conjuros, fila 28, Ritual (R)",
  "cantrips_and_spells.28.material": "Conjuros, fila 28, Material necesario (M)",
  "cantrips_and_spells.28.notes": "Conjuros, fila 28, Notas",
  "cantrips_and_spells.29.level": "Conjuros, fila 29, Nivel",
  "cantrips_and_spells.29.name": "Conjuros, fila 29, Nombre",
  "cantrips_and_spells.29.casting_time": "Conjuros, fila 29, Tiempo de lanzamiento",
  "cantrips_and_spells.29.range": "Conjuros, fila 29, Alcance",
  "cantrips_and_spells.29.concentration": "Conjuros, fila 29, Concentración (C)",
  "cantrips_and_spells.29.ritual": "Conjuros, fila 29, Ritual (R)",
  "cantrips_and_spells.29.material": "Conjuros, fila 29, Material necesario (M)",
  "cantrips_and_spells.29.notes": "Conjuros, fila 29, Notas",
  "cantrips_and_spells.30.level": "Conjuros, fila 30, Nivel",
  "cantrips_and_spells.30.name": "Conjuros, fila 30, Nombre",
  "cantrips_and_spells.30.casting_time": "Conjuros, fila 30, Tiempo de lanzamiento",
  "cantrips_and_spells.30.range": "Conjuros, fila 30, Alcance",
  "cantrips_and_spells.30.concentration": "Conjuros, fila 30, Concentración (C)",
  "cantrips_and_spells.30.ritual": "Conjuros, fila 30, Ritual (R)",
  "cantrips_and_spells.30.material": "Conjuros, fila 30, Material necesario (M)",
  "cantrips_and_spells.30.notes": "Conjuros, fila 30, Notas",
  "appearance": "Aspecto",
  "backstory_personality": "Historia y personalidad",
  "alignment": "Alineamiento",
  "languages": "Idiomas",
  "equipment": "Equipo",
  "attunement_1_active": "Sintonización 1",
  "attunement_1": "Objeto sintonizado 1",
  "attunement_2_active": "Sintonización 2",
  "attunement_2": "Objeto sintonizado 2",
  "attunement_3_active": "Sintonización 3",
  "attunement_3": "Objeto sintonizado 3",
  "cp": "PC (cobre)",
  "sp": "PP (plata)",
  "ep": "PE (electro)",
  "gp": "PO (oro)",
  "pp": "PPT (platino)",
};

export interface SectionInfo {
  title: string;
  page: 1 | 2;
  table?: true;
  columns?: readonly string[];
  rows?: number;
}

/** Secciones del mapa, en orden. */
export const SECTIONS: Readonly<Record<string, SectionInfo>> = {
  "identity": {"title":"Identidad","page":1},
  "defense": {"title":"Clase de armadura","page":1},
  "hit_points": {"title":"Puntos de golpe","page":1},
  "hit_dice": {"title":"Dados de golpe","page":1},
  "death_saves": {"title":"T.S. contra muerte","page":1},
  "proficiency_bonus": {"title":"Bonificador por competencia","page":1},
  "quick_stats": {"title":"Stats rápidas","page":1},
  "ability_str": {"title":"Fuerza","page":1},
  "ability_dex": {"title":"Destreza","page":1},
  "ability_con": {"title":"Constitución","page":1},
  "ability_int": {"title":"Inteligencia","page":1},
  "ability_wis": {"title":"Sabiduría","page":1},
  "ability_cha": {"title":"Carisma","page":1},
  "heroic_inspiration": {"title":"Inspiración heroica","page":1},
  "weapons_and_cantrips": {"title":"Armas y trucos de daño","page":1,"table":true,"columns":["Nombre","Bonif. atq./CD","Daño y tipo","Notas"],"rows":6},
  "class_features": {"title":"Rasgos de clase","page":1},
  "species_traits": {"title":"Atributos de especie","page":1},
  "feats": {"title":"Dotes","page":1},
  "equipment_training": {"title":"Entrenamiento y competencias con equipo","page":1},
  "spellcasting": {"title":"Aptitud mágica","page":2},
  "spell_slots": {"title":"Espacios de conjuro","page":2},
  "cantrips_and_spells": {"title":"Trucos y conjuros preparados","page":2,"table":true,"columns":["Nivel","Nombre","Tiempo de lanzamiento","Alcance","Concentración (C)","Ritual (R)","Material necesario (M)","Notas"],"rows":30},
  "appearance": {"title":"Aspecto","page":2},
  "backstory_personality": {"title":"Historia y personalidad","page":2},
  "languages": {"title":"Idiomas","page":2},
  "equipment": {"title":"Equipo","page":2},
  "coins": {"title":"Monedas","page":2},
};
