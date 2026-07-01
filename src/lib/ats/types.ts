export interface NormalizedJob {
  sourceJobId: string;
  title: string;
  location: string | null;
  department: string | null;
  applyUrl: string;
  postedAt: Date | null;
  contentHash: string;
}

export class FetchError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "FetchError";
    this.status = status;
  }
}
