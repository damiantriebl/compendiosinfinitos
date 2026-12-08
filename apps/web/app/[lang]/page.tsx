import { GENERATE_PARAM, href } from "@repo/i18n";
import { buttonVariants } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import { Separator } from "@repo/ui/components/separator";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Waves } from "./_compendium/decorations";
import { FeaturedTomeCard, TomeIndex } from "./_compendium/frame";
import { TOMES } from "./_compendium/tomes";
import { getDictionary, getLocale, pageMetadata } from "./dictionaries";

const featured = TOMES.find((t) => t.featured);
const rest = TOMES.filter((t) => !t.featured);

function CompassRose() {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 520" fill="none" stroke="var(--sepia)" strokeWidth={1} className="block h-auto w-full">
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
      <g stroke="var(--ink)" strokeWidth={1.4} strokeLinejoin="round">
        <path d="M260 190L320.6 225V295L260 330L199.4 295V225Z" fill="var(--paper)" />
        <path d="M260 218L296.4 281H223.6Z" />
        <path d="M260 190V218M260 218L320.6 225M260 218L199.4 225M296.4 281L320.6 225M296.4 281L320.6 295M296.4 281L260 330M223.6 281L199.4 225M223.6 281L199.4 295M223.6 281L260 330" />
      </g>
      <circle cx="260" cy="8" r="5" fill="var(--ink)" stroke="none" />
      <circle cx="51.6" cy="370.8" r="7" fill="var(--oxblood)" stroke="none" />
      <circle cx="455.7" cy="392" r="4" fill="var(--ink)" stroke="none" />
      <circle cx="149.7" cy="149.7" r="4.5" fill="var(--paper)" stroke="var(--ink)" />
    </svg>
  );
}

interface Sample {
  caption: string;
  name: string;
  subtitle: string;
  abilities: string[];
  gear: string;
  items: string[];
}

/** Puntajes de ejemplo, en el orden de `abilities` (STR, DEX, CON, INT, WIS, CHA). */
const SAMPLE_SCORES = [12, 16, 13, 11, 15, 14];

/**
 * Hoja de personaje de muestra apoyada sobre el pergamino: un personaje ya escrito, con sus puntajes y su equipo.
 * Es decorativa (`aria-hidden`): no trae nada que la página no diga.
 */
function SampleSheet({ sample }: { sample: Sample }) {
  return (
    <figure aria-hidden="true" className="ci-sample">
      <span className="surface-torn ci-sample__paper" />
      <figcaption className="ci-sample__caption typed-label">{sample.caption}</figcaption>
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
      <div className="ci-sample__gear">
        <p className="typed-label">{sample.gear}</p>
        <ul className="ci-sample__list">
          {sample.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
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
            <h1 className="display ci-hero__title">
              {t.titleTop}
              <br />
              {t.titleBottom}
            </h1>
            <Separator className="max-w-140" />
            <p className="ci-hero__lede">{t.lede}</p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <Link
                href={`${href(locale, "/characters")}?${GENERATE_PARAM[locale]}`}
                className={buttonVariants({ size: "lg", className: "border-oxblood bg-oxblood hover:border-oxblood-hover hover:bg-oxblood-hover" })}
              >
                {t.createCharacter}
              </Link>
              <a href="#tomes" className={buttonVariants({ variant: "link", size: "inline", className: "text-[19px] text-ink hover:text-oxblood" })}>
                {t.openTomes}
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
        </div>
        <div className="ci-tomes">
          {featured && <FeaturedTomeCard tome={featured} />}
          <TomeIndex tomes={rest} labelledBy="tomes-title" />
        </div>
      </section>

      <section aria-labelledby="bestiary-title" className="mt-24">
        <div className="ci-container">
          <div className="ci-section-title">
            <h2 id="bestiary-title" className="display ci-h2">
              {t.bestiaryTitle}
            </h2>
            <Link href={bestiary} className={buttonVariants({ variant: "link", size: "inline" })}>
              {t.allCreatures}
            </Link>
          </div>
        </div>

        <article className="ci-container mt-7">
          <Card surface="wash">
            <Waves style={{ bottom: 0, height: 110, opacity: 0.7 }} />
            <div className="ci-entry ci-entry--portrait pb-28">
              <div className="flex min-w-0 flex-col gap-4">
                <h3 className="display ci-h3-large">{t.lamplighter.name}</h3>
                <ul className="ci-entry__tags typed-label">
                  {t.lamplighter.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>
              </div>
              {/* La lámina va entre los rasgos y el texto; el webp ya trae el fondo transparente. */}
              <figure className="ci-entry__portrait">
                <Image src="/lamplighter.webp" width={512} height={768} sizes="(max-width: 860px) 220px, 260px" alt={t.lamplighter.portraitAlt} />
              </figure>
              <div className="flex min-w-0 flex-col items-start gap-5">
                <p className="ci-entry__lead">{t.lamplighter.description}</p>
                <p className="ci-entry__note">{t.lamplighter.note}</p>
                <Link href={bestiary} className={buttonVariants({ variant: "outline" })}>
                  {t.openEntry}
                </Link>
              </div>
            </div>
          </Card>
        </article>

        <article className="ci-container mt-22">
          <div className="mb-5 flex flex-wrap items-end gap-x-7 gap-y-2">
            <h3 className="display ci-h3-large">{t.ashwalker.name}</h3>
            <Separator className="mb-3.5 w-auto flex-[1_1_120px]" />
            <span className="typed-label mb-2 text-ink-medium">{t.ashwalker.tag}</span>
          </div>
          <Card surface="wash">
            <div className="ci-entry ci-entry--art">
              <div className="flex min-w-0 flex-col items-start gap-5">
                <p className="ci-entry__lead">{t.ashwalker.description}</p>
                <p className="ci-entry__note">{t.ashwalker.note}</p>
                <Link href={bestiary} className={buttonVariants({ variant: "outline" })}>
                  {t.openEntry}
                </Link>
              </div>
              <div aria-hidden="true" className="w-full max-w-130 justify-self-end">
                <SaltFlats />
              </div>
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
    <svg aria-hidden="true" viewBox="0 0 520 400" fill="none" stroke="var(--sepia)" strokeWidth={1} className="block h-auto w-full">
      {veins.map((d) => (
        <path key={d} d={d} />
      ))}
      <path d="M0 392C80 372 150 398 240 380S400 366 520 388" />
      <path d="M0 378C90 356 170 384 250 364S410 350 520 372" strokeDasharray="30 8" />
      <circle cx="40" cy="24" r="3.5" />
      <circle cx="168" cy="36" r="3.5" />
      <circle cx="300" cy="44" r="3.5" />
      <circle cx="404" cy="30" r="3.5" />
      <circle cx="98" cy="52" r="2.5" fill="var(--sepia)" />
      <circle cx="216" cy="58" r="2.5" fill="var(--sepia)" />
      <circle cx="372" cy="62" r="2.5" fill="var(--sepia)" />
      <circle cx="482" cy="72" r="2.5" fill="var(--sepia)" />
    </svg>
  );
}
