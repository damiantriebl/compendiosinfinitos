// GENERADO por scripts/gen.mjs — no editar
// Fuente: packages/hoja/fuente/hoja-dnd-2024.map.json
import type { Campo } from "../tipos";

/** Clave de cada uno de los 410 campos de la hoja. */
export type ClaveCampo =
  | "nombre"
  | "trasfondo"
  | "clase"
  | "especie"
  | "subclase"
  | "nivel"
  | "px"
  | "ca"
  | "pg_actuales"
  | "pg_temp"
  | "pg_max"
  | "dg_gastados"
  | "dg_max"
  | "exito_1"
  | "exito_2"
  | "exito_3"
  | "fallo_1"
  | "fallo_2"
  | "fallo_3"
  | "bonif_competencia"
  | "iniciativa"
  | "velocidad"
  | "tamano"
  | "percepcion_pasiva"
  | "fue.mod"
  | "fue.puntuacion"
  | "fue.salvacion"
  | "fue.salvacion_comp"
  | "fue.atletismo"
  | "fue.atletismo_comp"
  | "des.mod"
  | "des.puntuacion"
  | "des.salvacion"
  | "des.salvacion_comp"
  | "des.acrobacias"
  | "des.acrobacias_comp"
  | "des.juego_de_manos"
  | "des.juego_de_manos_comp"
  | "des.sigilo"
  | "des.sigilo_comp"
  | "con.mod"
  | "con.puntuacion"
  | "con.salvacion"
  | "con.salvacion_comp"
  | "int.mod"
  | "int.puntuacion"
  | "int.salvacion"
  | "int.salvacion_comp"
  | "int.conocimiento_arcano"
  | "int.conocimiento_arcano_comp"
  | "int.historia"
  | "int.historia_comp"
  | "int.investigacion"
  | "int.investigacion_comp"
  | "int.naturaleza"
  | "int.naturaleza_comp"
  | "int.religion"
  | "int.religion_comp"
  | "sab.mod"
  | "sab.puntuacion"
  | "sab.salvacion"
  | "sab.salvacion_comp"
  | "sab.medicina"
  | "sab.medicina_comp"
  | "sab.percepcion"
  | "sab.percepcion_comp"
  | "sab.perspicacia"
  | "sab.perspicacia_comp"
  | "sab.supervivencia"
  | "sab.supervivencia_comp"
  | "sab.trato_con_animales"
  | "sab.trato_con_animales_comp"
  | "car.mod"
  | "car.puntuacion"
  | "car.salvacion"
  | "car.salvacion_comp"
  | "car.engano"
  | "car.engano_comp"
  | "car.interpretacion"
  | "car.interpretacion_comp"
  | "car.intimidacion"
  | "car.intimidacion_comp"
  | "car.persuasion"
  | "car.persuasion_comp"
  | "inspiracion_heroica"
  | "armas_y_trucos.1.nombre"
  | "armas_y_trucos.1.bonif_atq_cd"
  | "armas_y_trucos.1.dano_tipo"
  | "armas_y_trucos.1.notas"
  | "armas_y_trucos.2.nombre"
  | "armas_y_trucos.2.bonif_atq_cd"
  | "armas_y_trucos.2.dano_tipo"
  | "armas_y_trucos.2.notas"
  | "armas_y_trucos.3.nombre"
  | "armas_y_trucos.3.bonif_atq_cd"
  | "armas_y_trucos.3.dano_tipo"
  | "armas_y_trucos.3.notas"
  | "armas_y_trucos.4.nombre"
  | "armas_y_trucos.4.bonif_atq_cd"
  | "armas_y_trucos.4.dano_tipo"
  | "armas_y_trucos.4.notas"
  | "armas_y_trucos.5.nombre"
  | "armas_y_trucos.5.bonif_atq_cd"
  | "armas_y_trucos.5.dano_tipo"
  | "armas_y_trucos.5.notas"
  | "armas_y_trucos.6.nombre"
  | "armas_y_trucos.6.bonif_atq_cd"
  | "armas_y_trucos.6.dano_tipo"
  | "armas_y_trucos.6.notas"
  | "rasgos_clase_col1"
  | "rasgos_clase_col2"
  | "atributos_especie"
  | "dotes"
  | "armadura_ligera"
  | "armadura_media"
  | "armadura_pesada"
  | "escudos"
  | "armas"
  | "herramientas"
  | "aptitud_magica"
  | "mod_aptitud_magica"
  | "cd_salvacion_conjuros"
  | "bonif_ataque_conjuros"
  | "nivel_1.total"
  | "nivel_1.gastado_1"
  | "nivel_1.gastado_2"
  | "nivel_1.gastado_3"
  | "nivel_1.gastado_4"
  | "nivel_2.total"
  | "nivel_2.gastado_1"
  | "nivel_2.gastado_2"
  | "nivel_2.gastado_3"
  | "nivel_3.total"
  | "nivel_3.gastado_1"
  | "nivel_3.gastado_2"
  | "nivel_3.gastado_3"
  | "nivel_4.total"
  | "nivel_4.gastado_1"
  | "nivel_4.gastado_2"
  | "nivel_4.gastado_3"
  | "nivel_5.total"
  | "nivel_5.gastado_1"
  | "nivel_5.gastado_2"
  | "nivel_5.gastado_3"
  | "nivel_6.total"
  | "nivel_6.gastado_1"
  | "nivel_6.gastado_2"
  | "nivel_7.total"
  | "nivel_7.gastado_1"
  | "nivel_7.gastado_2"
  | "nivel_8.total"
  | "nivel_8.gastado_1"
  | "nivel_9.total"
  | "nivel_9.gastado_1"
  | "trucos_y_conjuros.1.nivel"
  | "trucos_y_conjuros.1.nombre"
  | "trucos_y_conjuros.1.tiempo_lanzamiento"
  | "trucos_y_conjuros.1.alcance"
  | "trucos_y_conjuros.1.concentracion"
  | "trucos_y_conjuros.1.ritual"
  | "trucos_y_conjuros.1.material"
  | "trucos_y_conjuros.1.notas"
  | "trucos_y_conjuros.2.nivel"
  | "trucos_y_conjuros.2.nombre"
  | "trucos_y_conjuros.2.tiempo_lanzamiento"
  | "trucos_y_conjuros.2.alcance"
  | "trucos_y_conjuros.2.concentracion"
  | "trucos_y_conjuros.2.ritual"
  | "trucos_y_conjuros.2.material"
  | "trucos_y_conjuros.2.notas"
  | "trucos_y_conjuros.3.nivel"
  | "trucos_y_conjuros.3.nombre"
  | "trucos_y_conjuros.3.tiempo_lanzamiento"
  | "trucos_y_conjuros.3.alcance"
  | "trucos_y_conjuros.3.concentracion"
  | "trucos_y_conjuros.3.ritual"
  | "trucos_y_conjuros.3.material"
  | "trucos_y_conjuros.3.notas"
  | "trucos_y_conjuros.4.nivel"
  | "trucos_y_conjuros.4.nombre"
  | "trucos_y_conjuros.4.tiempo_lanzamiento"
  | "trucos_y_conjuros.4.alcance"
  | "trucos_y_conjuros.4.concentracion"
  | "trucos_y_conjuros.4.ritual"
  | "trucos_y_conjuros.4.material"
  | "trucos_y_conjuros.4.notas"
  | "trucos_y_conjuros.5.nivel"
  | "trucos_y_conjuros.5.nombre"
  | "trucos_y_conjuros.5.tiempo_lanzamiento"
  | "trucos_y_conjuros.5.alcance"
  | "trucos_y_conjuros.5.concentracion"
  | "trucos_y_conjuros.5.ritual"
  | "trucos_y_conjuros.5.material"
  | "trucos_y_conjuros.5.notas"
  | "trucos_y_conjuros.6.nivel"
  | "trucos_y_conjuros.6.nombre"
  | "trucos_y_conjuros.6.tiempo_lanzamiento"
  | "trucos_y_conjuros.6.alcance"
  | "trucos_y_conjuros.6.concentracion"
  | "trucos_y_conjuros.6.ritual"
  | "trucos_y_conjuros.6.material"
  | "trucos_y_conjuros.6.notas"
  | "trucos_y_conjuros.7.nivel"
  | "trucos_y_conjuros.7.nombre"
  | "trucos_y_conjuros.7.tiempo_lanzamiento"
  | "trucos_y_conjuros.7.alcance"
  | "trucos_y_conjuros.7.concentracion"
  | "trucos_y_conjuros.7.ritual"
  | "trucos_y_conjuros.7.material"
  | "trucos_y_conjuros.7.notas"
  | "trucos_y_conjuros.8.nivel"
  | "trucos_y_conjuros.8.nombre"
  | "trucos_y_conjuros.8.tiempo_lanzamiento"
  | "trucos_y_conjuros.8.alcance"
  | "trucos_y_conjuros.8.concentracion"
  | "trucos_y_conjuros.8.ritual"
  | "trucos_y_conjuros.8.material"
  | "trucos_y_conjuros.8.notas"
  | "trucos_y_conjuros.9.nivel"
  | "trucos_y_conjuros.9.nombre"
  | "trucos_y_conjuros.9.tiempo_lanzamiento"
  | "trucos_y_conjuros.9.alcance"
  | "trucos_y_conjuros.9.concentracion"
  | "trucos_y_conjuros.9.ritual"
  | "trucos_y_conjuros.9.material"
  | "trucos_y_conjuros.9.notas"
  | "trucos_y_conjuros.10.nivel"
  | "trucos_y_conjuros.10.nombre"
  | "trucos_y_conjuros.10.tiempo_lanzamiento"
  | "trucos_y_conjuros.10.alcance"
  | "trucos_y_conjuros.10.concentracion"
  | "trucos_y_conjuros.10.ritual"
  | "trucos_y_conjuros.10.material"
  | "trucos_y_conjuros.10.notas"
  | "trucos_y_conjuros.11.nivel"
  | "trucos_y_conjuros.11.nombre"
  | "trucos_y_conjuros.11.tiempo_lanzamiento"
  | "trucos_y_conjuros.11.alcance"
  | "trucos_y_conjuros.11.concentracion"
  | "trucos_y_conjuros.11.ritual"
  | "trucos_y_conjuros.11.material"
  | "trucos_y_conjuros.11.notas"
  | "trucos_y_conjuros.12.nivel"
  | "trucos_y_conjuros.12.nombre"
  | "trucos_y_conjuros.12.tiempo_lanzamiento"
  | "trucos_y_conjuros.12.alcance"
  | "trucos_y_conjuros.12.concentracion"
  | "trucos_y_conjuros.12.ritual"
  | "trucos_y_conjuros.12.material"
  | "trucos_y_conjuros.12.notas"
  | "trucos_y_conjuros.13.nivel"
  | "trucos_y_conjuros.13.nombre"
  | "trucos_y_conjuros.13.tiempo_lanzamiento"
  | "trucos_y_conjuros.13.alcance"
  | "trucos_y_conjuros.13.concentracion"
  | "trucos_y_conjuros.13.ritual"
  | "trucos_y_conjuros.13.material"
  | "trucos_y_conjuros.13.notas"
  | "trucos_y_conjuros.14.nivel"
  | "trucos_y_conjuros.14.nombre"
  | "trucos_y_conjuros.14.tiempo_lanzamiento"
  | "trucos_y_conjuros.14.alcance"
  | "trucos_y_conjuros.14.concentracion"
  | "trucos_y_conjuros.14.ritual"
  | "trucos_y_conjuros.14.material"
  | "trucos_y_conjuros.14.notas"
  | "trucos_y_conjuros.15.nivel"
  | "trucos_y_conjuros.15.nombre"
  | "trucos_y_conjuros.15.tiempo_lanzamiento"
  | "trucos_y_conjuros.15.alcance"
  | "trucos_y_conjuros.15.concentracion"
  | "trucos_y_conjuros.15.ritual"
  | "trucos_y_conjuros.15.material"
  | "trucos_y_conjuros.15.notas"
  | "trucos_y_conjuros.16.nivel"
  | "trucos_y_conjuros.16.nombre"
  | "trucos_y_conjuros.16.tiempo_lanzamiento"
  | "trucos_y_conjuros.16.alcance"
  | "trucos_y_conjuros.16.concentracion"
  | "trucos_y_conjuros.16.ritual"
  | "trucos_y_conjuros.16.material"
  | "trucos_y_conjuros.16.notas"
  | "trucos_y_conjuros.17.nivel"
  | "trucos_y_conjuros.17.nombre"
  | "trucos_y_conjuros.17.tiempo_lanzamiento"
  | "trucos_y_conjuros.17.alcance"
  | "trucos_y_conjuros.17.concentracion"
  | "trucos_y_conjuros.17.ritual"
  | "trucos_y_conjuros.17.material"
  | "trucos_y_conjuros.17.notas"
  | "trucos_y_conjuros.18.nivel"
  | "trucos_y_conjuros.18.nombre"
  | "trucos_y_conjuros.18.tiempo_lanzamiento"
  | "trucos_y_conjuros.18.alcance"
  | "trucos_y_conjuros.18.concentracion"
  | "trucos_y_conjuros.18.ritual"
  | "trucos_y_conjuros.18.material"
  | "trucos_y_conjuros.18.notas"
  | "trucos_y_conjuros.19.nivel"
  | "trucos_y_conjuros.19.nombre"
  | "trucos_y_conjuros.19.tiempo_lanzamiento"
  | "trucos_y_conjuros.19.alcance"
  | "trucos_y_conjuros.19.concentracion"
  | "trucos_y_conjuros.19.ritual"
  | "trucos_y_conjuros.19.material"
  | "trucos_y_conjuros.19.notas"
  | "trucos_y_conjuros.20.nivel"
  | "trucos_y_conjuros.20.nombre"
  | "trucos_y_conjuros.20.tiempo_lanzamiento"
  | "trucos_y_conjuros.20.alcance"
  | "trucos_y_conjuros.20.concentracion"
  | "trucos_y_conjuros.20.ritual"
  | "trucos_y_conjuros.20.material"
  | "trucos_y_conjuros.20.notas"
  | "trucos_y_conjuros.21.nivel"
  | "trucos_y_conjuros.21.nombre"
  | "trucos_y_conjuros.21.tiempo_lanzamiento"
  | "trucos_y_conjuros.21.alcance"
  | "trucos_y_conjuros.21.concentracion"
  | "trucos_y_conjuros.21.ritual"
  | "trucos_y_conjuros.21.material"
  | "trucos_y_conjuros.21.notas"
  | "trucos_y_conjuros.22.nivel"
  | "trucos_y_conjuros.22.nombre"
  | "trucos_y_conjuros.22.tiempo_lanzamiento"
  | "trucos_y_conjuros.22.alcance"
  | "trucos_y_conjuros.22.concentracion"
  | "trucos_y_conjuros.22.ritual"
  | "trucos_y_conjuros.22.material"
  | "trucos_y_conjuros.22.notas"
  | "trucos_y_conjuros.23.nivel"
  | "trucos_y_conjuros.23.nombre"
  | "trucos_y_conjuros.23.tiempo_lanzamiento"
  | "trucos_y_conjuros.23.alcance"
  | "trucos_y_conjuros.23.concentracion"
  | "trucos_y_conjuros.23.ritual"
  | "trucos_y_conjuros.23.material"
  | "trucos_y_conjuros.23.notas"
  | "trucos_y_conjuros.24.nivel"
  | "trucos_y_conjuros.24.nombre"
  | "trucos_y_conjuros.24.tiempo_lanzamiento"
  | "trucos_y_conjuros.24.alcance"
  | "trucos_y_conjuros.24.concentracion"
  | "trucos_y_conjuros.24.ritual"
  | "trucos_y_conjuros.24.material"
  | "trucos_y_conjuros.24.notas"
  | "trucos_y_conjuros.25.nivel"
  | "trucos_y_conjuros.25.nombre"
  | "trucos_y_conjuros.25.tiempo_lanzamiento"
  | "trucos_y_conjuros.25.alcance"
  | "trucos_y_conjuros.25.concentracion"
  | "trucos_y_conjuros.25.ritual"
  | "trucos_y_conjuros.25.material"
  | "trucos_y_conjuros.25.notas"
  | "trucos_y_conjuros.26.nivel"
  | "trucos_y_conjuros.26.nombre"
  | "trucos_y_conjuros.26.tiempo_lanzamiento"
  | "trucos_y_conjuros.26.alcance"
  | "trucos_y_conjuros.26.concentracion"
  | "trucos_y_conjuros.26.ritual"
  | "trucos_y_conjuros.26.material"
  | "trucos_y_conjuros.26.notas"
  | "trucos_y_conjuros.27.nivel"
  | "trucos_y_conjuros.27.nombre"
  | "trucos_y_conjuros.27.tiempo_lanzamiento"
  | "trucos_y_conjuros.27.alcance"
  | "trucos_y_conjuros.27.concentracion"
  | "trucos_y_conjuros.27.ritual"
  | "trucos_y_conjuros.27.material"
  | "trucos_y_conjuros.27.notas"
  | "trucos_y_conjuros.28.nivel"
  | "trucos_y_conjuros.28.nombre"
  | "trucos_y_conjuros.28.tiempo_lanzamiento"
  | "trucos_y_conjuros.28.alcance"
  | "trucos_y_conjuros.28.concentracion"
  | "trucos_y_conjuros.28.ritual"
  | "trucos_y_conjuros.28.material"
  | "trucos_y_conjuros.28.notas"
  | "trucos_y_conjuros.29.nivel"
  | "trucos_y_conjuros.29.nombre"
  | "trucos_y_conjuros.29.tiempo_lanzamiento"
  | "trucos_y_conjuros.29.alcance"
  | "trucos_y_conjuros.29.concentracion"
  | "trucos_y_conjuros.29.ritual"
  | "trucos_y_conjuros.29.material"
  | "trucos_y_conjuros.29.notas"
  | "trucos_y_conjuros.30.nivel"
  | "trucos_y_conjuros.30.nombre"
  | "trucos_y_conjuros.30.tiempo_lanzamiento"
  | "trucos_y_conjuros.30.alcance"
  | "trucos_y_conjuros.30.concentracion"
  | "trucos_y_conjuros.30.ritual"
  | "trucos_y_conjuros.30.material"
  | "trucos_y_conjuros.30.notas"
  | "aspecto"
  | "historia_personalidad"
  | "alineamiento"
  | "idiomas"
  | "equipo"
  | "sintonizacion_1_activa"
  | "sintonizacion_1"
  | "sintonizacion_2_activa"
  | "sintonizacion_2"
  | "sintonizacion_3_activa"
  | "sintonizacion_3"
  | "pc"
  | "pp"
  | "pe"
  | "po"
  | "ppt";

/** Los 410 campos, en orden de página / sección / fila / celda. */
export const CAMPOS: readonly (Campo & { key: ClaveCampo })[] = [
  { key: "nombre", label: "Nombre del personaje", tipo: "texto", multilinea: false, pdfId: "text_1weyj", bbox: [27, 17, 222, 12], pagina: 1, seccion: "identidad" },
  { key: "trasfondo", label: "Trasfondo", tipo: "texto", multilinea: false, pdfId: "text_3urha", bbox: [26, 39, 117, 12], pagina: 1, seccion: "identidad" },
  { key: "clase", label: "Clase", tipo: "texto", multilinea: false, pdfId: "text_4ukbt", bbox: [148, 38, 93, 12], pagina: 1, seccion: "identidad" },
  { key: "especie", label: "Especie", tipo: "texto", multilinea: false, pdfId: "text_5dsdi", bbox: [26, 60, 117, 12], pagina: 1, seccion: "identidad" },
  { key: "subclase", label: "Subclase", tipo: "texto", multilinea: false, pdfId: "text_6mnxb", bbox: [149, 60, 97, 12], pagina: 1, seccion: "identidad" },
  { key: "nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_7dbfu", bbox: [262, 28, 28, 18], pagina: 1, seccion: "identidad" },
  { key: "px", label: "PX", tipo: "texto", multilinea: false, pdfId: "text_8fqim", bbox: [258, 58, 36, 11], pagina: 1, seccion: "identidad" },
  { key: "ca", label: "Clase de armadura", tipo: "texto", multilinea: false, pdfId: "text_9qrjl", bbox: [318, 29, 41, 28], pagina: 1, seccion: "defensa" },
  { key: "pg_actuales", label: "Actuales", tipo: "texto", multilinea: false, pdfId: "text_10akuy", bbox: [379, 43, 48, 28], pagina: 1, seccion: "puntos_de_golpe" },
  { key: "pg_temp", label: "Temp", tipo: "texto", multilinea: false, pdfId: "text_13yp", bbox: [439, 36, 43, 13], pagina: 1, seccion: "puntos_de_golpe" },
  { key: "pg_max", label: "Máx.", tipo: "texto", multilinea: false, pdfId: "text_12komw", bbox: [438, 58, 43, 13], pagina: 1, seccion: "puntos_de_golpe" },
  { key: "dg_gastados", label: "Gastados", tipo: "texto", multilinea: false, pdfId: "text_16dbal", bbox: [491, 36, 43, 13], pagina: 1, seccion: "dados_de_golpe" },
  { key: "dg_max", label: "Máx.", tipo: "texto", multilinea: false, pdfId: "text_15tqgm", bbox: [490, 58, 43, 13], pagina: 1, seccion: "dados_de_golpe" },
  { key: "exito_1", label: "Éxito 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_17egwo", bbox: [543, 42, 6, 6], pagina: 1, seccion: "ts_contra_muerte", forma: "rombo" },
  { key: "exito_2", label: "Éxito 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_18wior", bbox: [554, 42, 6, 6], pagina: 1, seccion: "ts_contra_muerte", forma: "rombo" },
  { key: "exito_3", label: "Éxito 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_19ncmf", bbox: [565, 42, 6, 6], pagina: 1, seccion: "ts_contra_muerte", forma: "rombo" },
  { key: "fallo_1", label: "Fallo 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_20umc", bbox: [543, 64, 6, 6], pagina: 1, seccion: "ts_contra_muerte", forma: "rombo" },
  { key: "fallo_2", label: "Fallo 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_21cnof", bbox: [554, 63, 6, 6], pagina: 1, seccion: "ts_contra_muerte", forma: "rombo" },
  { key: "fallo_3", label: "Fallo 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_22xezs", bbox: [565, 64, 6, 6], pagina: 1, seccion: "ts_contra_muerte", forma: "rombo" },
  { key: "bonif_competencia", label: "Bonificador por competencia", tipo: "texto", multilinea: false, pdfId: "text_23pthx", bbox: [45, 138, 24, 23], pagina: 1, seccion: "bonificador_competencia" },
  { key: "iniciativa", label: "Iniciativa", tipo: "texto", multilinea: false, pdfId: "text_36firk", bbox: [245, 130, 35, 20], pagina: 1, seccion: "stats_rapidas" },
  { key: "velocidad", label: "Velocidad", tipo: "texto", multilinea: false, pdfId: "text_37epxh", bbox: [340, 130, 35, 20], pagina: 1, seccion: "stats_rapidas" },
  { key: "tamano", label: "Tamaño", tipo: "texto", multilinea: false, pdfId: "text_39blus", bbox: [434, 130, 35, 20], pagina: 1, seccion: "stats_rapidas" },
  { key: "percepcion_pasiva", label: "Percepción pasiva", tipo: "texto", multilinea: false, pdfId: "text_38rqpa", bbox: [528, 130, 35, 20], pagina: 1, seccion: "stats_rapidas" },
  { key: "fue.mod", label: "Modificador", tipo: "texto", multilinea: false, pdfId: "text_26jkkf", bbox: [32, 210, 23, 25], pagina: 1, seccion: "atributo_fue", rol: "círculo grande" },
  { key: "fue.puntuacion", label: "Puntuación", tipo: "texto", multilinea: false, pdfId: "text_27qbxl", bbox: [66, 219, 17, 18], pagina: 1, seccion: "atributo_fue", rol: "caja chica a la derecha del círculo" },
  { key: "fue.salvacion", label: "Tirada de salvación", tipo: "texto", multilinea: false, pdfId: "text_84ojgh", bbox: [26, 258, 20, 12], pagina: 1, seccion: "atributo_fue" },
  { key: "fue.salvacion_comp", label: "Competencia en salvación", tipo: "casilla", multilinea: false, pdfId: "checkbox_141nwuh", bbox: [18, 262, 7, 7], pagina: 1, seccion: "atributo_fue", forma: "circulo" },
  { key: "fue.atletismo", label: "Atletismo", tipo: "texto", multilinea: false, pdfId: "text_85zgjd", bbox: [26, 278, 20, 12], pagina: 1, seccion: "atributo_fue" },
  { key: "fue.atletismo_comp", label: "Competencia en Atletismo", tipo: "casilla", multilinea: false, pdfId: "checkbox_142tvzy", bbox: [18, 281, 7, 7], pagina: 1, seccion: "atributo_fue", forma: "circulo" },
  { key: "des.mod", label: "Modificador", tipo: "texto", multilinea: false, pdfId: "text_28awod", bbox: [32, 329, 23, 25], pagina: 1, seccion: "atributo_des", rol: "círculo grande" },
  { key: "des.puntuacion", label: "Puntuación", tipo: "texto", multilinea: false, pdfId: "text_29mwcm", bbox: [66, 337, 17, 18], pagina: 1, seccion: "atributo_des", rol: "caja chica a la derecha del círculo" },
  { key: "des.salvacion", label: "Tirada de salvación", tipo: "texto", multilinea: false, pdfId: "text_86fuxw", bbox: [27, 376, 20, 12], pagina: 1, seccion: "atributo_des" },
  { key: "des.salvacion_comp", label: "Competencia en salvación", tipo: "casilla", multilinea: false, pdfId: "checkbox_143xquq", bbox: [18, 380, 7, 7], pagina: 1, seccion: "atributo_des", forma: "circulo" },
  { key: "des.acrobacias", label: "Acrobacias", tipo: "texto", multilinea: false, pdfId: "text_87hsjd", bbox: [27, 396, 20, 12], pagina: 1, seccion: "atributo_des" },
  { key: "des.acrobacias_comp", label: "Competencia en Acrobacias", tipo: "casilla", multilinea: false, pdfId: "checkbox_144udpp", bbox: [18, 399, 7, 7], pagina: 1, seccion: "atributo_des", forma: "circulo" },
  { key: "des.juego_de_manos", label: "Juego de manos", tipo: "texto", multilinea: false, pdfId: "text_88jopa", bbox: [27, 410, 20, 12], pagina: 1, seccion: "atributo_des" },
  { key: "des.juego_de_manos_comp", label: "Competencia en Juego de manos", tipo: "casilla", multilinea: false, pdfId: "checkbox_145cbvb", bbox: [18, 413, 7, 7], pagina: 1, seccion: "atributo_des", forma: "circulo" },
  { key: "des.sigilo", label: "Sigilo", tipo: "texto", multilinea: false, pdfId: "text_89iuey", bbox: [26, 423, 20, 12], pagina: 1, seccion: "atributo_des" },
  { key: "des.sigilo_comp", label: "Competencia en Sigilo", tipo: "casilla", multilinea: false, pdfId: "checkbox_146jfgd", bbox: [18, 428, 7, 7], pagina: 1, seccion: "atributo_des", forma: "circulo" },
  { key: "con.mod", label: "Modificador", tipo: "texto", multilinea: false, pdfId: "text_31dott", bbox: [32, 475, 23, 25], pagina: 1, seccion: "atributo_con", rol: "círculo grande" },
  { key: "con.puntuacion", label: "Puntuación", tipo: "texto", multilinea: false, pdfId: "text_30nien", bbox: [64, 483, 17, 18], pagina: 1, seccion: "atributo_con", rol: "caja chica a la derecha del círculo" },
  { key: "con.salvacion", label: "Tirada de salvación", tipo: "texto", multilinea: false, pdfId: "text_90ekng", bbox: [27, 522, 20, 12], pagina: 1, seccion: "atributo_con" },
  { key: "con.salvacion_comp", label: "Competencia en salvación", tipo: "casilla", multilinea: false, pdfId: "checkbox_147opdy", bbox: [18, 526, 7, 7], pagina: 1, seccion: "atributo_con", forma: "circulo" },
  { key: "int.mod", label: "Modificador", tipo: "texto", multilinea: false, pdfId: "text_24imzb", bbox: [138, 133, 23, 25], pagina: 1, seccion: "atributo_int", rol: "círculo grande" },
  { key: "int.puntuacion", label: "Puntuación", tipo: "texto", multilinea: false, pdfId: "text_25bfax", bbox: [172, 142, 17, 18], pagina: 1, seccion: "atributo_int", rol: "caja chica a la derecha del círculo" },
  { key: "int.salvacion", label: "Tirada de salvación", tipo: "texto", multilinea: false, pdfId: "text_78mpyx", bbox: [132, 181, 20, 12], pagina: 1, seccion: "atributo_int" },
  { key: "int.salvacion_comp", label: "Competencia en salvación", tipo: "casilla", multilinea: false, pdfId: "checkbox_135neti", bbox: [124, 185, 7, 7], pagina: 1, seccion: "atributo_int", forma: "circulo" },
  { key: "int.conocimiento_arcano", label: "Conocimiento arcano", tipo: "texto", multilinea: false, pdfId: "text_79atqo", bbox: [132, 201, 20, 12], pagina: 1, seccion: "atributo_int" },
  { key: "int.conocimiento_arcano_comp", label: "Competencia en Conocimiento arcano", tipo: "casilla", multilinea: false, pdfId: "checkbox_136ylob", bbox: [124, 204, 7, 7], pagina: 1, seccion: "atributo_int", forma: "circulo" },
  { key: "int.historia", label: "Historia", tipo: "texto", multilinea: false, pdfId: "text_80zdys", bbox: [132, 215, 20, 12], pagina: 1, seccion: "atributo_int" },
  { key: "int.historia_comp", label: "Competencia en Historia", tipo: "casilla", multilinea: false, pdfId: "checkbox_137nexy", bbox: [124, 218, 7, 7], pagina: 1, seccion: "atributo_int", forma: "circulo" },
  { key: "int.investigacion", label: "Investigación", tipo: "texto", multilinea: false, pdfId: "text_81ojxd", bbox: [132, 229, 20, 12], pagina: 1, seccion: "atributo_int" },
  { key: "int.investigacion_comp", label: "Competencia en Investigación", tipo: "casilla", multilinea: false, pdfId: "checkbox_138kgxt", bbox: [124, 232, 7, 7], pagina: 1, seccion: "atributo_int", forma: "circulo" },
  { key: "int.naturaleza", label: "Naturaleza", tipo: "texto", multilinea: false, pdfId: "text_82eypu", bbox: [132, 243, 20, 12], pagina: 1, seccion: "atributo_int" },
  { key: "int.naturaleza_comp", label: "Competencia en Naturaleza", tipo: "casilla", multilinea: false, pdfId: "checkbox_139sftp", bbox: [124, 246, 7, 7], pagina: 1, seccion: "atributo_int", forma: "circulo" },
  { key: "int.religion", label: "Religión", tipo: "texto", multilinea: false, pdfId: "text_83rcnd", bbox: [132, 256, 20, 12], pagina: 1, seccion: "atributo_int" },
  { key: "int.religion_comp", label: "Competencia en Religión", tipo: "casilla", multilinea: false, pdfId: "checkbox_140qeac", bbox: [124, 260, 7, 7], pagina: 1, seccion: "atributo_int", forma: "circulo" },
  { key: "sab.mod", label: "Modificador", tipo: "texto", multilinea: false, pdfId: "text_32sjya", bbox: [138, 307, 23, 25], pagina: 1, seccion: "atributo_sab", rol: "círculo grande" },
  { key: "sab.puntuacion", label: "Puntuación", tipo: "texto", multilinea: false, pdfId: "text_33kngx", bbox: [171, 317, 17, 18], pagina: 1, seccion: "atributo_sab", rol: "caja chica a la derecha del círculo" },
  { key: "sab.salvacion", label: "Tirada de salvación", tipo: "texto", multilinea: false, pdfId: "text_91anwl", bbox: [132, 355, 20, 12], pagina: 1, seccion: "atributo_sab" },
  { key: "sab.salvacion_comp", label: "Competencia en salvación", tipo: "casilla", multilinea: false, pdfId: "checkbox_149oans", bbox: [124, 358, 7, 7], pagina: 1, seccion: "atributo_sab", forma: "circulo" },
  { key: "sab.medicina", label: "Medicina", tipo: "texto", multilinea: false, pdfId: "text_92gbem", bbox: [132, 374, 20, 12], pagina: 1, seccion: "atributo_sab" },
  { key: "sab.medicina_comp", label: "Competencia en Medicina", tipo: "casilla", multilinea: false, pdfId: "checkbox_150txxa", bbox: [124, 378, 7, 7], pagina: 1, seccion: "atributo_sab", forma: "circulo" },
  { key: "sab.percepcion", label: "Percepción", tipo: "texto", multilinea: false, pdfId: "text_93riiz", bbox: [132, 388, 20, 12], pagina: 1, seccion: "atributo_sab" },
  { key: "sab.percepcion_comp", label: "Competencia en Percepción", tipo: "casilla", multilinea: false, pdfId: "checkbox_151vxmq", bbox: [124, 392, 7, 7], pagina: 1, seccion: "atributo_sab", forma: "circulo" },
  { key: "sab.perspicacia", label: "Perspicacia", tipo: "texto", multilinea: false, pdfId: "text_94blys", bbox: [132, 403, 20, 12], pagina: 1, seccion: "atributo_sab" },
  { key: "sab.perspicacia_comp", label: "Competencia en Perspicacia", tipo: "casilla", multilinea: false, pdfId: "checkbox_152swym", bbox: [124, 406, 7, 7], pagina: 1, seccion: "atributo_sab", forma: "circulo" },
  { key: "sab.supervivencia", label: "Supervivencia", tipo: "texto", multilinea: false, pdfId: "text_95cznl", bbox: [132, 416, 20, 12], pagina: 1, seccion: "atributo_sab" },
  { key: "sab.supervivencia_comp", label: "Competencia en Supervivencia", tipo: "casilla", multilinea: false, pdfId: "checkbox_153hzti", bbox: [124, 420, 7, 7], pagina: 1, seccion: "atributo_sab", forma: "circulo" },
  { key: "sab.trato_con_animales", label: "Trato con animales", tipo: "texto", multilinea: false, pdfId: "text_96jviq", bbox: [132, 431, 20, 12], pagina: 1, seccion: "atributo_sab" },
  { key: "sab.trato_con_animales_comp", label: "Competencia en Trato con animales", tipo: "casilla", multilinea: false, pdfId: "checkbox_154dulu", bbox: [124, 434, 7, 7], pagina: 1, seccion: "atributo_sab", forma: "circulo" },
  { key: "car.mod", label: "Modificador", tipo: "texto", multilinea: false, pdfId: "text_34avru", bbox: [138, 481, 23, 25], pagina: 1, seccion: "atributo_car", rol: "círculo grande" },
  { key: "car.puntuacion", label: "Puntuación", tipo: "texto", multilinea: false, pdfId: "text_35vpzz", bbox: [173, 490, 17, 18], pagina: 1, seccion: "atributo_car", rol: "caja chica a la derecha del círculo" },
  { key: "car.salvacion", label: "Tirada de salvación", tipo: "texto", multilinea: false, pdfId: "text_97wakv", bbox: [132, 529, 20, 12], pagina: 1, seccion: "atributo_car" },
  { key: "car.salvacion_comp", label: "Competencia en salvación", tipo: "casilla", multilinea: false, pdfId: "checkbox_155jttn", bbox: [124, 532, 7, 7], pagina: 1, seccion: "atributo_car", forma: "circulo" },
  { key: "car.engano", label: "Engaño", tipo: "texto", multilinea: false, pdfId: "text_98dtgs", bbox: [132, 549, 20, 12], pagina: 1, seccion: "atributo_car" },
  { key: "car.engano_comp", label: "Competencia en Engaño", tipo: "casilla", multilinea: false, pdfId: "checkbox_156zocz", bbox: [124, 552, 7, 7], pagina: 1, seccion: "atributo_car", forma: "circulo" },
  { key: "car.interpretacion", label: "Interpretación", tipo: "texto", multilinea: false, pdfId: "text_99tzuz", bbox: [132, 562, 20, 12], pagina: 1, seccion: "atributo_car" },
  { key: "car.interpretacion_comp", label: "Competencia en Interpretación", tipo: "casilla", multilinea: false, pdfId: "checkbox_157muqf", bbox: [124, 566, 7, 7], pagina: 1, seccion: "atributo_car", forma: "circulo" },
  { key: "car.intimidacion", label: "Intimidación", tipo: "texto", multilinea: false, pdfId: "text_100sjpc", bbox: [132, 577, 20, 12], pagina: 1, seccion: "atributo_car" },
  { key: "car.intimidacion_comp", label: "Competencia en Intimidación", tipo: "casilla", multilinea: false, pdfId: "checkbox_158cszu", bbox: [124, 580, 7, 7], pagina: 1, seccion: "atributo_car", forma: "circulo" },
  { key: "car.persuasion", label: "Persuasión", tipo: "texto", multilinea: false, pdfId: "text_101mdca", bbox: [132, 591, 20, 12], pagina: 1, seccion: "atributo_car" },
  { key: "car.persuasion_comp", label: "Competencia en Persuasión", tipo: "casilla", multilinea: false, pdfId: "checkbox_159qmfs", bbox: [124, 594, 7, 7], pagina: 1, seccion: "atributo_car", forma: "circulo" },
  { key: "inspiracion_heroica", label: "Inspiración heroica", tipo: "casilla", multilinea: false, pdfId: "checkbox_148ljtb", bbox: [53, 587, 10, 10], pagina: 1, seccion: "inspiracion_heroica", forma: "rombo" },
  { key: "armas_y_trucos.1.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_109nooe", bbox: [228, 201, 105, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.1.bonif_atq_cd", label: "Bonif. atq./CD", tipo: "texto", multilinea: false, pdfId: "text_115cpox", bbox: [336, 201, 44, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.1.dano_tipo", label: "Daño y tipo", tipo: "texto", multilinea: false, pdfId: "text_121rmed", bbox: [384, 201, 75, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.1.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_128twga", bbox: [462, 202, 125, 11], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.2.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_110xhvc", bbox: [227, 221, 105, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.2.bonif_atq_cd", label: "Bonif. atq./CD", tipo: "texto", multilinea: false, pdfId: "text_116dhmz", bbox: [336, 220, 44, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.2.dano_tipo", label: "Daño y tipo", tipo: "texto", multilinea: false, pdfId: "text_122njec", bbox: [385, 220, 75, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.2.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_130hqpa", bbox: [462, 221, 125, 11], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.3.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_111dkfr", bbox: [228, 240, 105, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.3.bonif_atq_cd", label: "Bonif. atq./CD", tipo: "texto", multilinea: false, pdfId: "text_117ghxd", bbox: [336, 240, 44, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.3.dano_tipo", label: "Daño y tipo", tipo: "texto", multilinea: false, pdfId: "text_123feoc", bbox: [384, 240, 75, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.3.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_131jgsb", bbox: [462, 241, 125, 11], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.4.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_112qkui", bbox: [228, 260, 105, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.4.bonif_atq_cd", label: "Bonif. atq./CD", tipo: "texto", multilinea: false, pdfId: "text_118uxqv", bbox: [336, 259, 44, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.4.dano_tipo", label: "Daño y tipo", tipo: "texto", multilinea: false, pdfId: "text_124okmn", bbox: [384, 259, 75, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.4.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_132fuuk", bbox: [462, 260, 125, 11], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.5.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_113sk", bbox: [228, 279, 105, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.5.bonif_atq_cd", label: "Bonif. atq./CD", tipo: "texto", multilinea: false, pdfId: "text_119vrad", bbox: [336, 278, 44, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.5.dano_tipo", label: "Daño y tipo", tipo: "texto", multilinea: false, pdfId: "text_125phui", bbox: [384, 278, 75, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.5.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_133vsvp", bbox: [462, 280, 125, 11], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.6.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_114ienr", bbox: [228, 298, 105, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.6.bonif_atq_cd", label: "Bonif. atq./CD", tipo: "texto", multilinea: false, pdfId: "text_120sgbw", bbox: [336, 298, 44, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.6.dano_tipo", label: "Daño y tipo", tipo: "texto", multilinea: false, pdfId: "text_126wkmo", bbox: [384, 298, 75, 12], pagina: 1, seccion: "armas_y_trucos" },
  { key: "armas_y_trucos.6.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_134iiik", bbox: [462, 299, 125, 11], pagina: 1, seccion: "armas_y_trucos" },
  { key: "rasgos_clase_col1", label: "Columna izquierda", tipo: "texto", multilinea: true, pdfId: "textarea_105svaq", bbox: [227, 348, 178, 204], pagina: 1, seccion: "rasgos_de_clase" },
  { key: "rasgos_clase_col2", label: "Columna derecha", tipo: "texto", multilinea: true, pdfId: "textarea_106ops", bbox: [408, 348, 178, 204], pagina: 1, seccion: "rasgos_de_clase" },
  { key: "atributos_especie", label: "Atributos de especie", tipo: "texto", multilinea: true, pdfId: "textarea_107pasw", bbox: [227, 588, 167, 166], pagina: 1, seccion: "atributos_de_especie" },
  { key: "dotes", label: "Dotes", tipo: "texto", multilinea: true, pdfId: "textarea_108cwup", bbox: [411, 588, 179, 166], pagina: 1, seccion: "dotes" },
  { key: "armadura_ligera", label: "Armaduras: Ligeras", tipo: "casilla", multilinea: false, pdfId: "checkbox_161hkoo", bbox: [59, 645, 7, 7], pagina: 1, seccion: "entrenamiento_equipo", forma: "rombo" },
  { key: "armadura_media", label: "Armaduras: Medias", tipo: "casilla", multilinea: false, pdfId: "checkbox_162myce", bbox: [94, 645, 7, 7], pagina: 1, seccion: "entrenamiento_equipo", forma: "rombo" },
  { key: "armadura_pesada", label: "Armaduras: Pesadas", tipo: "casilla", multilinea: false, pdfId: "checkbox_163lcjx", bbox: [138, 645, 7, 7], pagina: 1, seccion: "entrenamiento_equipo", forma: "rombo" },
  { key: "escudos", label: "Armaduras: Escudos", tipo: "casilla", multilinea: false, pdfId: "checkbox_164ofpm", bbox: [175, 645, 7, 7], pagina: 1, seccion: "entrenamiento_equipo", forma: "rombo" },
  { key: "armas", label: "Armas", tipo: "texto", multilinea: true, pdfId: "textarea_103aftu", bbox: [17, 667, 192, 49], pagina: 1, seccion: "entrenamiento_equipo" },
  { key: "herramientas", label: "Herramientas", tipo: "texto", multilinea: false, pdfId: "textarea_104kjc", bbox: [16, 727, 194, 21], pagina: 1, seccion: "entrenamiento_equipo" },
  { key: "aptitud_magica", label: "Aptitud mágica (atributo)", tipo: "texto", multilinea: false, pdfId: "text_1flvu", bbox: [28, 19, 105, 12], pagina: 2, seccion: "aptitud_magica" },
  { key: "mod_aptitud_magica", label: "Modificador por aptitud mágica", tipo: "texto", multilinea: false, pdfId: "text_2rgrr", bbox: [18, 48, 25, 22], pagina: 2, seccion: "aptitud_magica" },
  { key: "cd_salvacion_conjuros", label: "CD de salvación de conjuros", tipo: "texto", multilinea: false, pdfId: "text_3natu", bbox: [18, 74, 25, 22], pagina: 2, seccion: "aptitud_magica" },
  { key: "bonif_ataque_conjuros", label: "Bonificador de ataque de conjuros", tipo: "texto", multilinea: false, pdfId: "text_4qmkr", bbox: [18, 102, 25, 22], pagina: 2, seccion: "aptitud_magica" },
  { key: "nivel_1.total", label: "Nivel 1 total", tipo: "texto", multilinea: false, pdfId: "text_5kpmj", bbox: [180, 85, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_1.gastado_1", label: "Nivel 1 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_177vpju", bbox: [198, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_1.gastado_2", label: "Nivel 1 gastado 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_178rt", bbox: [208, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_1.gastado_3", label: "Nivel 1 gastado 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_179pryj", bbox: [217, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_1.gastado_4", label: "Nivel 1 gastado 4", tipo: "casilla", multilinea: false, pdfId: "checkbox_180vfuc", bbox: [227, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_2.total", label: "Nivel 2 total", tipo: "texto", multilinea: false, pdfId: "text_6lgt", bbox: [180, 100, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_2.gastado_1", label: "Nivel 2 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_195kogv", bbox: [198, 100, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_2.gastado_2", label: "Nivel 2 gastado 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_194dulg", bbox: [208, 100, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_2.gastado_3", label: "Nivel 2 gastado 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_193ddte", bbox: [217, 100, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_3.total", label: "Nivel 3 total", tipo: "texto", multilinea: false, pdfId: "text_7pee", bbox: [180, 113, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_3.gastado_1", label: "Nivel 3 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_196szgo", bbox: [198, 114, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_3.gastado_2", label: "Nivel 3 gastado 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_197jcln", bbox: [208, 114, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_3.gastado_3", label: "Nivel 3 gastado 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_198xico", bbox: [217, 114, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_4.total", label: "Nivel 4 total", tipo: "texto", multilinea: false, pdfId: "text_8xodp", bbox: [269, 85, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_4.gastado_1", label: "Nivel 4 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_181dhjj", bbox: [286, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_4.gastado_2", label: "Nivel 4 gastado 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_182pbsy", bbox: [296, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_4.gastado_3", label: "Nivel 4 gastado 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_183qwek", bbox: [306, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_5.total", label: "Nivel 5 total", tipo: "texto", multilinea: false, pdfId: "text_9iwga", bbox: [269, 99, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_5.gastado_1", label: "Nivel 5 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_190howt", bbox: [286, 100, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_5.gastado_2", label: "Nivel 5 gastado 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_191utor", bbox: [296, 100, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_5.gastado_3", label: "Nivel 5 gastado 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_192ukc", bbox: [305, 101, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_6.total", label: "Nivel 6 total", tipo: "texto", multilinea: false, pdfId: "text_10weat", bbox: [269, 113, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_6.gastado_1", label: "Nivel 6 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_189jauc", bbox: [286, 114, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_6.gastado_2", label: "Nivel 6 gastado 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_188ymji", bbox: [296, 114, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_7.total", label: "Nivel 7 total", tipo: "texto", multilinea: false, pdfId: "text_11yqio", bbox: [347, 85, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_7.gastado_1", label: "Nivel 7 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_184bqdy", bbox: [365, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_7.gastado_2", label: "Nivel 7 gastado 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_185hnwb", bbox: [375, 86, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_8.total", label: "Nivel 8 total", tipo: "texto", multilinea: false, pdfId: "text_12emou", bbox: [348, 99, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_8.gastado_1", label: "Nivel 8 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_186clbj", bbox: [365, 100, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "nivel_9.total", label: "Nivel 9 total", tipo: "texto", multilinea: false, pdfId: "text_13sfs", bbox: [348, 113, 15, 11], pagina: 2, seccion: "espacios_de_conjuro" },
  { key: "nivel_9.gastado_1", label: "Nivel 9 gastado 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_187rhib", bbox: [365, 114, 9, 9], pagina: 2, seccion: "espacios_de_conjuro", forma: "rombo" },
  { key: "trucos_y_conjuros.1.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_14nezt", bbox: [18, 181, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.1.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_44giaa", bbox: [43, 181, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.1.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_74hyun", bbox: [154, 182, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.1.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_104jxlv", bbox: [189, 182, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.1.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_199etan", bbox: [238, 181, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.1.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_200jtg", bbox: [260, 181, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.1.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_201hfsr", bbox: [282, 181, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.1.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_147dngd", bbox: [304, 176, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.2.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_15vcik", bbox: [18, 199, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.2.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_45hafl", bbox: [42, 200, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.2.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_75tmwm", bbox: [154, 201, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.2.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_105hdcb", bbox: [189, 201, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.2.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_202mfdq", bbox: [239, 200, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.2.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_231dsgr", bbox: [260, 201, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.2.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_232fqyu", bbox: [282, 201, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.2.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_148jqbt", bbox: [304, 196, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.3.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_16jfqu", bbox: [18, 219, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.3.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_46jswg", bbox: [44, 220, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.3.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_76gjme", bbox: [154, 219, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.3.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_106odbo", bbox: [189, 219, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.3.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_203fegj", bbox: [239, 219, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.3.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_233oioc", bbox: [260, 219, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.3.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_234pxbi", bbox: [283, 220, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.3.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_149zxob", bbox: [304, 216, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.4.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_17uomz", bbox: [18, 238, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.4.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_47asyq", bbox: [43, 240, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.4.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_77fkcy", bbox: [154, 239, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.4.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_107yegr", bbox: [189, 239, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.4.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_204uqoh", bbox: [239, 239, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.4.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_235ppil", bbox: [260, 239, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.4.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_236bryl", bbox: [282, 239, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.4.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_150uatq", bbox: [304, 235, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.5.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_18vetu", bbox: [18, 258, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.5.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_48sohq", bbox: [43, 259, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.5.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_78rguc", bbox: [154, 259, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.5.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_108ynwn", bbox: [188, 259, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.5.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_205fecn", bbox: [239, 259, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.5.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_237owtf", bbox: [261, 259, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.5.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_238iwzx", bbox: [282, 259, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.5.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_151fvls", bbox: [304, 255, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.6.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_19uwul", bbox: [18, 278, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.6.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_49wmzs", bbox: [43, 278, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.6.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_79reyb", bbox: [154, 278, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.6.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_109paqb", bbox: [189, 279, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.6.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_206fnct", bbox: [238, 278, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.6.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_239kgha", bbox: [261, 278, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.6.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_240gtrb", bbox: [282, 278, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.6.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_152nlkv", bbox: [304, 274, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.7.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_20xuco", bbox: [18, 296, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.7.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_50ymbp", bbox: [42, 297, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.7.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_80mnwy", bbox: [154, 297, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.7.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_110vwir", bbox: [188, 297, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.7.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_207amzp", bbox: [239, 297, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.7.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_241xpcz", bbox: [261, 297, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.7.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_242qess", bbox: [282, 297, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.7.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_153vbqk", bbox: [304, 293, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.8.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_21jqqs", bbox: [18, 316, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.8.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_51vpxz", bbox: [43, 317, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.8.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_81aoyq", bbox: [154, 317, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.8.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_111havc", bbox: [188, 317, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.8.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_208mdne", bbox: [239, 317, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.8.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_243ohww", bbox: [261, 317, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.8.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_244dzme", bbox: [282, 317, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.8.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_154wyme", bbox: [304, 313, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.9.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_22typw", bbox: [18, 335, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.9.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_52vrmb", bbox: [43, 336, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.9.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_82xjge", bbox: [154, 336, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.9.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_112qjzw", bbox: [188, 336, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.9.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_209sjmn", bbox: [239, 336, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.9.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_245ilhl", bbox: [261, 336, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.9.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_246hko", bbox: [283, 336, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.9.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_155ouzd", bbox: [304, 333, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.10.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_23ifdb", bbox: [18, 355, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.10.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_53tyzb", bbox: [43, 356, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.10.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_83yioi", bbox: [154, 355, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.10.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_113dycl", bbox: [188, 355, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.10.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_210gkab", bbox: [238, 356, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.10.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_247tdua", bbox: [261, 356, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.10.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_248jmoo", bbox: [282, 356, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.10.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_156pl", bbox: [304, 351, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.11.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_24cvxg", bbox: [18, 374, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.11.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_54gdwl", bbox: [43, 375, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.11.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_84udyg", bbox: [154, 375, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.11.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_114wrzf", bbox: [189, 376, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.11.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_211idxu", bbox: [238, 376, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.11.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_249wtsp", bbox: [261, 376, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.11.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_250fbih", bbox: [282, 376, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.11.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_157psbb", bbox: [304, 371, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.12.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_25axud", bbox: [18, 394, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.12.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_55tyhl", bbox: [43, 395, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.12.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_85fmxy", bbox: [154, 395, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.12.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_115eliq", bbox: [189, 394, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.12.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_212kxqw", bbox: [238, 394, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.12.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_251vpwn", bbox: [261, 395, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.12.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_252zaxq", bbox: [282, 395, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.12.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_158dpbi", bbox: [304, 391, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.13.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_26uvrx", bbox: [18, 413, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.13.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_56dyov", bbox: [43, 414, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.13.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_86wvqg", bbox: [154, 415, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.13.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_116gszg", bbox: [189, 414, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.13.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_213hrfj", bbox: [238, 414, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.13.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_253kxuo", bbox: [260, 414, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.13.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_254xlnn", bbox: [282, 414, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.13.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_159fxjb", bbox: [304, 411, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.14.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_27zkui", bbox: [18, 433, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.14.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_57az", bbox: [43, 434, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.14.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_87qlfe", bbox: [154, 433, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.14.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_117naa", bbox: [188, 434, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.14.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_214uaby", bbox: [238, 434, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.14.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_255hqah", bbox: [260, 434, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.14.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_256qzaj", bbox: [282, 434, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.14.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_160acpp", bbox: [304, 429, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.15.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_28fqcc", bbox: [18, 452, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.15.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_58lhlw", bbox: [43, 453, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.15.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_88bqtz", bbox: [154, 453, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.15.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_118iyuj", bbox: [189, 453, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.15.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_215nvga", bbox: [238, 453, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.15.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_257recl", bbox: [260, 453, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.15.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_258rvxv", bbox: [282, 453, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.15.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_161knld", bbox: [304, 449, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.16.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_29ynli", bbox: [18, 472, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.16.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_59zkun", bbox: [43, 473, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.16.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_89zgki", bbox: [154, 472, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.16.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_119sylm", bbox: [189, 472, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.16.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_216sflj", bbox: [238, 472, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.16.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_259asnn", bbox: [261, 473, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.16.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_260kfyt", bbox: [282, 473, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.16.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_162egii", bbox: [304, 468, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.17.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_30lggh", bbox: [18, 491, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.17.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_60frax", bbox: [42, 492, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.17.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_90bcru", bbox: [154, 492, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.17.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_120kylu", bbox: [189, 492, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.17.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_217xnpl", bbox: [238, 492, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.17.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_261rbli", bbox: [261, 492, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.17.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_262kbdk", bbox: [283, 492, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.17.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_163mejc", bbox: [304, 487, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.18.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_31vftj", bbox: [18, 510, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.18.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_61ifwk", bbox: [43, 511, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.18.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_91ueqo", bbox: [154, 511, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.18.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_121xftl", bbox: [189, 511, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.18.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_218xswa", bbox: [239, 511, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.18.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_263rohu", bbox: [261, 512, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.18.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_264ixpu", bbox: [282, 512, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.18.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_164tukw", bbox: [304, 506, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.19.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_32iajp", bbox: [18, 530, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.19.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_62cjb", bbox: [43, 530, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.19.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_92qtjt", bbox: [154, 531, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.19.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_122rcuw", bbox: [188, 531, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.19.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_219sbrh", bbox: [239, 531, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.19.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_265jiio", bbox: [260, 531, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.19.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_266bmdh", bbox: [282, 531, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.19.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_165msvb", bbox: [304, 527, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.20.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_33oqjh", bbox: [18, 550, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.20.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_63mpht", bbox: [42, 550, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.20.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_93mfua", bbox: [154, 550, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.20.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_123jccr", bbox: [189, 550, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.20.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_220uytg", bbox: [238, 550, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.20.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_267hhek", bbox: [261, 550, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.20.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_268etha", bbox: [282, 550, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.20.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_166qtan", bbox: [304, 546, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.21.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_34", bbox: [18, 569, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.21.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_64khyb", bbox: [43, 570, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.21.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_94nkct", bbox: [154, 569, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.21.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_124kjej", bbox: [189, 570, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.21.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_221cayt", bbox: [238, 570, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.21.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_269qdbq", bbox: [260, 570, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.21.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_270nklc", bbox: [282, 570, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.21.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_167emfw", bbox: [304, 565, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.22.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_35glgy", bbox: [18, 588, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.22.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_65aghz", bbox: [43, 589, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.22.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_95eeee", bbox: [154, 590, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.22.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_125vgqw", bbox: [189, 589, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.22.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_222vvyb", bbox: [238, 589, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.22.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_271dhli", bbox: [260, 589, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.22.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_272smlb", bbox: [282, 589, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.22.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_168rezw", bbox: [304, 584, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.23.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_36ptrr", bbox: [18, 608, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.23.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_66gxsc", bbox: [43, 609, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.23.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_96blgv", bbox: [154, 609, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.23.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_126mzog", bbox: [189, 608, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.23.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_223rbt", bbox: [238, 608, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.23.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_273rcde", bbox: [261, 608, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.23.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_274licl", bbox: [282, 609, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.23.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_169tapy", bbox: [304, 604, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.24.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_37njmt", bbox: [18, 628, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.24.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_67zjbl", bbox: [43, 628, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.24.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_97eylx", bbox: [155, 628, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.24.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_127nfyy", bbox: [188, 628, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.24.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_224duwj", bbox: [238, 628, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.24.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_275dkqa", bbox: [261, 628, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.24.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_276iltg", bbox: [283, 628, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.24.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_170gimo", bbox: [304, 623, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.25.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_38okci", bbox: [18, 647, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.25.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_68hlsp", bbox: [43, 648, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.25.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_98raca", bbox: [154, 647, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.25.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_128gslh", bbox: [189, 647, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.25.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_225fhjp", bbox: [238, 648, 8, 8], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.25.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_277rifw", bbox: [261, 648, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.25.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_278nmfz", bbox: [282, 647, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.25.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_171dcrs", bbox: [304, 643, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.26.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_39knfj", bbox: [18, 667, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.26.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_69mojf", bbox: [42, 667, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.26.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_99awwt", bbox: [154, 667, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.26.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_129lsar", bbox: [188, 667, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.26.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_226spen", bbox: [238, 667, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.26.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_279cxmp", bbox: [261, 667, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.26.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_280gvpz", bbox: [282, 667, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.26.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_172xygk", bbox: [304, 662, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.27.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_40mnvz", bbox: [18, 685, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.27.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_70ewps", bbox: [43, 686, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.27.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_100saof", bbox: [154, 686, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.27.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_130tloi", bbox: [189, 686, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.27.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_227ofvc", bbox: [238, 686, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.27.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_281oqlo", bbox: [261, 686, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.27.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_282gib", bbox: [282, 686, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.27.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_173kfmd", bbox: [304, 682, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.28.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_41jlif", bbox: [18, 705, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.28.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_71uycl", bbox: [43, 706, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.28.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_101pszc", bbox: [154, 706, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.28.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_131vved", bbox: [188, 705, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.28.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_228nmvb", bbox: [239, 706, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.28.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_283qkax", bbox: [261, 706, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.28.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_284edng", bbox: [282, 706, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.28.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_174svfq", bbox: [304, 701, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.29.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_42npuu", bbox: [18, 725, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.29.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_72sqwm", bbox: [43, 725, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.29.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_102yowc", bbox: [154, 726, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.29.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_132bwrj", bbox: [188, 725, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.29.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_229xgaf", bbox: [238, 725, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.29.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_285suul", bbox: [261, 725, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.29.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_286ckxt", bbox: [282, 726, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.29.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_175gwty", bbox: [304, 721, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.30.nivel", label: "Nivel", tipo: "texto", multilinea: false, pdfId: "text_43zlf", bbox: [18, 745, 19, 15], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.30.nombre", label: "Nombre", tipo: "texto", multilinea: false, pdfId: "text_73gfpt", bbox: [42, 744, 107, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.30.tiempo_lanzamiento", label: "Tiempo de lanzamiento", tipo: "texto", multilinea: false, pdfId: "text_103rtud", bbox: [154, 745, 31, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.30.alcance", label: "Alcance", tipo: "texto", multilinea: false, pdfId: "text_133rwaf", bbox: [189, 744, 41, 12], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "trucos_y_conjuros.30.concentracion", label: "C", tipo: "casilla", multilinea: false, pdfId: "checkbox_230fcjc", bbox: [239, 745, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.30.ritual", label: "R", tipo: "casilla", multilinea: false, pdfId: "checkbox_287mqyz", bbox: [260, 745, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.30.material", label: "M", tipo: "casilla", multilinea: false, pdfId: "checkbox_288zcqm", bbox: [282, 745, 9, 9], pagina: 2, seccion: "trucos_y_conjuros", forma: "rombo" },
  { key: "trucos_y_conjuros.30.notas", label: "Notas", tipo: "texto", multilinea: false, pdfId: "textarea_176rasf", bbox: [304, 740, 91, 16], pagina: 2, seccion: "trucos_y_conjuros" },
  { key: "aspecto", label: "Aspecto", tipo: "texto", multilinea: true, pdfId: "textarea_143pwzm", bbox: [410, 32, 180, 69], pagina: 2, seccion: "aspecto" },
  { key: "historia_personalidad", label: "Historia y personalidad", tipo: "texto", multilinea: true, pdfId: "textarea_144epju", bbox: [410, 137, 180, 137], pagina: 2, seccion: "historia_personalidad" },
  { key: "alineamiento", label: "Alineamiento", tipo: "texto", multilinea: false, pdfId: "text_139axaw", bbox: [412, 290, 174, 12], pagina: 2, seccion: "historia_personalidad" },
  { key: "idiomas", label: "Idiomas", tipo: "texto", multilinea: true, pdfId: "textarea_145otkp", bbox: [410, 340, 180, 36], pagina: 2, seccion: "idiomas" },
  { key: "equipo", label: "Equipo", tipo: "texto", multilinea: true, pdfId: "textarea_146iitz", bbox: [411, 408, 180, 174], pagina: 2, seccion: "equipo" },
  { key: "sintonizacion_1_activa", label: "Sintonización 1", tipo: "casilla", multilinea: false, pdfId: "checkbox_289zhlc", bbox: [419, 599, 9, 9], pagina: 2, seccion: "equipo", forma: "rombo" },
  { key: "sintonizacion_1", label: "Objeto sintonizado 1", tipo: "texto", multilinea: false, pdfId: "text_140inuv", bbox: [430, 598, 154, 12], pagina: 2, seccion: "equipo" },
  { key: "sintonizacion_2_activa", label: "Sintonización 2", tipo: "casilla", multilinea: false, pdfId: "checkbox_290ddxo", bbox: [419, 619, 9, 9], pagina: 2, seccion: "equipo", forma: "rombo" },
  { key: "sintonizacion_2", label: "Objeto sintonizado 2", tipo: "texto", multilinea: false, pdfId: "text_141foyp", bbox: [430, 616, 154, 12], pagina: 2, seccion: "equipo" },
  { key: "sintonizacion_3_activa", label: "Sintonización 3", tipo: "casilla", multilinea: false, pdfId: "checkbox_291ykcc", bbox: [419, 639, 9, 9], pagina: 2, seccion: "equipo", forma: "rombo" },
  { key: "sintonizacion_3", label: "Objeto sintonizado 3", tipo: "texto", multilinea: false, pdfId: "text_142wuva", bbox: [430, 636, 154, 12], pagina: 2, seccion: "equipo" },
  { key: "pc", label: "PC (cobre)", tipo: "texto", multilinea: false, pdfId: "text_134pfgd", bbox: [415, 708, 27, 12], pagina: 2, seccion: "monedas" },
  { key: "pp", label: "PP (plata)", tipo: "texto", multilinea: false, pdfId: "text_135uiaj", bbox: [450, 708, 27, 12], pagina: 2, seccion: "monedas" },
  { key: "pe", label: "PE (electro)", tipo: "texto", multilinea: false, pdfId: "text_136upbh", bbox: [486, 708, 27, 12], pagina: 2, seccion: "monedas" },
  { key: "po", label: "PO (oro)", tipo: "texto", multilinea: false, pdfId: "text_137zvqn", bbox: [521, 708, 27, 12], pagina: 2, seccion: "monedas" },
  { key: "ppt", label: "PPT (platino)", tipo: "texto", multilinea: false, pdfId: "text_138inws", bbox: [556, 708, 27, 12], pagina: 2, seccion: "monedas" },
];

export const CAMPOS_POR_CLAVE: Readonly<Record<ClaveCampo, Campo & { key: ClaveCampo }>> =
  Object.fromEntries(CAMPOS.map((c) => [c.key, c])) as Record<ClaveCampo, Campo & { key: ClaveCampo }>;

/** Nombre accesible único de cada campo (aria-label). En tablas: "Armas, fila 3, Daño y tipo". */
export const NOMBRE_ACCESIBLE: Readonly<Record<ClaveCampo, string>> = {
  "nombre": "Nombre del personaje",
  "trasfondo": "Trasfondo",
  "clase": "Clase",
  "especie": "Especie",
  "subclase": "Subclase",
  "nivel": "Nivel",
  "px": "PX",
  "ca": "Clase de armadura",
  "pg_actuales": "Actuales",
  "pg_temp": "Temp",
  "pg_max": "Puntos de golpe: Máx.",
  "dg_gastados": "Gastados",
  "dg_max": "Dados de golpe: Máx.",
  "exito_1": "Éxito 1",
  "exito_2": "Éxito 2",
  "exito_3": "Éxito 3",
  "fallo_1": "Fallo 1",
  "fallo_2": "Fallo 2",
  "fallo_3": "Fallo 3",
  "bonif_competencia": "Bonificador por competencia",
  "iniciativa": "Iniciativa",
  "velocidad": "Velocidad",
  "tamano": "Tamaño",
  "percepcion_pasiva": "Percepción pasiva",
  "fue.mod": "Fuerza: Modificador",
  "fue.puntuacion": "Fuerza: Puntuación",
  "fue.salvacion": "Fuerza: Tirada de salvación",
  "fue.salvacion_comp": "Fuerza: Competencia en salvación",
  "fue.atletismo": "Atletismo",
  "fue.atletismo_comp": "Competencia en Atletismo",
  "des.mod": "Destreza: Modificador",
  "des.puntuacion": "Destreza: Puntuación",
  "des.salvacion": "Destreza: Tirada de salvación",
  "des.salvacion_comp": "Destreza: Competencia en salvación",
  "des.acrobacias": "Acrobacias",
  "des.acrobacias_comp": "Competencia en Acrobacias",
  "des.juego_de_manos": "Juego de manos",
  "des.juego_de_manos_comp": "Competencia en Juego de manos",
  "des.sigilo": "Sigilo",
  "des.sigilo_comp": "Competencia en Sigilo",
  "con.mod": "Constitución: Modificador",
  "con.puntuacion": "Constitución: Puntuación",
  "con.salvacion": "Constitución: Tirada de salvación",
  "con.salvacion_comp": "Constitución: Competencia en salvación",
  "int.mod": "Inteligencia: Modificador",
  "int.puntuacion": "Inteligencia: Puntuación",
  "int.salvacion": "Inteligencia: Tirada de salvación",
  "int.salvacion_comp": "Inteligencia: Competencia en salvación",
  "int.conocimiento_arcano": "Conocimiento arcano",
  "int.conocimiento_arcano_comp": "Competencia en Conocimiento arcano",
  "int.historia": "Historia",
  "int.historia_comp": "Competencia en Historia",
  "int.investigacion": "Investigación",
  "int.investigacion_comp": "Competencia en Investigación",
  "int.naturaleza": "Naturaleza",
  "int.naturaleza_comp": "Competencia en Naturaleza",
  "int.religion": "Religión",
  "int.religion_comp": "Competencia en Religión",
  "sab.mod": "Sabiduría: Modificador",
  "sab.puntuacion": "Sabiduría: Puntuación",
  "sab.salvacion": "Sabiduría: Tirada de salvación",
  "sab.salvacion_comp": "Sabiduría: Competencia en salvación",
  "sab.medicina": "Medicina",
  "sab.medicina_comp": "Competencia en Medicina",
  "sab.percepcion": "Percepción",
  "sab.percepcion_comp": "Competencia en Percepción",
  "sab.perspicacia": "Perspicacia",
  "sab.perspicacia_comp": "Competencia en Perspicacia",
  "sab.supervivencia": "Supervivencia",
  "sab.supervivencia_comp": "Competencia en Supervivencia",
  "sab.trato_con_animales": "Trato con animales",
  "sab.trato_con_animales_comp": "Competencia en Trato con animales",
  "car.mod": "Carisma: Modificador",
  "car.puntuacion": "Carisma: Puntuación",
  "car.salvacion": "Carisma: Tirada de salvación",
  "car.salvacion_comp": "Carisma: Competencia en salvación",
  "car.engano": "Engaño",
  "car.engano_comp": "Competencia en Engaño",
  "car.interpretacion": "Interpretación",
  "car.interpretacion_comp": "Competencia en Interpretación",
  "car.intimidacion": "Intimidación",
  "car.intimidacion_comp": "Competencia en Intimidación",
  "car.persuasion": "Persuasión",
  "car.persuasion_comp": "Competencia en Persuasión",
  "inspiracion_heroica": "Inspiración heroica",
  "armas_y_trucos.1.nombre": "Armas, fila 1, Nombre",
  "armas_y_trucos.1.bonif_atq_cd": "Armas, fila 1, Bonif. atq./CD",
  "armas_y_trucos.1.dano_tipo": "Armas, fila 1, Daño y tipo",
  "armas_y_trucos.1.notas": "Armas, fila 1, Notas",
  "armas_y_trucos.2.nombre": "Armas, fila 2, Nombre",
  "armas_y_trucos.2.bonif_atq_cd": "Armas, fila 2, Bonif. atq./CD",
  "armas_y_trucos.2.dano_tipo": "Armas, fila 2, Daño y tipo",
  "armas_y_trucos.2.notas": "Armas, fila 2, Notas",
  "armas_y_trucos.3.nombre": "Armas, fila 3, Nombre",
  "armas_y_trucos.3.bonif_atq_cd": "Armas, fila 3, Bonif. atq./CD",
  "armas_y_trucos.3.dano_tipo": "Armas, fila 3, Daño y tipo",
  "armas_y_trucos.3.notas": "Armas, fila 3, Notas",
  "armas_y_trucos.4.nombre": "Armas, fila 4, Nombre",
  "armas_y_trucos.4.bonif_atq_cd": "Armas, fila 4, Bonif. atq./CD",
  "armas_y_trucos.4.dano_tipo": "Armas, fila 4, Daño y tipo",
  "armas_y_trucos.4.notas": "Armas, fila 4, Notas",
  "armas_y_trucos.5.nombre": "Armas, fila 5, Nombre",
  "armas_y_trucos.5.bonif_atq_cd": "Armas, fila 5, Bonif. atq./CD",
  "armas_y_trucos.5.dano_tipo": "Armas, fila 5, Daño y tipo",
  "armas_y_trucos.5.notas": "Armas, fila 5, Notas",
  "armas_y_trucos.6.nombre": "Armas, fila 6, Nombre",
  "armas_y_trucos.6.bonif_atq_cd": "Armas, fila 6, Bonif. atq./CD",
  "armas_y_trucos.6.dano_tipo": "Armas, fila 6, Daño y tipo",
  "armas_y_trucos.6.notas": "Armas, fila 6, Notas",
  "rasgos_clase_col1": "Columna izquierda",
  "rasgos_clase_col2": "Columna derecha",
  "atributos_especie": "Atributos de especie",
  "dotes": "Dotes",
  "armadura_ligera": "Armaduras: Ligeras",
  "armadura_media": "Armaduras: Medias",
  "armadura_pesada": "Armaduras: Pesadas",
  "escudos": "Armaduras: Escudos",
  "armas": "Armas",
  "herramientas": "Herramientas",
  "aptitud_magica": "Aptitud mágica (atributo)",
  "mod_aptitud_magica": "Modificador por aptitud mágica",
  "cd_salvacion_conjuros": "CD de salvación de conjuros",
  "bonif_ataque_conjuros": "Bonificador de ataque de conjuros",
  "nivel_1.total": "Nivel 1 total",
  "nivel_1.gastado_1": "Nivel 1 gastado 1",
  "nivel_1.gastado_2": "Nivel 1 gastado 2",
  "nivel_1.gastado_3": "Nivel 1 gastado 3",
  "nivel_1.gastado_4": "Nivel 1 gastado 4",
  "nivel_2.total": "Nivel 2 total",
  "nivel_2.gastado_1": "Nivel 2 gastado 1",
  "nivel_2.gastado_2": "Nivel 2 gastado 2",
  "nivel_2.gastado_3": "Nivel 2 gastado 3",
  "nivel_3.total": "Nivel 3 total",
  "nivel_3.gastado_1": "Nivel 3 gastado 1",
  "nivel_3.gastado_2": "Nivel 3 gastado 2",
  "nivel_3.gastado_3": "Nivel 3 gastado 3",
  "nivel_4.total": "Nivel 4 total",
  "nivel_4.gastado_1": "Nivel 4 gastado 1",
  "nivel_4.gastado_2": "Nivel 4 gastado 2",
  "nivel_4.gastado_3": "Nivel 4 gastado 3",
  "nivel_5.total": "Nivel 5 total",
  "nivel_5.gastado_1": "Nivel 5 gastado 1",
  "nivel_5.gastado_2": "Nivel 5 gastado 2",
  "nivel_5.gastado_3": "Nivel 5 gastado 3",
  "nivel_6.total": "Nivel 6 total",
  "nivel_6.gastado_1": "Nivel 6 gastado 1",
  "nivel_6.gastado_2": "Nivel 6 gastado 2",
  "nivel_7.total": "Nivel 7 total",
  "nivel_7.gastado_1": "Nivel 7 gastado 1",
  "nivel_7.gastado_2": "Nivel 7 gastado 2",
  "nivel_8.total": "Nivel 8 total",
  "nivel_8.gastado_1": "Nivel 8 gastado 1",
  "nivel_9.total": "Nivel 9 total",
  "nivel_9.gastado_1": "Nivel 9 gastado 1",
  "trucos_y_conjuros.1.nivel": "Conjuros, fila 1, Nivel",
  "trucos_y_conjuros.1.nombre": "Conjuros, fila 1, Nombre",
  "trucos_y_conjuros.1.tiempo_lanzamiento": "Conjuros, fila 1, Tiempo de lanzamiento",
  "trucos_y_conjuros.1.alcance": "Conjuros, fila 1, Alcance",
  "trucos_y_conjuros.1.concentracion": "Conjuros, fila 1, Concentración (C)",
  "trucos_y_conjuros.1.ritual": "Conjuros, fila 1, Ritual (R)",
  "trucos_y_conjuros.1.material": "Conjuros, fila 1, Material necesario (M)",
  "trucos_y_conjuros.1.notas": "Conjuros, fila 1, Notas",
  "trucos_y_conjuros.2.nivel": "Conjuros, fila 2, Nivel",
  "trucos_y_conjuros.2.nombre": "Conjuros, fila 2, Nombre",
  "trucos_y_conjuros.2.tiempo_lanzamiento": "Conjuros, fila 2, Tiempo de lanzamiento",
  "trucos_y_conjuros.2.alcance": "Conjuros, fila 2, Alcance",
  "trucos_y_conjuros.2.concentracion": "Conjuros, fila 2, Concentración (C)",
  "trucos_y_conjuros.2.ritual": "Conjuros, fila 2, Ritual (R)",
  "trucos_y_conjuros.2.material": "Conjuros, fila 2, Material necesario (M)",
  "trucos_y_conjuros.2.notas": "Conjuros, fila 2, Notas",
  "trucos_y_conjuros.3.nivel": "Conjuros, fila 3, Nivel",
  "trucos_y_conjuros.3.nombre": "Conjuros, fila 3, Nombre",
  "trucos_y_conjuros.3.tiempo_lanzamiento": "Conjuros, fila 3, Tiempo de lanzamiento",
  "trucos_y_conjuros.3.alcance": "Conjuros, fila 3, Alcance",
  "trucos_y_conjuros.3.concentracion": "Conjuros, fila 3, Concentración (C)",
  "trucos_y_conjuros.3.ritual": "Conjuros, fila 3, Ritual (R)",
  "trucos_y_conjuros.3.material": "Conjuros, fila 3, Material necesario (M)",
  "trucos_y_conjuros.3.notas": "Conjuros, fila 3, Notas",
  "trucos_y_conjuros.4.nivel": "Conjuros, fila 4, Nivel",
  "trucos_y_conjuros.4.nombre": "Conjuros, fila 4, Nombre",
  "trucos_y_conjuros.4.tiempo_lanzamiento": "Conjuros, fila 4, Tiempo de lanzamiento",
  "trucos_y_conjuros.4.alcance": "Conjuros, fila 4, Alcance",
  "trucos_y_conjuros.4.concentracion": "Conjuros, fila 4, Concentración (C)",
  "trucos_y_conjuros.4.ritual": "Conjuros, fila 4, Ritual (R)",
  "trucos_y_conjuros.4.material": "Conjuros, fila 4, Material necesario (M)",
  "trucos_y_conjuros.4.notas": "Conjuros, fila 4, Notas",
  "trucos_y_conjuros.5.nivel": "Conjuros, fila 5, Nivel",
  "trucos_y_conjuros.5.nombre": "Conjuros, fila 5, Nombre",
  "trucos_y_conjuros.5.tiempo_lanzamiento": "Conjuros, fila 5, Tiempo de lanzamiento",
  "trucos_y_conjuros.5.alcance": "Conjuros, fila 5, Alcance",
  "trucos_y_conjuros.5.concentracion": "Conjuros, fila 5, Concentración (C)",
  "trucos_y_conjuros.5.ritual": "Conjuros, fila 5, Ritual (R)",
  "trucos_y_conjuros.5.material": "Conjuros, fila 5, Material necesario (M)",
  "trucos_y_conjuros.5.notas": "Conjuros, fila 5, Notas",
  "trucos_y_conjuros.6.nivel": "Conjuros, fila 6, Nivel",
  "trucos_y_conjuros.6.nombre": "Conjuros, fila 6, Nombre",
  "trucos_y_conjuros.6.tiempo_lanzamiento": "Conjuros, fila 6, Tiempo de lanzamiento",
  "trucos_y_conjuros.6.alcance": "Conjuros, fila 6, Alcance",
  "trucos_y_conjuros.6.concentracion": "Conjuros, fila 6, Concentración (C)",
  "trucos_y_conjuros.6.ritual": "Conjuros, fila 6, Ritual (R)",
  "trucos_y_conjuros.6.material": "Conjuros, fila 6, Material necesario (M)",
  "trucos_y_conjuros.6.notas": "Conjuros, fila 6, Notas",
  "trucos_y_conjuros.7.nivel": "Conjuros, fila 7, Nivel",
  "trucos_y_conjuros.7.nombre": "Conjuros, fila 7, Nombre",
  "trucos_y_conjuros.7.tiempo_lanzamiento": "Conjuros, fila 7, Tiempo de lanzamiento",
  "trucos_y_conjuros.7.alcance": "Conjuros, fila 7, Alcance",
  "trucos_y_conjuros.7.concentracion": "Conjuros, fila 7, Concentración (C)",
  "trucos_y_conjuros.7.ritual": "Conjuros, fila 7, Ritual (R)",
  "trucos_y_conjuros.7.material": "Conjuros, fila 7, Material necesario (M)",
  "trucos_y_conjuros.7.notas": "Conjuros, fila 7, Notas",
  "trucos_y_conjuros.8.nivel": "Conjuros, fila 8, Nivel",
  "trucos_y_conjuros.8.nombre": "Conjuros, fila 8, Nombre",
  "trucos_y_conjuros.8.tiempo_lanzamiento": "Conjuros, fila 8, Tiempo de lanzamiento",
  "trucos_y_conjuros.8.alcance": "Conjuros, fila 8, Alcance",
  "trucos_y_conjuros.8.concentracion": "Conjuros, fila 8, Concentración (C)",
  "trucos_y_conjuros.8.ritual": "Conjuros, fila 8, Ritual (R)",
  "trucos_y_conjuros.8.material": "Conjuros, fila 8, Material necesario (M)",
  "trucos_y_conjuros.8.notas": "Conjuros, fila 8, Notas",
  "trucos_y_conjuros.9.nivel": "Conjuros, fila 9, Nivel",
  "trucos_y_conjuros.9.nombre": "Conjuros, fila 9, Nombre",
  "trucos_y_conjuros.9.tiempo_lanzamiento": "Conjuros, fila 9, Tiempo de lanzamiento",
  "trucos_y_conjuros.9.alcance": "Conjuros, fila 9, Alcance",
  "trucos_y_conjuros.9.concentracion": "Conjuros, fila 9, Concentración (C)",
  "trucos_y_conjuros.9.ritual": "Conjuros, fila 9, Ritual (R)",
  "trucos_y_conjuros.9.material": "Conjuros, fila 9, Material necesario (M)",
  "trucos_y_conjuros.9.notas": "Conjuros, fila 9, Notas",
  "trucos_y_conjuros.10.nivel": "Conjuros, fila 10, Nivel",
  "trucos_y_conjuros.10.nombre": "Conjuros, fila 10, Nombre",
  "trucos_y_conjuros.10.tiempo_lanzamiento": "Conjuros, fila 10, Tiempo de lanzamiento",
  "trucos_y_conjuros.10.alcance": "Conjuros, fila 10, Alcance",
  "trucos_y_conjuros.10.concentracion": "Conjuros, fila 10, Concentración (C)",
  "trucos_y_conjuros.10.ritual": "Conjuros, fila 10, Ritual (R)",
  "trucos_y_conjuros.10.material": "Conjuros, fila 10, Material necesario (M)",
  "trucos_y_conjuros.10.notas": "Conjuros, fila 10, Notas",
  "trucos_y_conjuros.11.nivel": "Conjuros, fila 11, Nivel",
  "trucos_y_conjuros.11.nombre": "Conjuros, fila 11, Nombre",
  "trucos_y_conjuros.11.tiempo_lanzamiento": "Conjuros, fila 11, Tiempo de lanzamiento",
  "trucos_y_conjuros.11.alcance": "Conjuros, fila 11, Alcance",
  "trucos_y_conjuros.11.concentracion": "Conjuros, fila 11, Concentración (C)",
  "trucos_y_conjuros.11.ritual": "Conjuros, fila 11, Ritual (R)",
  "trucos_y_conjuros.11.material": "Conjuros, fila 11, Material necesario (M)",
  "trucos_y_conjuros.11.notas": "Conjuros, fila 11, Notas",
  "trucos_y_conjuros.12.nivel": "Conjuros, fila 12, Nivel",
  "trucos_y_conjuros.12.nombre": "Conjuros, fila 12, Nombre",
  "trucos_y_conjuros.12.tiempo_lanzamiento": "Conjuros, fila 12, Tiempo de lanzamiento",
  "trucos_y_conjuros.12.alcance": "Conjuros, fila 12, Alcance",
  "trucos_y_conjuros.12.concentracion": "Conjuros, fila 12, Concentración (C)",
  "trucos_y_conjuros.12.ritual": "Conjuros, fila 12, Ritual (R)",
  "trucos_y_conjuros.12.material": "Conjuros, fila 12, Material necesario (M)",
  "trucos_y_conjuros.12.notas": "Conjuros, fila 12, Notas",
  "trucos_y_conjuros.13.nivel": "Conjuros, fila 13, Nivel",
  "trucos_y_conjuros.13.nombre": "Conjuros, fila 13, Nombre",
  "trucos_y_conjuros.13.tiempo_lanzamiento": "Conjuros, fila 13, Tiempo de lanzamiento",
  "trucos_y_conjuros.13.alcance": "Conjuros, fila 13, Alcance",
  "trucos_y_conjuros.13.concentracion": "Conjuros, fila 13, Concentración (C)",
  "trucos_y_conjuros.13.ritual": "Conjuros, fila 13, Ritual (R)",
  "trucos_y_conjuros.13.material": "Conjuros, fila 13, Material necesario (M)",
  "trucos_y_conjuros.13.notas": "Conjuros, fila 13, Notas",
  "trucos_y_conjuros.14.nivel": "Conjuros, fila 14, Nivel",
  "trucos_y_conjuros.14.nombre": "Conjuros, fila 14, Nombre",
  "trucos_y_conjuros.14.tiempo_lanzamiento": "Conjuros, fila 14, Tiempo de lanzamiento",
  "trucos_y_conjuros.14.alcance": "Conjuros, fila 14, Alcance",
  "trucos_y_conjuros.14.concentracion": "Conjuros, fila 14, Concentración (C)",
  "trucos_y_conjuros.14.ritual": "Conjuros, fila 14, Ritual (R)",
  "trucos_y_conjuros.14.material": "Conjuros, fila 14, Material necesario (M)",
  "trucos_y_conjuros.14.notas": "Conjuros, fila 14, Notas",
  "trucos_y_conjuros.15.nivel": "Conjuros, fila 15, Nivel",
  "trucos_y_conjuros.15.nombre": "Conjuros, fila 15, Nombre",
  "trucos_y_conjuros.15.tiempo_lanzamiento": "Conjuros, fila 15, Tiempo de lanzamiento",
  "trucos_y_conjuros.15.alcance": "Conjuros, fila 15, Alcance",
  "trucos_y_conjuros.15.concentracion": "Conjuros, fila 15, Concentración (C)",
  "trucos_y_conjuros.15.ritual": "Conjuros, fila 15, Ritual (R)",
  "trucos_y_conjuros.15.material": "Conjuros, fila 15, Material necesario (M)",
  "trucos_y_conjuros.15.notas": "Conjuros, fila 15, Notas",
  "trucos_y_conjuros.16.nivel": "Conjuros, fila 16, Nivel",
  "trucos_y_conjuros.16.nombre": "Conjuros, fila 16, Nombre",
  "trucos_y_conjuros.16.tiempo_lanzamiento": "Conjuros, fila 16, Tiempo de lanzamiento",
  "trucos_y_conjuros.16.alcance": "Conjuros, fila 16, Alcance",
  "trucos_y_conjuros.16.concentracion": "Conjuros, fila 16, Concentración (C)",
  "trucos_y_conjuros.16.ritual": "Conjuros, fila 16, Ritual (R)",
  "trucos_y_conjuros.16.material": "Conjuros, fila 16, Material necesario (M)",
  "trucos_y_conjuros.16.notas": "Conjuros, fila 16, Notas",
  "trucos_y_conjuros.17.nivel": "Conjuros, fila 17, Nivel",
  "trucos_y_conjuros.17.nombre": "Conjuros, fila 17, Nombre",
  "trucos_y_conjuros.17.tiempo_lanzamiento": "Conjuros, fila 17, Tiempo de lanzamiento",
  "trucos_y_conjuros.17.alcance": "Conjuros, fila 17, Alcance",
  "trucos_y_conjuros.17.concentracion": "Conjuros, fila 17, Concentración (C)",
  "trucos_y_conjuros.17.ritual": "Conjuros, fila 17, Ritual (R)",
  "trucos_y_conjuros.17.material": "Conjuros, fila 17, Material necesario (M)",
  "trucos_y_conjuros.17.notas": "Conjuros, fila 17, Notas",
  "trucos_y_conjuros.18.nivel": "Conjuros, fila 18, Nivel",
  "trucos_y_conjuros.18.nombre": "Conjuros, fila 18, Nombre",
  "trucos_y_conjuros.18.tiempo_lanzamiento": "Conjuros, fila 18, Tiempo de lanzamiento",
  "trucos_y_conjuros.18.alcance": "Conjuros, fila 18, Alcance",
  "trucos_y_conjuros.18.concentracion": "Conjuros, fila 18, Concentración (C)",
  "trucos_y_conjuros.18.ritual": "Conjuros, fila 18, Ritual (R)",
  "trucos_y_conjuros.18.material": "Conjuros, fila 18, Material necesario (M)",
  "trucos_y_conjuros.18.notas": "Conjuros, fila 18, Notas",
  "trucos_y_conjuros.19.nivel": "Conjuros, fila 19, Nivel",
  "trucos_y_conjuros.19.nombre": "Conjuros, fila 19, Nombre",
  "trucos_y_conjuros.19.tiempo_lanzamiento": "Conjuros, fila 19, Tiempo de lanzamiento",
  "trucos_y_conjuros.19.alcance": "Conjuros, fila 19, Alcance",
  "trucos_y_conjuros.19.concentracion": "Conjuros, fila 19, Concentración (C)",
  "trucos_y_conjuros.19.ritual": "Conjuros, fila 19, Ritual (R)",
  "trucos_y_conjuros.19.material": "Conjuros, fila 19, Material necesario (M)",
  "trucos_y_conjuros.19.notas": "Conjuros, fila 19, Notas",
  "trucos_y_conjuros.20.nivel": "Conjuros, fila 20, Nivel",
  "trucos_y_conjuros.20.nombre": "Conjuros, fila 20, Nombre",
  "trucos_y_conjuros.20.tiempo_lanzamiento": "Conjuros, fila 20, Tiempo de lanzamiento",
  "trucos_y_conjuros.20.alcance": "Conjuros, fila 20, Alcance",
  "trucos_y_conjuros.20.concentracion": "Conjuros, fila 20, Concentración (C)",
  "trucos_y_conjuros.20.ritual": "Conjuros, fila 20, Ritual (R)",
  "trucos_y_conjuros.20.material": "Conjuros, fila 20, Material necesario (M)",
  "trucos_y_conjuros.20.notas": "Conjuros, fila 20, Notas",
  "trucos_y_conjuros.21.nivel": "Conjuros, fila 21, Nivel",
  "trucos_y_conjuros.21.nombre": "Conjuros, fila 21, Nombre",
  "trucos_y_conjuros.21.tiempo_lanzamiento": "Conjuros, fila 21, Tiempo de lanzamiento",
  "trucos_y_conjuros.21.alcance": "Conjuros, fila 21, Alcance",
  "trucos_y_conjuros.21.concentracion": "Conjuros, fila 21, Concentración (C)",
  "trucos_y_conjuros.21.ritual": "Conjuros, fila 21, Ritual (R)",
  "trucos_y_conjuros.21.material": "Conjuros, fila 21, Material necesario (M)",
  "trucos_y_conjuros.21.notas": "Conjuros, fila 21, Notas",
  "trucos_y_conjuros.22.nivel": "Conjuros, fila 22, Nivel",
  "trucos_y_conjuros.22.nombre": "Conjuros, fila 22, Nombre",
  "trucos_y_conjuros.22.tiempo_lanzamiento": "Conjuros, fila 22, Tiempo de lanzamiento",
  "trucos_y_conjuros.22.alcance": "Conjuros, fila 22, Alcance",
  "trucos_y_conjuros.22.concentracion": "Conjuros, fila 22, Concentración (C)",
  "trucos_y_conjuros.22.ritual": "Conjuros, fila 22, Ritual (R)",
  "trucos_y_conjuros.22.material": "Conjuros, fila 22, Material necesario (M)",
  "trucos_y_conjuros.22.notas": "Conjuros, fila 22, Notas",
  "trucos_y_conjuros.23.nivel": "Conjuros, fila 23, Nivel",
  "trucos_y_conjuros.23.nombre": "Conjuros, fila 23, Nombre",
  "trucos_y_conjuros.23.tiempo_lanzamiento": "Conjuros, fila 23, Tiempo de lanzamiento",
  "trucos_y_conjuros.23.alcance": "Conjuros, fila 23, Alcance",
  "trucos_y_conjuros.23.concentracion": "Conjuros, fila 23, Concentración (C)",
  "trucos_y_conjuros.23.ritual": "Conjuros, fila 23, Ritual (R)",
  "trucos_y_conjuros.23.material": "Conjuros, fila 23, Material necesario (M)",
  "trucos_y_conjuros.23.notas": "Conjuros, fila 23, Notas",
  "trucos_y_conjuros.24.nivel": "Conjuros, fila 24, Nivel",
  "trucos_y_conjuros.24.nombre": "Conjuros, fila 24, Nombre",
  "trucos_y_conjuros.24.tiempo_lanzamiento": "Conjuros, fila 24, Tiempo de lanzamiento",
  "trucos_y_conjuros.24.alcance": "Conjuros, fila 24, Alcance",
  "trucos_y_conjuros.24.concentracion": "Conjuros, fila 24, Concentración (C)",
  "trucos_y_conjuros.24.ritual": "Conjuros, fila 24, Ritual (R)",
  "trucos_y_conjuros.24.material": "Conjuros, fila 24, Material necesario (M)",
  "trucos_y_conjuros.24.notas": "Conjuros, fila 24, Notas",
  "trucos_y_conjuros.25.nivel": "Conjuros, fila 25, Nivel",
  "trucos_y_conjuros.25.nombre": "Conjuros, fila 25, Nombre",
  "trucos_y_conjuros.25.tiempo_lanzamiento": "Conjuros, fila 25, Tiempo de lanzamiento",
  "trucos_y_conjuros.25.alcance": "Conjuros, fila 25, Alcance",
  "trucos_y_conjuros.25.concentracion": "Conjuros, fila 25, Concentración (C)",
  "trucos_y_conjuros.25.ritual": "Conjuros, fila 25, Ritual (R)",
  "trucos_y_conjuros.25.material": "Conjuros, fila 25, Material necesario (M)",
  "trucos_y_conjuros.25.notas": "Conjuros, fila 25, Notas",
  "trucos_y_conjuros.26.nivel": "Conjuros, fila 26, Nivel",
  "trucos_y_conjuros.26.nombre": "Conjuros, fila 26, Nombre",
  "trucos_y_conjuros.26.tiempo_lanzamiento": "Conjuros, fila 26, Tiempo de lanzamiento",
  "trucos_y_conjuros.26.alcance": "Conjuros, fila 26, Alcance",
  "trucos_y_conjuros.26.concentracion": "Conjuros, fila 26, Concentración (C)",
  "trucos_y_conjuros.26.ritual": "Conjuros, fila 26, Ritual (R)",
  "trucos_y_conjuros.26.material": "Conjuros, fila 26, Material necesario (M)",
  "trucos_y_conjuros.26.notas": "Conjuros, fila 26, Notas",
  "trucos_y_conjuros.27.nivel": "Conjuros, fila 27, Nivel",
  "trucos_y_conjuros.27.nombre": "Conjuros, fila 27, Nombre",
  "trucos_y_conjuros.27.tiempo_lanzamiento": "Conjuros, fila 27, Tiempo de lanzamiento",
  "trucos_y_conjuros.27.alcance": "Conjuros, fila 27, Alcance",
  "trucos_y_conjuros.27.concentracion": "Conjuros, fila 27, Concentración (C)",
  "trucos_y_conjuros.27.ritual": "Conjuros, fila 27, Ritual (R)",
  "trucos_y_conjuros.27.material": "Conjuros, fila 27, Material necesario (M)",
  "trucos_y_conjuros.27.notas": "Conjuros, fila 27, Notas",
  "trucos_y_conjuros.28.nivel": "Conjuros, fila 28, Nivel",
  "trucos_y_conjuros.28.nombre": "Conjuros, fila 28, Nombre",
  "trucos_y_conjuros.28.tiempo_lanzamiento": "Conjuros, fila 28, Tiempo de lanzamiento",
  "trucos_y_conjuros.28.alcance": "Conjuros, fila 28, Alcance",
  "trucos_y_conjuros.28.concentracion": "Conjuros, fila 28, Concentración (C)",
  "trucos_y_conjuros.28.ritual": "Conjuros, fila 28, Ritual (R)",
  "trucos_y_conjuros.28.material": "Conjuros, fila 28, Material necesario (M)",
  "trucos_y_conjuros.28.notas": "Conjuros, fila 28, Notas",
  "trucos_y_conjuros.29.nivel": "Conjuros, fila 29, Nivel",
  "trucos_y_conjuros.29.nombre": "Conjuros, fila 29, Nombre",
  "trucos_y_conjuros.29.tiempo_lanzamiento": "Conjuros, fila 29, Tiempo de lanzamiento",
  "trucos_y_conjuros.29.alcance": "Conjuros, fila 29, Alcance",
  "trucos_y_conjuros.29.concentracion": "Conjuros, fila 29, Concentración (C)",
  "trucos_y_conjuros.29.ritual": "Conjuros, fila 29, Ritual (R)",
  "trucos_y_conjuros.29.material": "Conjuros, fila 29, Material necesario (M)",
  "trucos_y_conjuros.29.notas": "Conjuros, fila 29, Notas",
  "trucos_y_conjuros.30.nivel": "Conjuros, fila 30, Nivel",
  "trucos_y_conjuros.30.nombre": "Conjuros, fila 30, Nombre",
  "trucos_y_conjuros.30.tiempo_lanzamiento": "Conjuros, fila 30, Tiempo de lanzamiento",
  "trucos_y_conjuros.30.alcance": "Conjuros, fila 30, Alcance",
  "trucos_y_conjuros.30.concentracion": "Conjuros, fila 30, Concentración (C)",
  "trucos_y_conjuros.30.ritual": "Conjuros, fila 30, Ritual (R)",
  "trucos_y_conjuros.30.material": "Conjuros, fila 30, Material necesario (M)",
  "trucos_y_conjuros.30.notas": "Conjuros, fila 30, Notas",
  "aspecto": "Aspecto",
  "historia_personalidad": "Historia y personalidad",
  "alineamiento": "Alineamiento",
  "idiomas": "Idiomas",
  "equipo": "Equipo",
  "sintonizacion_1_activa": "Sintonización 1",
  "sintonizacion_1": "Objeto sintonizado 1",
  "sintonizacion_2_activa": "Sintonización 2",
  "sintonizacion_2": "Objeto sintonizado 2",
  "sintonizacion_3_activa": "Sintonización 3",
  "sintonizacion_3": "Objeto sintonizado 3",
  "pc": "PC (cobre)",
  "pp": "PP (plata)",
  "pe": "PE (electro)",
  "po": "PO (oro)",
  "ppt": "PPT (platino)",
};

export interface InfoSeccion {
  titulo: string;
  pagina: 1 | 2;
  tabla?: true;
  columnas?: readonly string[];
  filas?: number;
}

/** Secciones del mapa, en orden. */
export const SECCIONES: Readonly<Record<string, InfoSeccion>> = {
  "identidad": {"titulo":"Identidad","pagina":1},
  "defensa": {"titulo":"Clase de armadura","pagina":1},
  "puntos_de_golpe": {"titulo":"Puntos de golpe","pagina":1},
  "dados_de_golpe": {"titulo":"Dados de golpe","pagina":1},
  "ts_contra_muerte": {"titulo":"T.S. contra muerte","pagina":1},
  "bonificador_competencia": {"titulo":"Bonificador por competencia","pagina":1},
  "stats_rapidas": {"titulo":"Stats rápidas","pagina":1},
  "atributo_fue": {"titulo":"Fuerza","pagina":1},
  "atributo_des": {"titulo":"Destreza","pagina":1},
  "atributo_con": {"titulo":"Constitución","pagina":1},
  "atributo_int": {"titulo":"Inteligencia","pagina":1},
  "atributo_sab": {"titulo":"Sabiduría","pagina":1},
  "atributo_car": {"titulo":"Carisma","pagina":1},
  "inspiracion_heroica": {"titulo":"Inspiración heroica","pagina":1},
  "armas_y_trucos": {"titulo":"Armas y trucos de daño","pagina":1,"tabla":true,"columnas":["Nombre","Bonif. atq./CD","Daño y tipo","Notas"],"filas":6},
  "rasgos_de_clase": {"titulo":"Rasgos de clase","pagina":1},
  "atributos_de_especie": {"titulo":"Atributos de especie","pagina":1},
  "dotes": {"titulo":"Dotes","pagina":1},
  "entrenamiento_equipo": {"titulo":"Entrenamiento y competencias con equipo","pagina":1},
  "aptitud_magica": {"titulo":"Aptitud mágica","pagina":2},
  "espacios_de_conjuro": {"titulo":"Espacios de conjuro","pagina":2},
  "trucos_y_conjuros": {"titulo":"Trucos y conjuros preparados","pagina":2,"tabla":true,"columnas":["Nivel","Nombre","Tiempo de lanzamiento","Alcance","Concentración (C)","Ritual (R)","Material necesario (M)","Notas"],"filas":30},
  "aspecto": {"titulo":"Aspecto","pagina":2},
  "historia_personalidad": {"titulo":"Historia y personalidad","pagina":2},
  "idiomas": {"titulo":"Idiomas","pagina":2},
  "equipo": {"titulo":"Equipo","pagina":2},
  "monedas": {"titulo":"Monedas","pagina":2},
};
