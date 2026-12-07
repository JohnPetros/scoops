import { z } from 'zod'

const BLOCKED_MODULES = ['mrp', 'pdv', 'analytics'] as const

export const blockedModuleSearchSchema = z.object({
  module: z.enum(BLOCKED_MODULES).optional().catch(undefined),
  returnTo: z.string().optional().catch(undefined),
})

export type BlockedModuleSearch = z.infer<typeof blockedModuleSearchSchema>
