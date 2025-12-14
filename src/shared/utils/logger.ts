export class Logger {
  private context: string;

  constructor(context: string) {
    this.context = context;
  }

  info(message: string, data?: unknown) {
    console.log(`[${this.context}] ${message}`, data ? JSON.stringify(data) : '');
  }

  error(message: string, error?: unknown) {
    console.error(`[${this.context}] ${message}`, error instanceof Error ? error.message : error);
  }

  debug(message: string, data?: unknown) {
    if (process.env.NODE_ENV === 'development') {
      console.debug(`[${this.context}] ${message}`, data ? JSON.stringify(data) : '');
    }
  }

  warn(message: string, data?: unknown) {
    console.warn(`[${this.context}] ${message}`, data ? JSON.stringify(data) : '');
  }
}
