"use client";

import { HojaDnd2024, type HojaValores } from "@repo/hoja";
import { FichaCivil } from "@repo/reglas";
import { Button } from "@repo/ui/components/button";
import { Label } from "@repo/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@repo/ui/components/native-select";
import { Separator } from "@repo/ui/components/separator";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/sheet";
import { Textarea } from "@repo/ui/components/textarea";
import { Sparkles } from "lucide-react";
import { useId, useState, useTransition, type SubmitEvent } from "react";
import { EDADES, ESPECIES, OFICIOS, TONOS } from "./contrato";
import { generarCivil } from "./generar";

const PARAMETROS = [
  { nombre: "especie", rotulo: "Especie", opciones: ESPECIES },
  { nombre: "oficio", rotulo: "Oficio", opciones: OFICIOS },
  { nombre: "edad", rotulo: "Edad", opciones: EDADES },
  { nombre: "tono", rotulo: "Tono", opciones: TONOS },
] as const;

export function Civiles({ abiertoInicial = false }: { abiertoInicial?: boolean }) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  const [valores, setValores] = useState<HojaValores>({});
  // Cambiar la key remonta la hoja con los valores nuevos como estado inicial.
  const [version, setVersion] = useState(0);
  const [resumen, setResumen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generando, iniciar] = useTransition();
  const idFormulario = useId();

  function cargar(nuevos: HojaValores, texto: string | null) {
    setValores(nuevos);
    setVersion((n) => n + 1);
    setResumen(texto);
  }

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = Object.fromEntries(new FormData(evento.currentTarget));
    setError(null);
    iniciar(async () => {
      const resultado = await generarCivil({ ...datos, semilla: Math.floor(Math.random() * 2 ** 31) });
      if (!resultado.ok) {
        setError(resultado.error);
        return;
      }
      try {
        // El servidor manda la ficha compacta; acá se calcula todo lo demás (pericias, CA, PG, ataques…).
        const ficha = FichaCivil.desdeApi(resultado.civil.ficha);
        if (ficha.avisos.length && process.env.NODE_ENV !== "production") console.warn("[civiles] avisos:", ficha.avisos);
        cargar(ficha.aHoja(), resultado.civil.resumen);
      } catch {
        setError("La ficha generada no es válida. Probá de nuevo.");
        return;
      }
      setAbierto(false);
    });
  }

  return (
    <>
      <div className="ci-contenedor flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-12 pb-8">
        <div className="flex max-w-[60ch] flex-col items-start gap-3">
          <span className="rotulo text-tinta-suave">Tomo principal</span>
          <h1 className="display ci-h2">Civiles</h1>
          <p className="m-0 text-[19px] leading-snug text-pretty">
            Gente común para tu mesa: describí a quién necesitás y el compendio completa su hoja. También podés llenarla a mano.
          </p>
          <p aria-live="polite" className="rotulo m-0 min-h-[1lh] text-acento">
            {resumen}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.keys(valores).length > 0 && (
            <Button variant="outline" onClick={() => cargar({}, null)}>
              Hoja en blanco
            </Button>
          )}
          <Button size="lg" onClick={() => setAbierto(true)}>
            <Sparkles aria-hidden="true" />
            Generar con IA
          </Button>
        </div>
      </div>

      {/* Pestaña fija en el borde derecho: el generador queda a mano aunque se baje por la hoja. */}
      <Button
        variant="default"
        onClick={() => setAbierto(true)}
        className="fixed top-1/2 right-0 z-40 hidden -translate-y-1/2 rounded-r-none px-3 py-5 [writing-mode:vertical-rl] md:inline-flex"
      >
        <Sparkles aria-hidden="true" className="rotate-90" />
        Generar con IA
      </Button>

      <main className="mx-auto max-w-[1100px] px-4 pb-6">
        <HojaDnd2024 key={version} inicial={valores} style={{ display: "flex", flexDirection: "column", gap: 32 }} />
      </main>

      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent side="right">
          <SheetHeader>
            <span className="rotulo text-tinta-suave">Generador</span>
            <SheetTitle>Nuevo civil</SheetTitle>
            <SheetDescription>
              Contá a quién buscás. Lo que dejes en «Que lo decida la IA» se inventa. Al generar se reemplaza lo que haya en la hoja.
            </SheetDescription>
          </SheetHeader>

          <form id={idFormulario} onSubmit={enviar} className="flex flex-col gap-5 px-6 py-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${idFormulario}-descripcion`}>Descripción</Label>
              <Textarea
                id={`${idFormulario}-descripcion`}
                name="descripcion"
                maxLength={500}
                rows={4}
                placeholder="Herrera tuerta de un pueblo minero, desconfía de los magos…"
              />
            </div>

            <Separator className="bg-sepia/40" />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {PARAMETROS.map((p) => (
                <div key={p.nombre} className="flex flex-col gap-2">
                  <Label htmlFor={`${idFormulario}-${p.nombre}`}>{p.rotulo}</Label>
                  <NativeSelect id={`${idFormulario}-${p.nombre}`} name={p.nombre} defaultValue="">
                    <NativeSelectOption value="">Que lo decida la IA</NativeSelectOption>
                    {p.opciones.map((o) => (
                      <NativeSelectOption key={o} value={o}>
                        {o}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </div>
              ))}
            </div>

            {error && (
              <p role="alert" className="m-0 text-acento">
                {error}
              </p>
            )}
          </form>

          <SheetFooter>
            <Button type="submit" form={idFormulario} size="lg" disabled={generando}>
              <Sparkles aria-hidden="true" />
              {generando ? "Generando…" : "Generar civil"}
            </Button>
            <p className="m-0 text-center text-[15px] text-tinta-suave">Versión de prueba: por ahora el generador no usa IA real.</p>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
