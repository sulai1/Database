import { BaseError } from "s-common";

export class DatabaseError extends BaseError {
    constructor(message: string, query?: string, bind?: {}, cause?: Error,) {
        super(message, { cause: cause, context: { query: query, bind: bind } });
        this.name = "DatabaseError";
    }
}