export class RetainedStore {
  private byTopic = new Map<string, unknown>();
  private receivedAt = new Map<string, number>();

  set(topic: string, payload: unknown): void {
    this.byTopic.set(topic, payload);
    this.receivedAt.set(topic, Date.now());
  }

  get(topic: string): unknown {
    return this.byTopic.get(topic);
  }

  getReceivedAt(topic: string): number | undefined {
    return this.receivedAt.get(topic);
  }

  clear(): void {
    this.byTopic.clear();
    this.receivedAt.clear();
  }
}
