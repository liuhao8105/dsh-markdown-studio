import { TYPERT_REMOTE } from './remote-contract.ts'

export const TYPERT = {
  package: '@wall/dsh-markdown-studio',
  face: 'host',
  schemas: [],
  get invocations() { return TYPERT_REMOTE.descriptors },
  model: { services: [], events: [], objects: [] },
} as const
