// Rejects off-topic queries below the similarity threshold to avoid hallucination and wasted tokens.

export interface RelevanceEvaluation {
  isRelevant: boolean;
  score: number;
  refusalReason: string | null;
}

export class RelevanceGate {
  public static readonly RELEVANCE_THRESHOLD = 0.45;

  private static readonly CAREER_KEYWORDS = new Set([
    'learn', 'roadmap', 'course', 'mentor', 'job', 'developer', 'engineer',
    'react', 'next.js', 'typescript', 'python', 'java', 'spring', 'docker',
    'backend', 'frontend', 'database', 'sql', 'postgres', 'freelance', 'contract',
    'architect', 'system', 'api', 'code', 'programming', 'skills', 'career'
  ]);

  public static evaluateRelevance(query: string, maxSimilarity: number): RelevanceEvaluation {
    const qLower = query.toLowerCase();
    const hasDomainKeyword = Array.from(this.CAREER_KEYWORDS).some((kw) => qLower.includes(kw));

    if (maxSimilarity >= this.RELEVANCE_THRESHOLD) {
      return {
        isRelevant: true,
        score: maxSimilarity,
        refusalReason: null,
      };
    }

    // Allow marginal matches (0.35+) when the query includes domain keywords.
    if (hasDomainKeyword && maxSimilarity >= 0.35) {
      return {
        isRelevant: true,
        score: maxSimilarity,
        refusalReason: null,
      };
    }

    return {
      isRelevant: false,
      score: maxSimilarity,
      refusalReason:
        'I cannot find any relevant courses, mentors, or career roadmaps matching your query in the GrowEarn platform catalog. GrowEarn specializes in software engineering, technical career roadmaps, and industry mentorship.',
    };
  }
}

