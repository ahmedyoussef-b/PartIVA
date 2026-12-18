-- CreateTable
CREATE TABLE "rule_applications" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "projectId" TEXT,
    "inputs" JSONB,
    "outputs" JSONB,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedBy" TEXT,

    CONSTRAINT "rule_applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rule_validations" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "testCase" JSONB,
    "expectedOutput" JSONB,
    "actualOutput" JSONB,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "testedAt" TIMESTAMP(3),

    CONSTRAINT "rule_validations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cdc_references" (
    "id" TEXT NOT NULL,
    "function" TEXT,
    "name" TEXT NOT NULL,
    "context" TEXT,
    "sourceUrl" TEXT,
    "version" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cdc_references_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rule_applications_ruleId_idx" ON "rule_applications"("ruleId");

-- CreateIndex
CREATE INDEX "rule_applications_projectId_idx" ON "rule_applications"("projectId");

-- CreateIndex
CREATE INDEX "rule_validations_ruleId_idx" ON "rule_validations"("ruleId");

-- AddForeignKey
ALTER TABLE "rule_applications" ADD CONSTRAINT "rule_applications_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rule_validations" ADD CONSTRAINT "rule_validations_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;
