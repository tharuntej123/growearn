import { logger } from '@/lib/logger';
// pgvector retriever that enforces per-role source filters and logs candidate lookups.

import { BaseRetriever, BaseRetrieverInput } from '@langchain/core/retrievers';
import { Document } from '@langchain/core/documents';
import { generateEmbedding } from './embeddings';
import { PgVectorStore, DocumentChunkRecord } from './vector-store';
import { prisma } from '@/lib/prisma';
import { normalizeRole } from '@/lib/auth';

export const ROLE_ALLOWED_SOURCE_TYPES: Record<string, string[]> = {
  LEARNER: ['course', 'mentor', 'job'],
  FREELANCER: ['course', 'mentor', 'job'],
  MENTOR: ['course', 'mentor', 'job'],
  COMPANY: ['candidate', 'course', 'mentor', 'job'],
  ADMIN: ['candidate', 'course', 'mentor', 'job'],
};

export interface VectorRetrieverOptions extends BaseRetrieverInput {
  topK?: number;
  sourceType?: string;
  minSimilarity?: number;
  mode?: 'vector' | 'hybrid';
  userRole?: string;
  userId?: string;
  isVerifiedCompany?: boolean;
}

export class PgVectorRetriever extends BaseRetriever {
  lc_namespace = ['growearn', 'retrievers', 'pgvector'];

  private topK: number;
  private sourceType?: string;
  private minSimilarity: number;
  public mode: 'vector' | 'hybrid';
  public userRole: string;
  public userId?: string;
  public isVerifiedCompany: boolean;

  constructor(options: VectorRetrieverOptions = {}) {
    super(options);
    this.topK = options.topK ?? 5;
    this.sourceType = options.sourceType;
    this.minSimilarity = options.minSimilarity ?? 0.0;
    this.mode = options.mode ?? 'hybrid';
    try {
      this.userRole = normalizeRole(options.userRole);
    } catch {
      this.userRole = 'LEARNER';
    }
    this.userId = options.userId;
    this.isVerifiedCompany = options.isVerifiedCompany ?? true;
  }

  async _getRelevantDocuments(query: string): Promise<Document[]> {
    const records = await this.retrieveRecords(query);

    return records.map(
      (r) =>
        new Document({
          pageContent: r.content,
          metadata: {
            id: r.id,
            source: r.source,
            sourceType: r.sourceType,
            similarity: r.similarity,
            ...r.metadata,
          },
        })
    );
  }

  async retrieveRecords(query: string): Promise<DocumentChunkRecord[]> {
    if (!query || query.trim().length === 0) {
      return [];
    }

    let allowedSources = [...(ROLE_ALLOWED_SOURCE_TYPES[this.userRole] || ['course', 'mentor', 'job'])];
    // Unverified companies cannot query candidate profiles.
    if (this.userRole === 'COMPANY' && !this.isVerifiedCompany) {
      allowedSources = allowedSources.filter((s) => s !== 'candidate');
    }
    let effectiveFilter: string | string[] | undefined = undefined;

    if (this.sourceType && this.sourceType.trim() !== '') {
      if (!allowedSources.includes(this.sourceType)) {
        return [];
      }
      effectiveFilter = this.sourceType;
    } else {
      // Keep candidate chunks out of general queries for roles without candidate access.
      if (!allowedSources.includes('candidate')) {
        effectiveFilter = allowedSources;
      }
    }

    const queryEmbedding = await generateEmbedding(query);
    const results =
      this.mode === 'hybrid'
        ? await PgVectorStore.hybridSearch(query, queryEmbedding, this.topK, effectiveFilter)
        : await PgVectorStore.similaritySearch(queryEmbedding, this.topK, effectiveFilter);

    const filtered =
      this.minSimilarity > 0
        ? results.filter((r) => (r.similarity ?? 0) >= this.minSimilarity)
        : results;

    // Scrub candidate contact fields before returning any chunk.
    filtered.forEach((r) => {
      if (r.sourceType === 'candidate' && r.metadata) {
        delete (r.metadata as Record<string, any>).email;
        delete (r.metadata as Record<string, any>).phone;
        delete (r.metadata as Record<string, any>).address;
      }
    });

    const candidateChunks = filtered.filter((r) => r.sourceType === 'candidate');
    if (candidateChunks.length > 0 && (this.userRole === 'COMPANY' || this.userRole === 'ADMIN')) {
      try {
        await prisma.auditLog.create({
          data: {
            userId: this.userId || null,
            action: 'CANDIDATE_SEARCH_RETRIEVAL',
            resource: 'DocumentChunk',
            details: {
              query,
              candidateCount: candidateChunks.length,
              candidateIds: candidateChunks.map((c) => c.metadata?.userId || c.id),
              role: this.userRole,
            },
          },
        });
      } catch (auditErr) {
        logger.error('[PgVectorRetriever] Failed to record candidate retrieval audit:', auditErr);
      }
    }

    return filtered;
  }

  static formatDocsForPrompt(docs: DocumentChunkRecord[] | Document[]): string {
    if (!docs || docs.length === 0) {
      return 'No relevant context documents found in the database.';
    }

    return docs
      .map((doc, idx) => {
        const content = 'pageContent' in doc ? doc.pageContent : doc.content;
        const source =
          'metadata' in doc && doc.metadata?.source
            ? doc.metadata.source
            : (doc as DocumentChunkRecord).source || 'Database';
        const similarity =
          'metadata' in doc && doc.metadata?.similarity !== undefined
            ? doc.metadata.similarity
            : (doc as DocumentChunkRecord).similarity;
        const scoreInfo = similarity !== undefined ? ` [Similarity: ${similarity}]` : '';

        return `[Source ${idx + 1}: ${source}${scoreInfo}]\n${content.trim()}`;
      })
      .join('\n\n---\n\n');
  }
}
