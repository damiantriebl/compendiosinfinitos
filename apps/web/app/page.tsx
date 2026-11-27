import { buttonVariants } from "@repo/ui/components/button";
import { Card } from "@repo/ui/components/card";
import { Separator } from "@repo/ui/components/separator";
import Link from "next/link";
import { Ondas } from "./_compendio/FiltrosPergamino";
import { TarjetaDestacada, TarjetaTomo } from "./_compendio/Marco";
import { TOMOS } from "./_compendio/tomos";

const principal = TOMOS.find((t) => t.destacado);
const resto = TOMOS.filter((t) => !t.destacado);

function RosaDeLosVientos() {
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

function Paleta({ colores }: { colores: string[] }) {
  return (
    <div aria-hidden="true" className="ci-paleta">
      {colores.map((c) => (
        <span key={c} style={{ background: c }} />
      ))}
    </div>
  );
}

function Miniaturas() {
  return (
    <div aria-hidden="true" className="ci-miniaturas">
      <span className="ci-rayado" />
      <span className="ci-rayado" />
    </div>
  );
}

function Lamina() {
  return (
    <figure className="ci-rayado ci-lamina">
      <figcaption className="rotulo">Ilustración de la criatura</figcaption>
    </figure>
  );
}

export default function Inicio() {
  return (
    <main>
      <section className="relative z-1 mt-6">
        <Ondas style={{ bottom: 0, height: 230 }} />
        <div className="ci-contenedor ci-portada__cuerpo">
          <div className="ci-portada__texto">
            <div className="flex flex-wrap items-center gap-4">
              <Paleta colores={["#2b2118", "#6b5a3e", "#8f3324", "#2f6462", "#f7f1e1"]} />
              <span className="rotulo text-tinta-suave">Índice general</span>
            </div>
            <h1 className="display ci-portada__titulo">
              <span className="uppercase">Compendios</span>
              <br />
              <em className="font-normal italic">Infinitos</em>
            </h1>
            <Separator className="max-w-140" />
            <p className="ci-portada__bajada">
              Civiles, forja, herbolario, arcana y bestiario para tu mesa de rol, en un solo compendio.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/civiles?generar" className={buttonVariants({ size: "lg" })}>
                Crear un civil
              </Link>
              <a href="#tomos" className={buttonVariants({ variant: "outline", size: "lg" })}>
                Abrir los tomos
              </a>
            </div>
          </div>
          <div aria-hidden="true" className="ci-portada__rosa">
            <RosaDeLosVientos />
          </div>
        </div>
      </section>

      <section id="tomos" aria-labelledby="tomos-titulo" className="ci-contenedor mt-10 scroll-mt-6">
        <div className="ci-seccion-titulo">
          <h2 id="tomos-titulo" className="display ci-h2">
            Los tomos
          </h2>
          <span className="rotulo text-tinta-suave">Cinco tomos, un compendio</span>
        </div>
        {principal && <TarjetaDestacada tomo={principal} />}
        <div className="ci-tomos">
          {resto.map((t) => (
            <TarjetaTomo key={t.slug} tomo={t} />
          ))}
        </div>
      </section>

      <section aria-labelledby="bestiario-titulo" className="mt-24">
        <div className="ci-contenedor">
          <div className="ci-seccion-titulo">
            <h2 id="bestiario-titulo" className="display ci-h2">
              Del bestiario
            </h2>
            <Link href="/bestiario" className={buttonVariants({ variant: "link", size: "inline", className: "text-[13px]" })}>
              Ver todas las criaturas
            </Link>
          </div>
        </div>

        <article className="ci-contenedor mt-7">
          <Card superficie="aguada">
            <Ondas style={{ top: 316, height: 140, opacity: 0.8 }} />
            <div className="ci-ficha__fila items-start">
              <div className="flex max-w-55 flex-[1_1_180px] flex-col gap-4">
                <Paleta colores={["#2b2118", "#7a5a16", "#c8922e", "#e9dcb4", "#55676b"]} />
                <p className="rotulo m-0 leading-[1.6] tracking-[0.12em] text-tinta-media">
                  Espíritu menor
                  <br />
                  Caminos y cruces
                  <br />
                  Activa al anochecer
                </p>
              </div>
              <Lamina />
              <div className="flex min-w-0 flex-[1_1_340px] flex-col items-start gap-3.5 pt-2">
                <h3 className="display ci-h3-grande">Farolera</h3>
                <Separator />
                <p className="ficha-texto max-w-[46ch]">
                  Enciende los faroles de los cruces que ya nadie recuerda. Quien sigue su luz siempre llega, aunque no adonde quería.
                </p>
                <Link href="/bestiario" className={buttonVariants({ variant: "outline" })}>
                  Abrir ficha
                </Link>
              </div>
            </div>
            <div className="ci-ficha__pie">
              <Miniaturas />
              <p className="ci-ficha__nota">
                No ataca si se la saluda por su oficio. Acepta aceite, mecha o una historia a cambio de señalar el camino; miente una vez
                por viajero, y nunca avisa cuál.
              </p>
            </div>
          </Card>
        </article>

        <article className="ci-contenedor mt-22">
          <div className="mb-5 flex flex-wrap items-end gap-x-7 gap-y-2">
            <h3 className="display ci-h3-grande">Cenizo</h3>
            <Separator className="mb-3.5 w-auto flex-[1_1_120px]" />
            <span className="rotulo mb-2 text-tinta-suave">Bestia mayor · Salinas</span>
          </div>
          <Card superficie="aguada">
            <div className="ci-ficha__fila items-end pt-11 pb-7">
              <div className="flex min-w-0 flex-[1_1_300px] flex-col items-start gap-4 self-start">
                <Paleta colores={["#3a342c", "#8c8474", "#cfc8b4", "#f4eede", "#8f3324"]} />
                <p className="ficha-texto max-w-[42ch]">
                  Camina sobre la sal sin dejar huella. Las caravanas le dejan agua dulce en los mojones para que no las siga.
                </p>
                <Link href="/bestiario" className={buttonVariants({ variant: "outline" })}>
                  Abrir ficha
                </Link>
              </div>
              <Lamina />
              <div aria-hidden="true" className="min-w-0 max-w-130 flex-[1_1_320px]">
                <Salinas />
              </div>
            </div>
            <div className="ci-ficha__pie">
              <p className="ci-ficha__nota">
                Ve por el temblor del suelo, no por los ojos. Quien se queda quieto es, para él, parte del paisaje.
              </p>
              <Miniaturas />
            </div>
          </Card>
        </article>
      </section>
    </main>
  );
}

function Salinas() {
  const vetas = [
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
      {vetas.map((d) => (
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
