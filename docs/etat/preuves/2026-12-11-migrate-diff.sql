-- AlterTable
ALTER TABLE "pcb_checkpoints" ADD COLUMN     "cdcVersion" INTEGER DEFAULT 1,
ADD COLUMN     "commentaires" TEXT,
ADD COLUMN     "criteresValides" JSONB;

-- AlterTable
ALTER TABLE "pcb_routing_attempts" ALTER COLUMN "tracks" DROP DEFAULT,
ALTER COLUMN "violations" DROP DEFAULT,
ALTER COLUMN "placement" DROP DEFAULT,
ALTER COLUMN "routing" DROP DEFAULT;

-- CreateTable
CREATE TABLE "cdc_documents" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "statut" TEXT NOT NULL DEFAULT 'EN_REVISION',
    "texte" TEXT NOT NULL DEFAULT '',
    "dateValidation" TIMESTAMP(3),
    "utilisateurValidation" TEXT,
    "sourceCitations" JSONB,
    "projectContextJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cdc_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cdc_selections" (
    "id" TEXT NOT NULL,
    "cdcDocumentId" TEXT NOT NULL,
    "criterionId" TEXT NOT NULL,
    "optionSelectionnee" TEXT NOT NULL,
    "justification" TEXT,
    "dateSelection" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cdc_selections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rule_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rule_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "formula" TEXT,
    "inputs" JSONB,
    "outputs" JSONB,
    "constraints" TEXT,
    "source" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "categoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cdc_documents_projectId_key" ON "cdc_documents"("projectId");

-- CreateIndex
CREATE INDEX "cdc_selections_cdcDocumentId_idx" ON "cdc_selections"("cdcDocumentId");

-- CreateIndex
CREATE UNIQUE INDEX "rule_categories_name_key" ON "rule_categories"("name");

-- CreateIndex
CREATE INDEX "rules_categoryId_idx" ON "rules"("categoryId");

-- AddForeignKey
ALTER TABLE "pcb_routing_attempts" ADD CONSTRAINT "pcb_routing_attempts_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "pcb_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cdc_selections" ADD CONSTRAINT "cdc_selections_cdcDocumentId_fkey" FOREIGN KEY ("cdcDocumentId") REFERENCES "cdc_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rules" ADD CONSTRAINT "rules_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "rule_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;
