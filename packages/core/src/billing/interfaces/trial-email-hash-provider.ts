export interface TrialEmailHashProvider {
  hash(normalizedEmail: string): string
}
