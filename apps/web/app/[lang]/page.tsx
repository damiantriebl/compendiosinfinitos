import { GENERATE_PARAM, href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import { Separator } from "@repo/ui/components/separator";
import type { Metadata } from "next";
import Link from "next/link";
import { Waves } from "./_compendium/decorations";
import { FeaturedTomeCard, TomeCard } from "./_compendium/frame";
import { TOMES } from "./_compendium/tomes";
import { getDictionary, getLocale, pageMetadata } from "./dictionaries";

const featured = TOMES.find((t) => t.featured);
const rest = TOMES.filter((t) => !t.featured);

function CompassRose() {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 520" fill="none" stroke="#6b5a3e" strokeWidth={1} style={{ display: "block", width: "100%", height: "auto" }}>
      <circle cx="260" cy="260" r="252" />
      <circle cx="260" cy="260" r="244" strokeWidth={8} strokeDasharray="1 30.94" />
      <circle cx="260" cy="260" r="236" />
      <circle cx="260" cy="260" r="204" strokeDasharray="2 7" />
      <circle cx="260" cy="260" r="156" />
      <circle cx="260" cy="260" r="108" strokeDasharray="16 5 2 5" />
      <ellipse cx="260" cy="260" rx="236" ry="82" transform="rotate(-28 260 260)" />
      <ellipse cx="260" cy="260" rx="236" ry="82" transform="rotate(34 260 260)" />
      <ellipse cx="260" cy="260" rx="204" ry="50" transform="rotate(82 260 260)" />
      <path d="M260 0V520M0 260H520" strokeDasharray="2 9" />
      <path d="M76 76L444 444M444 76L76 444" strokeDasharray="1 12" />
      <g stroke="#2b2118" strokeWidth={1.4} strokeLinejoin="round">
        <path d="M260 190L320.6 225V295L260 330L199.4 295V225Z" fill="#f7f1e1" />
        <path d="M260 218L296.4 281H223.6Z" />
        <path d="M260 190V218M260 218L320.6 225M260 218L199.4 225M296.4 281L320.6 225M296.4 281L320.6 295M296.4 281L260 330M223.6 281L199.4 225M223.6 281L199.4 295M223.6 281L260 330" />
      </g>
      <circle cx="260" cy="8" r="5" fill="#2b2118" stroke="none" />
      <circle cx="51.6" cy="370.8" r="7" fill="#8f3324" stroke="none" />
      <circle cx="455.7" cy="392" r="4" fill="#2b2118" stroke="none" />
      <circle cx="149.7" cy="149.7" r="4.5" fill="#f7f1e1" stroke="#2b2118" />
    </svg>
  );
}

function Palette({ colors }: { colors: string[] }) {
  return (
    <div aria-hidden="true" className="ci-palette">
      {colors.map((c) => (
        <span key={c} style={{ background: c }} />
      ))}
    </div>
  );
}

function Thumbnails() {
  return (
    <div aria-hidden="true" className="ci-thumbnails">
      <span className="ci-hatched" />
      <span className="ci-hatched" />
    </div>
  );
}

interface Sample {
  caption: string;
  portrait: string;
  name: string;
  subtitle: string;
  abilities: string[];
  traits: string;
  gear: string;
  items: string[];
}

/** Puntajes de ejemplo, en el orden de `abilities` (STR, DEX, CON, INT, WIS, CHA). */
const SAMPLE_SCORES = [12, 16, 13, 11, 15, 14];

/**
 * Hoja de personaje de muestra apoyada sobre el pergamino. Es decorativa: el retrato es un
 * placeholder hasta que se defina el estilo de las ilustraciones.
 */
function SampleSheet({ sample }: { sample: Sample }) {
  return (
    <figure aria-hidden="true" className="ci-sample">
      <span className="surface-torn ci-sample__paper" />
      <figcaption className="ci-sample__caption eyebrow">{sample.caption}</figcaption>
      <div className="ci-sample__top">
        <div className="ci-hatched ci-sample__portrait">
          <span className="eyebrow">{sample.portrait}</span>
        </div>
        <div className="ci-sample__identity">
          <p className="ci-sample__name">{sample.name}</p>
          <p className="ci-sample__subtitle">{sample.subtitle}</p>
          <dl className="ci-sample__scores">
            {sample.abilities.map((ability, i) => (
              <div key={ability}>
                <dt>{ability}</dt>
                <dd>{SAMPLE_SCORES[i]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="ci-sample__bottom">
        <div>
          <p className="eyebrow">{sample.traits}</p>
          <ul className="ci-sample__scribbles">
            <li />
            <li />
            <li />
          </ul>
        </div>
        <div>
          <p className="eyebrow">{sample.gear}</p>
          <ul className="ci-sample__list">
            {sample.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}

function Plate({ caption }: { caption: string }) {
  return (
    <figure className="ci-hatched ci-plate">
      <figcaption className="eyebrow">{caption}</figcaption>
    </figure>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const dict = await getDictionary();
  // Sin `title`: la portada usa el título por defecto del layout (el nombre del compendio).
  return pageMetadata("/", { description: dict.site.description });
}

export default async function Home() {
  const [locale, dict] = await Promise.all([getLocale(), getDictionary()]);
  const t = dict.home;
  const bestiary = href(locale, "/bestiary");
  return (
    <main>
      <section className="relative z-1 mt-6">
        <Waves style={{ bottom: 0, height: 230 }} />
        <div className="ci-container ci-hero__body">
          <div className="ci-hero__text">
            <div className="flex flex-wrap items-center gap-4">
              <Palette colors={["#2b2118", "#6b5a3e", "#8f3324", "#2f6462", "#f7f1e1"]} />
              <span className="eyebrow text-ink-soft">{t.eyebrow}</span>
            </div>
            <h1 className="display ci-hero__title">
              <span className="uppercase">{t.titleTop}</span>
              <br />
              <em className="font-normal italic">{t.titleBottom}</em>
            </h1>
            <Separator className="max-w-140" />
            <p className="ci-hero__lede">{t.lede}</p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <Link
                href={`${href(locale, "/characters")}?${GENERATE_PARAM[locale]}`}
                className={buttonVariants({ size: "lg", className: "bg-oxblood hover:bg-oxblood-hover" })}
              >
                {t.createCharacter}
              </Link>
              <a href="#tomes" className={buttonVariants({ variant: "link", size: "inline", className: "font-serif text-[19px] tracking-normal normal-case text-ink" })}>
                {t.openTomes} <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
          <div className="ci-hero__art">
            <div aria-hidden="true" className="ci-hero__compass">
              <CompassRose />
            </div>
            <SampleSheet sample={t.sample} />
          </div>
        </div>
      </section>

      <section id="tomes" aria-labelledby="tomes-title" className="ci-container mt-10 scroll-mt-6">
        <div className="ci-section-title">
          <h2 id="tomes-title" className="display ci-h2">
            {t.tomesTitle}
          </h2>
          <span className="eyebrow text-ink-soft">{t.tomesEyebrow}</span>
        </div>
        <div className="ci-tomes">
          {featured && (
            <div className="ci-tomes__featured">
              <FeaturedTomeCard tome={featured} />
            </div>
          )}
          {rest.map((tome) => (
            <TomeCard key={tome.id} tome={tome} />
          ))}
        </div>
      </section>

      <section aria-labelledby="bestiary-title" className="mt-24">
        <div className="ci-container">
          <div className="ci-section-title">
            <h2 id="bestiary-title" className="display ci-h2">
              {t.bestiaryTitle}
            </h2>
            <Link href={bestiary} className={buttonVariants({ variant: "link", size: "inline", className: "text-[13px]" })}>
              {t.allCreatures}
            </Link>
          </div>
        </div>

        <article className="ci-container mt-7">
          <Card surface="wash">
            <Waves style={{ top: 316, height: 140, opacity: 0.8 }} />
            <div className="ci-entry__row items-start">
              <div className="flex max-w-55 flex-[1_1_180px] flex-col gap-4">
                <Palette colors={["#2b2118", "#7a5a16", "#c8922e", "#e9dcb4", "#55676b"]} />
                <p className="eyebrow m-0 leading-[1.6] tracking-[0.12em] text-ink-medium">
                  {t.lamplighter.tags.map((tag, i) => (
                    <span key={tag}>
                      {i > 0 && <br />}
                      {tag}
                    </span>
                  ))}
                </p>
              </div>
              <Plate caption={t.plate} />
              <div className="flex min-w-0 flex-[1_1_340px] flex-col items-start gap-3.5 pt-2">
                <h3 className="display ci-h3-large">{t.lamplighter.name}</h3>
                <Separator />
                <p className="mono-caps max-w-[46ch]">{t.lamplighter.description}</p>
                <Link href={bestiary} className={buttonVariants({ variant: "outline" })}>
                  {t.openEntry}
                </Link>
              </div>
            </div>
            <div className="ci-entry__footer">
              <Thumbnails />
              <p className="ci-entry__note">{t.lamplighter.note}</p>
            </div>
          </Card>
        </article>

        <article className="ci-container mt-22">
          <div className="mb-5 flex flex-wrap items-end gap-x-7 gap-y-2">
            <h3 className="display ci-h3-large">{t.ashwalker.name}</h3>
            <Separator className="mb-3.5 w-auto flex-[1_1_120px]" />
            <span className="eyebrow mb-2 text-ink-soft">{t.ashwalker.tag}</span>
          </div>
          <Card surface="wash">
            <div className="ci-entry__row items-end pt-11 pb-7">
              <div className="flex min-w-0 flex-[1_1_300px] flex-col items-start gap-4 self-start">
                <Palette colors={["#3a342c", "#8c8474", "#cfc8b4", "#f4eede", "#8f3324"]} />
                <p className="mono-caps max-w-[42ch]">{t.ashwalker.description}</p>
                <Link href={bestiary} className={buttonVariants({ variant: "outline" })}>
                  {t.openEntry}
                </Link>
              </div>
              <Plate caption={t.plate} />
              <div aria-hidden="true" className="min-w-0 max-w-130 flex-[1_1_320px]">
                <SaltFlats />
              </div>
            </div>
            <div className="ci-entry__footer">
              <p className="ci-entry__note">{t.ashwalker.note}</p>
              <Thumbnails />
            </div>
          </Card>
        </article>
      </section>
    </main>
  );
}

function SaltFlats() {
  const veins = [
    "M30 400C22 320 66 276 48 200S76 96 40 24",
    "M58 400C70 330 34 282 62 214S110 128 98 52",
    "M92 400C76 336 132 292 114 226S86 134 142 70",
    "M128 400C146 338 100 300 130 236S186 150 168 36",
    "M170 400C152 344 208 296 190 222S162 118 216 58",
    "M206 400C224 332 180 290 212 220S262 132 246 84",
    "M246 400C232 340 284 300 268 232S242 140 300 44",
    "M286 400C300 346 262 304 290 240S340 160 326 96",
    "M326 400C310 338 362 296 346 226S318 124 372 62",
    "M364 400C380 342 340 298 370 232S420 146 404 30",
    "M404 400C390 348 440 306 424 240S398 150 452 88",
    "M442 400C456 340 418 300 446 236S494 156 482 72",
    "M480 400C468 346 508 310 496 250S478 170 512 110",
  ];
  return (
    <svg aria-hidden="true" viewBox="0 0 520 400" fill="none" stroke="#6b5a3e" strokeWidth={1} style={{ display: "block", width: "100%", height: "auto" }}>
      {veins.map((d) => (
        <path key={d} d={d} />
      ))}
      <path d="M0 392C80 372 150 398 240 380S400 366 520 388" />
      <path d="M0 378C90 356 170 384 250 364S410 350 520 372" strokeDasharray="30 8" />
      <circle cx="40" cy="24" r="3.5" />
      <circle cx="168" cy="36" r="3.5" />
      <circle cx="300" cy="44" r="3.5" />
      <circle cx="404" cy="30" r="3.5" />
      <circle cx="98" cy="52" r="2.5" fill="#6b5a3e" />
      <circle cx="216" cy="58" r="2.5" fill="#6b5a3e" />
      <circle cx="372" cy="62" r="2.5" fill="#6b5a3e" />
      <circle cx="482" cy="72" r="2.5" fill="#6b5a3e" />
    </svg>
  );
}
