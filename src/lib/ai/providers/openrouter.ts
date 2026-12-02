import { generateOpenAiCompatible, OPENROUTER_URL } from './openai'
import type { ProviderResult } from '../types'
import type { ProviderArgs } from './shared'

export function generateOpenRouter(args: ProviderArgs): Promise<ProviderResult> {
  return generateOpenAiCompatible(args, OPENROUTER_URL, 'OpenRouter')
}
