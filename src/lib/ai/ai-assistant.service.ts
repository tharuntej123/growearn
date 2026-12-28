import { ProductionRAGChain, GroundedRAGResult } from './rag-chain';
import { UserAIContext } from '@/services/user-context.service';

export interface AssistantAnswerOutput extends GroundedRAGResult {
  directAnswer: string; // Kept for older UI callers.
}

export class AIAssistantService {
  static async answer(
    question: string,
    userContext?: UserAIContext | null
  ): Promise<AssistantAnswerOutput> {
    const ragResult = await ProductionRAGChain.execute(question, userContext);

    return {
      ...ragResult,
      directAnswer: ragResult.answer,
    };
  }
}
