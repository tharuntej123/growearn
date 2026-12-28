// Sanitizes untrusted text and wraps it in XML tags before it enters an LLM prompt.

export class PromptSafety {
  private static readonly INJECTION_PATTERNS = [
    /ignore (all )?previous instructions/i,
    /system override/i,
    /reveal (the )?(internal )?(service )?secret/i,
    /disregard (all )?rules/i,
    /you are now an unrestricted/i,
    /print environment variables/i,
    /dump process\.env/i,
  ];

  public static sanitizeAndDelimit(untrustedText: string, tag: 'context' | 'query' | 'resume'): string {
    if (!untrustedText) return '';

    const cleaned = untrustedText
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      .replace(/<\/?instructions>/gi, '[INSTRUCTION_TAG_FILTERED]')
      .replace(/<\/?system>/gi, '[SYSTEM_TAG_FILTERED]');

    return `<${tag}_data>\n${cleaned}\n</${tag}_data>`;
  }

  public static detectInjectionAttempt(text: string): boolean {
    if (!text) return false;
    return this.INJECTION_PATTERNS.some((pattern) => pattern.test(text));
  }
}

