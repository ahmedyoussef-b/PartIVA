import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/generated/prisma/client';

export const AUTO_RESET_PREFIX = 'auto-reset-';
export const AUTO_RESET_RETENTION = 10;

export async function createCheckpoint(
  projectId: string,
  label: string,
  tx?: Prisma.TransactionClient,
) {
  const client = tx ?? prisma;
  const project = await client.pcbProject.findUnique({
    where: { id: projectId },
    include: {
      requirements: true,
      components: { include: { pins: true } },
      nets: true,
    },
  });

  if (!project) {
    throw new Error(`Projet ${projectId} introuvable`);
  }

  const snapshot = {
    requirements: project.requirements,
    components: project.components,
    nets: project.nets,
    createdAt: new Date().toISOString(),
  };

  return client.pcbCheckpoint.create({
    data: {
      projectId,
      label,
      snapshot: JSON.parse(JSON.stringify(snapshot)),
    },
  });
}

/**
 * Rétention des snapshots automatiques `auto-reset-*` : garde les
 * AUTO_RESET_RETENTION plus récents, supprime les suivants.
 * Les snapshots manuels (labels libres, `accomplished`) ne sont jamais purgés.
 */
export async function purgeAutoCheckpoints(
  projectId: string,
  tx?: Prisma.TransactionClient,
): Promise<number> {
  const client = tx ?? prisma;
  const autos = await client.pcbCheckpoint.findMany({
    where: { projectId, label: { startsWith: AUTO_RESET_PREFIX } },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  const toDelete = autos.slice(AUTO_RESET_RETENTION);
  if (toDelete.length === 0) return 0;
  const result = await client.pcbCheckpoint.deleteMany({
    where: { id: { in: toDelete.map((c) => c.id) } },
  });
  return result.count;
}

export async function rollbackToCheckpoint(checkpointId: string) {
  const checkpoint = await prisma.pcbCheckpoint.findUnique({
    where: { id: checkpointId },
  });

  if (!checkpoint) {
    throw new Error(`Checkpoint ${checkpointId} introuvable`);
  }

  const snapshot = checkpoint.snapshot as {
    requirements: unknown[];
    components: unknown[];
    nets: unknown[];
  };

  await prisma.$transaction(async (tx) => {
    await tx.pcbRequirement.deleteMany({ where: { projectId: checkpoint.projectId } });
    await tx.pcbComponent.deleteMany({ where: { projectId: checkpoint.projectId } });
    await tx.pcbNet.deleteMany({ where: { projectId: checkpoint.projectId } });

    for (const r of snapshot.requirements) {
      await tx.pcbRequirement.create({
        data: { ...(r as object), projectId: checkpoint.projectId } as never,
      });
    }
    for (const c of snapshot.components) {
      await tx.pcbComponent.create({
        data: { ...(c as object), projectId: checkpoint.projectId } as never,
      });
    }
    for (const n of snapshot.nets) {
      await tx.pcbNet.create({
        data: { ...(n as object), projectId: checkpoint.projectId } as never,
      });
    }
  });

  return checkpoint;
}
