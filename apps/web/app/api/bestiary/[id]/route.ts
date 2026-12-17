/**
 * `GET /api/bestiary/{id}?lang=es|en|pt`: la ficha de una criatura, para la fila del listado que se abre.
 *
 * Arma la ficha en el servidor con `@repo/rules` (`monsterStatBlock`) y al navegador le manda solo el texto
 * (`MonsterStatBlock`) y la URL de la página de la criatura: el motor de reglas no viaja en el bundle.
 *
 * Va **sin sesión**: con sesión, `apiFetch` le pediría un token a Neon Auth en cada fila, y hoy todas las criaturas son
 * públicas (la SRD y «Compendios»), así que la respuesta es la misma para todos y se guarda en la CDN. Cuando lleguen
 * las criaturas privadas de los usuarios, esas van a necesitar la sesión, y su respuesta, `private, no-store`.
 */
import { DEFAULT_LOCALE, href, isLocale } from "@repo/i18n";
import type { NextRequest } from "next/server";
import { ApiUnreachable } from "../../../../lib/api";
import { creaturePath, monsterStatBlock, readMonster, type MonsterRead } from "../../../../lib/bestiary";

/** El mismo largo que acepta `parseCreatureSegment`: lo demás es 404 sin preguntarle a la API. */
const ID = /^\d{1,7}$/;

/** Las que solo cambian con un seed nuevo: una hora en la CDN, y un día más sirviendo la vieja mientras se renueva. */
const PUBLIC_SOURCES = new Set(["srd-5.2", "compendios"]);
const PUBLIC_CACHE = "public, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/bestiary/[id]">): Promise<Response> {
  const { id } = await ctx.params;
  if (!ID.test(id)) return new Response(null, { status: 404 });
  const lang = request.nextUrl.searchParams.get("lang");
  const locale = lang && isLocale(lang) ? lang : DEFAULT_LOCALE;

  let monster: MonsterRead | undefined;
  try {
    monster = await readMonster(Number(id), locale);
  } catch (error) {
    if (error instanceof ApiUnreachable) return new Response(null, { status: 502 });
    throw error;
  }
  if (!monster) return new Response(null, { status: 404 });

  return Response.json(
    { block: monsterStatBlock(monster, locale), path: href(locale, creaturePath(monster.id, monster.name)) },
    { headers: { "Cache-Control": PUBLIC_SOURCES.has(monster.source) ? PUBLIC_CACHE : "private, no-store" } },
  );
}
