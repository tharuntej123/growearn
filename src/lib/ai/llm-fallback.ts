// Decides whether an LLM error should try a fallback model or fail right away.

export class LLMFallbackPolicy {
  public static shouldTriggerFallback(statusCodeOrError: number | Error): boolean {
    if (typeof statusCodeOrError === 'number') {
      const code = statusCodeOrError;
      // Do not hide client or auth errors behind a fallback model.
      if (code === 400 || code === 401 || code === 403 || code === 404 || code === 422) {
        return false;
      }
      // Retry transient 429 and 5xx errors on a fallback model.
      if (code === 429 || (code >= 500 && code <= 599)) {
        return true;
      }
      return false;
    }

    const err = statusCodeOrError;
    const msg = (err.message || '').toLowerCase();

    if (msg.includes('401') || msg.includes('unauthorized') || msg.includes('invalid_api_key')) {
      return false;
    }
    if (msg.includes('400') || msg.includes('bad_request')) {
      return false;
    }

    if (
      msg.includes('429') ||
      msg.includes('rate_limit') ||
      msg.includes('timeout') ||
      msg.includes('timed out') ||
      msg.includes('etimedout') ||
      msg.includes('econnreset') ||
      msg.includes('500') ||
      msg.includes('502') ||
      msg.includes('503') ||
      msg.includes('504')
    ) {
      return true;
    }

    return false;
  }
}
