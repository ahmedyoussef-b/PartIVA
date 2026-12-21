// D-NET-GRAPH-WRITER-ABSENT — writer déterministe placement-graph.json.
// Source : loadGraphInput() + buildElectricalGraph() (aucune valeur inventée).
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { loadGraphInput } from '@/lib/net/graph-input';
import { buildElectricalGraph, type ElectricalGraph } from '@/lib/net/graph';

export function graphPath(projectId: string): string {
  return path.join(process.cwd(), 'data', 'pcb-flux', projectId, 'placement-graph.json');
}

export async function persistPlacementGraph(projectId: string): Promise<{ file: string; graph: ElectricalGraph }> {
  const input = await loadGraphInput(projectId);
  const graph = buildElectricalGraph(input);
  const file = graphPath(projectId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(graph, null, 2), 'utf8');
  return { file, graph };
}

export async function readPlacementGraph(projectId: string): Promise<ElectricalGraph | null> {
  try {
    const raw = await fs.readFile(graphPath(projectId), 'utf8');
    return JSON.parse(raw) as ElectricalGraph;
  } catch {
    return null;
  }
}
