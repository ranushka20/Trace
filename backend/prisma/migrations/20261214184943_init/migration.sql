-- CreateTable
CREATE TABLE "Collection" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "baseUrl" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Collection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiRequest" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT 'GET',
    "url" TEXT NOT NULL DEFAULT '',
    "collectionId" TEXT,
    "params" JSONB NOT NULL DEFAULT '[]',
    "headers" JSONB NOT NULL DEFAULT '[]',
    "bodyMode" TEXT NOT NULL DEFAULT 'none',
    "bodyText" TEXT NOT NULL DEFAULT '',
    "auth" JSONB NOT NULL DEFAULT '{"type":"none","token":"","keyName":"X-API-Key","keyValue":"","keyIn":"header","username":"","password":""}',
    "timeoutMs" INTEGER NOT NULL DEFAULT 15000,
    "followRedirects" BOOLEAN NOT NULL DEFAULT true,
    "trackSchemaBaseline" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApiRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExecutionRecord" (
    "id" TEXT NOT NULL,
    "requestId" TEXT,
    "requestName" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "statusCode" INTEGER,
    "statusText" TEXT,
    "success" BOOLEAN NOT NULL,
    "errorMessage" TEXT,
    "durationMs" INTEGER NOT NULL,
    "ttfbMs" INTEGER,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "responseHeaders" JSONB NOT NULL DEFAULT '{}',
    "responseBody" TEXT,
    "responseContentType" TEXT,
    "anomalyLabel" TEXT NOT NULL DEFAULT 'insufficient_data',
    "anomalyScore" DOUBLE PRECISION,
    "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExecutionRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchemaSnapshot" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "executionId" TEXT,
    "isBaseline" BOOLEAN NOT NULL DEFAULT false,
    "schemaTree" JSONB NOT NULL,
    "fieldCount" INTEGER NOT NULL DEFAULT 0,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchemaSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchemaDiff" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "executionId" TEXT,
    "baselineSnapshotId" TEXT NOT NULL,
    "candidateSnapshotId" TEXT NOT NULL,
    "addedCount" INTEGER NOT NULL,
    "removedCount" INTEGER NOT NULL,
    "changedCount" INTEGER NOT NULL,
    "breakingCount" INTEGER NOT NULL,
    "changes" JSONB NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SchemaDiff_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExecutionRecord_requestId_executedAt_idx" ON "ExecutionRecord"("requestId", "executedAt");

-- CreateIndex
CREATE INDEX "ExecutionRecord_executedAt_idx" ON "ExecutionRecord"("executedAt");

-- CreateIndex
CREATE INDEX "SchemaSnapshot_requestId_isBaseline_idx" ON "SchemaSnapshot"("requestId", "isBaseline");

-- CreateIndex
CREATE INDEX "SchemaSnapshot_requestId_capturedAt_idx" ON "SchemaSnapshot"("requestId", "capturedAt");

-- CreateIndex
CREATE INDEX "SchemaDiff_requestId_detectedAt_idx" ON "SchemaDiff"("requestId", "detectedAt");

-- CreateIndex
CREATE INDEX "SchemaDiff_detectedAt_idx" ON "SchemaDiff"("detectedAt");

-- AddForeignKey
ALTER TABLE "ApiRequest" ADD CONSTRAINT "ApiRequest_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "Collection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExecutionRecord" ADD CONSTRAINT "ExecutionRecord_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ApiRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemaSnapshot" ADD CONSTRAINT "SchemaSnapshot_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ApiRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchemaDiff" ADD CONSTRAINT "SchemaDiff_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "ApiRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
