import dotenv from 'dotenv';
dotenv.config();

export class AIConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AIConfigurationError';
  }
}

export interface AIProviderConfig {
  apiKey?: string;
  model: string;
  maxOutputTokens: number;
  timeoutMs: number;
  temperature: number;
  maxRetries: number;
  staleDays: number;
}

/**
 * Centralized Claude & AI Research configuration.
 * Adheres to Zero-Capital principles and strict security isolation.
 */
export const AI_CONFIG: AIProviderConfig = {
  // Default to Claude 3.5 Sonnet / 3.7 Sonnet as the primary high-reasoning intelligence model
  model: process.env.ANTHROPIC_MODEL || 'claude-3-7-sonnet-20250219',
  maxOutputTokens: Number(process.env.ANTHROPIC_MAX_TOKENS) || 4096,
  timeoutMs: Number(process.env.ANTHROPIC_TIMEOUT_MS) || 30000,
  temperature: 0.2, // Low temperature for high factual adherence and structured output validity
  maxRetries: 2, // Transient retry limit
  staleDays: Number(process.env.RESEARCH_STALE_DAYS) || 14, // Research stays fresh for 14 days by default
};

/**
 * Safely fetches the Anthropic API key without logging or exposing it.
 * In development without a key, throws an AIConfigurationError.
 */
export function getAnthropicApiKey(): string {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || key.trim() === '') {
    throw new AIConfigurationError(
      'ANTHROPIC_API_KEY is not configured on the server. Please set the ANTHROPIC_API_KEY environment variable to enable live Claude business research.'
    );
  }
  return key.trim();
}

/**
 * Checks whether Anthropic API key is present and configured.
 */
export function isAnthropicKeyConfigured(): boolean {
  const key = process.env.ANTHROPIC_API_KEY;
  return Boolean(key && key.trim().length > 0);
}
