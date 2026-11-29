// Diagnostic des dépendances PCB sur le poste qui exécute le sidecar Tauri.
// Pur côté logique, mais lit le disque/PATH : réservé au mode PARTIVA_DESKTOP=1.

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { detectKicadCli } from './kicad-cli-adapter';
import { detectKicadPython } from './kicad-bridge';

const execFileAsync = promisify(execFile);

export interface PrerequisiteItem {
  id: string;
  label: string;
  ok: boolean;
  required: boolean;
  detail: string;
  hint?: string;
}

export interface PrerequisiteReport {
  items: PrerequisiteItem[];
  ready: boolean;
  missing: string[];
}

export function resolveFreeroutingJar(): string | null {
  const configured = process.env.FREEROUTING_JAR?.trim();
  if (configured) return configured;
  const candidates = [
    path.join(process.cwd(), 'tools', 'freerouting.jar'),
    path.join(process.cwd(), 'desktop', 'tools', 'freerouting.jar'),
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? null;
}

export function resolveJavaBinary(): string {
  const configured = process.env.FREEROUTING_JAVA?.trim();
  if (configured) return configured;
  const candidates = [
    'C:/Program Files/Eclipse Adoptium/jdk-25.0.5.10002-hotspot/bin/java.exe',
    'C:/Program Files/Eclipse Adoptium/jdk-21.0.13.10002-hotspot/bin/java.exe',
  ];
  return candidates.find((candidate) => existsSync(candidate)) ?? 'java';
}

export function footprintsRoot(): string {
  return (
    process.env.PARTIVA_KICAD_FOOTPRINTS_ROOT?.trim() ||
    'C:/Program Files/KiCad/10.0/share/kicad/footprints'
  );
}

async function javaWorks(): Promise<boolean> {
  try {
    await execFileAsync(resolveJavaBinary(), ['-version'], { timeout: 5000 });
    return true;
  } catch {
    // `java -version` écrit souvent sur stderr mais retourne 0 ; tout échec
    // d'exécution signifie que Java n'est pas utilisable.
    return false;
  }
}

export async function checkDevicePrerequisites(): Promise<PrerequisiteReport> {
  const cli = await detectKicadCli();
  const python = await detectKicadPython();
  const root = footprintsRoot();
  const jar = resolveFreeroutingJar();
  const javaOk = await javaWorks();

  const items: PrerequisiteItem[] = [
    {
      id: 'kicad-cli',
      label: 'KiCad 10 — kicad-cli (DRC, Gerbers, GLB)',
      ok: !!cli,
      required: true,
      detail: cli ?? 'Introuvable',
      hint: 'Installez KiCad 10.0.x ou définissez PARTIVA_KICAD_CLI.',
    },
    {
      id: 'kicad-python',
      label: 'Python pcbnew (placement)',
      ok: !!python,
      required: true,
      detail: python ?? 'Introuvable',
      hint: 'Installez KiCad 10.0.x ou définissez PARTIVA_KICAD_PYTHON.',
    },
    {
      id: 'footprints',
      label: 'Bibliothèques d’empreintes KiCad',
      ok: existsSync(root),
      required: true,
      detail: root,
      hint: 'Installez les bibliothèques avec KiCad ou définissez PARTIVA_KICAD_FOOTPRINTS_ROOT.',
    },
    {
      id: 'java',
      label: 'Java 17/21/25 (Freerouting)',
      ok: javaOk,
      required: false,
      detail: resolveJavaBinary(),
      hint: 'Installez Temurin ou définissez FREEROUTING_JAVA.',
    },
    {
      id: 'freerouting-jar',
      label: 'freerouting.jar (routage avancé)',
      ok: !!jar,
      required: false,
      detail: jar ?? 'Absent de tools/',
      hint: 'Déposez freerouting.jar dans tools/ ou définissez FREEROUTING_JAR.',
    },
  ];

  const missing = items.filter((item) => item.required && !item.ok).map((item) => item.id);
  return { items, ready: missing.length === 0, missing };
}
