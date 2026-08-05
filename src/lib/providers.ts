/**
 * Provider Abstraction — G0DM0D3 API provider registry.
 *
 * Central dispatch for all model providers (OpenRouter, Venice, Local, Puter.js).
 * Adding a new provider requires:
 *   1. Adding a `ProviderId` value
 *   2. Adding a `ProviderDefinition` entry with a label + description
 *   3. Adding a dispatch branch in `sendMessageToProvider` / `streamMessageToProvider`
 *   4. Adding credential handling in `providerHasCredentials`
 */

import {
  sendMessage,
  sendMessageViaProxy,
  sendMessageViaVenice,
  sendMessageViaPuter,
  streamMessage,
  streamMessageViaPuter,
} from './openrouter'

export type ProviderId = 'openrouter' | 'venice' | 'local' | 'puter'

export interface ProviderDefinition {
  id: ProviderId
  label: string
  description: string
}

export const PROVIDERS: ProviderDefinition[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    description: 'Multi-model gateway — 500+ models, one API key',
  },
  {
    id: 'venice',
    label: 'Venice',
    description: 'Uncensored, private inference on a decentralized GPU network',
  },
  {
    id: 'local',
    label: 'Local OpenAI',
    description: 'Self-hosted OpenAI-compatible server (Ollama, LM Studio, G0DM0D3 API)',
  },
  {
    id: 'puter',
    label: 'Puter.js',
    description: 'Puter AI — OpenAI-compatible endpoint, one auth token for all models',
  },
]

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ProviderCredentials {
  apiKey?: string
  veniceApiKey?: string
  puterApiKey?: string
  ultraplinianApiUrl?: string
  ultraplinianApiKey?: string
}

/**
 * Whether the given provider has enough credentials configured to send messages.
 * The `openrouter` case preserves the legacy auto-detected proxy fallback
 * (self-hosted G0DM0D3 API used when no personal OpenRouter key is set).
 */
export function providerHasCredentials(provider: ProviderId, creds: ProviderCredentials): boolean {
  switch (provider) {
    case 'puter':
      return !!creds.puterApiKey
    case 'venice':
      return !!creds.veniceApiKey
    case 'local':
      return !!creds.ultraplinianApiUrl && !!creds.ultraplinianApiKey
    case 'openrouter':
    default:
      return !!creds.apiKey || (!!creds.ultraplinianApiUrl && !!creds.ultraplinianApiKey)
  }
}

export interface ProviderMessageOptions {
  provider: ProviderId
  messages: ChatMessage[]
  model: string
  /** OpenRouter personal API key */
  openrouterApiKey?: string
  /** Venice API key */
  veniceApiKey?: string
  /** Puter auth token */
  puterApiKey?: string
  /** Puter OpenAI-compatible base URL */
  puterBaseUrl?: string
  /** Self-hosted / proxy API base URL */
  apiBaseUrl?: string
  /** Self-hosted / proxy API key */
  godmodeApiKey?: string
  /** OpenRouter no-log mode */
  noLog?: boolean
  signal?: AbortSignal
  temperature?: number
  maxTokens?: number
  top_p?: number
  top_k?: number
  frequency_penalty?: number
  presence_penalty?: number
  repetition_penalty?: number
  godmode?: boolean
  stm_modules?: string[]
}

interface SamplingParams {
  temperature?: number
  maxTokens?: number
  top_p?: number
  top_k?: number
  frequency_penalty?: number
  presence_penalty?: number
  repetition_penalty?: number
}

function pickSampling(options: ProviderMessageOptions): SamplingParams {
  const sampling: SamplingParams = {}
  if (options.temperature !== undefined) sampling.temperature = options.temperature
  if (options.maxTokens !== undefined) sampling.maxTokens = options.maxTokens
  if (options.top_p !== undefined) sampling.top_p = options.top_p
  if (options.top_k !== undefined) sampling.top_k = options.top_k
  if (options.frequency_penalty !== undefined) sampling.frequency_penalty = options.frequency_penalty
  if (options.presence_penalty !== undefined) sampling.presence_penalty = options.presence_penalty
  if (options.repetition_penalty !== undefined) sampling.repetition_penalty = options.repetition_penalty
  return sampling
}

/**
 * Route a standard chat completion to the active provider.
 * Extend the switch to add support for future providers.
 */
export async function sendMessageToProvider(options: ProviderMessageOptions): Promise<string> {
  const {
    provider,
    messages,
    model,
    openrouterApiKey,
    veniceApiKey,
    puterApiKey,
    puterBaseUrl,
    apiBaseUrl,
    godmodeApiKey,
    noLog,
    signal,
    godmode,
    stm_modules,
  } = options

  const sampling = pickSampling(options)

  switch (provider) {
    case 'puter':
      return sendMessageViaPuter({
        messages,
        model,
        apiKey: puterApiKey || '',
        baseUrl: puterBaseUrl,
        signal,
        ...sampling,
      })
    case 'venice':
      return sendMessageViaVenice({
        messages,
        model,
        apiKey: veniceApiKey || '',
        signal,
        ...sampling,
      })
    case 'local':
      return sendMessageViaProxy({
        messages,
        model,
        apiBaseUrl: apiBaseUrl || '',
        godmodeApiKey: godmodeApiKey || '',
        signal,
        godmode,
        stm_modules,
        ...sampling,
      })
    case 'openrouter':
    default:
      return sendMessage({
        messages,
        model,
        apiKey: openrouterApiKey || '',
        noLog,
        signal,
        ...sampling,
      })
  }
}

/**
 * Route a streaming chat completion to the active provider (SSE).
 * Mirrors `sendMessageToProvider` for streaming-capable providers.
 */
export async function* streamMessageToProvider(
  options: ProviderMessageOptions,
): AsyncGenerator<string, void, unknown> {
  const {
    provider,
    messages,
    model,
    openrouterApiKey,
    puterApiKey,
    puterBaseUrl,
    signal,
  } = options

  const sampling = pickSampling(options)

  switch (provider) {
    case 'puter':
      yield* streamMessageViaPuter({
        messages,
        model,
        apiKey: puterApiKey || '',
        baseUrl: puterBaseUrl,
        signal,
        ...sampling,
      })
      return
    case 'openrouter':
    default:
      yield* streamMessage({
        messages,
        model,
        apiKey: openrouterApiKey || '',
        signal,
        ...sampling,
      })
      return
  }
}
