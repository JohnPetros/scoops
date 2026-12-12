export interface SubscriptionChangeLock {
  // `undefined` means another change of this shop holds the lock.
  acquire(
    establishmentId: string,
    durationInMilliseconds: number,
  ): Promise<{ release(): Promise<void> } | undefined>
  removeAll(): Promise<void>
}
