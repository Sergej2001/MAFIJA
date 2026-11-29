export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly playerCount?: number;

  constructor(status: number, message: string, code?: string, playerCount?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.playerCount = playerCount;
  }

  static async fromResponse(response: Response): Promise<ApiError> {
    const body = await response.json().catch(() => null);
    const message = body?.detail ?? body?.message;
    return new ApiError(
      response.status,
      typeof message === 'string' ? message : `HTTP ${response.status}`,
      typeof body?.code === 'string' ? body.code : undefined,
      Number.isInteger(body?.playerCount) ? body.playerCount : undefined,
    );
  }
}
