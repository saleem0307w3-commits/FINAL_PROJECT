import { generateOpenAiCompatible, GROQ_URL } from './openai'
import type { ProviderResult } from '../types'
import type { ProviderArgs } from './shared'

export function generateGroq(args: ProviderArgs): Promise<ProviderResult> {
  return generateOpenAiCompatible(args, GROQ_URL, 'Groq')
}
