export type PostgresOptions = {
    database: string;
    user: string;
    password: string;
    host: string;
    port: number;
}

export type SqliteOptions = {
    storage?: string | undefined;
}

export type ConnectionOptions = {
    logging?: false | ((...args: any[]) => void);
} & (PostgresOptions | SqliteOptions)

export function isPostgresOptions(options: any): options is ConnectionOptions & {
    database: string;
    user: string;
    password: string;
    host: string;
    port: number;
} {
    return !!(options as any).user;
}
