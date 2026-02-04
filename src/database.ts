import "reflect-metadata";
import { Condition, DataSource as DS, FilterRequest, FunctionDefinitions, InferFunctionTypes, Join, Repository, SelectAttributes, SelectResult, TableCreationTypes, TableInstanceTypes, TablePrimaryKeyTypes, TableSchema } from "s-core";
import { DataSource, EntitySchema, QueryBuilder, QueryRunner } from "typeorm";
import { SQLQueryBuilder } from "./query/SQLQueryBuilder";
import { SQLDialect } from "./SQLDialect";



type DatabaseOptions<Tables, Functions extends FunctionDefinitions, Dialect extends SQLDialect<InferFunctionTypes<Functions>>> = {
    type: "sqlite" | "postgres" | "mysql";
    host?: string;
    port?: number;
    user?: string;
    password?: string;
    database: string;
    tables: Tables;
    functions: Functions;
    synchronize?: boolean;
    dialect: Dialect;
    queryBuilder?: SQLQueryBuilder<InferFunctionTypes<Functions>, Dialect>;
}


export class Database<
    Tables extends { [key: string]: TableSchema<any> } = Record<string, any>,
    Functions extends FunctionDefinitions = FunctionDefinitions,
    Dialect extends SQLDialect<InferFunctionTypes<Functions>> = SQLDialect<InferFunctionTypes<Functions>>,
> implements DS<TableInstanceTypes<Tables>, TableCreationTypes<Tables>, InferFunctionTypes<Functions>, TablePrimaryKeyTypes<Tables>> {
    private runner!: QueryRunner;
    private typeormBuilder!: QueryBuilder<any>;
    private source: DataSource;
    private queryBuilder: SQLQueryBuilder<InferFunctionTypes<Functions>, Dialect>;

    constructor(options: DatabaseOptions<Tables, Functions, Dialect>) {
        this.source = new DataSource({
            type: options.type,
            database: options.database,
            synchronize: options.synchronize ?? false,
            entities: Object.keys(options.tables).map(tableName =>
                new EntitySchema<TableSchema<any>>(options.tables[tableName] as any)
            ),

        });
        this.queryBuilder = new SQLQueryBuilder<InferFunctionTypes<Functions>, Dialect>(
            options.dialect
        );
    }

    async connect(): Promise<void> {
        this.runner = this.source.createQueryRunner();
        this.typeormBuilder = this.source.createQueryBuilder();
        await this.source.initialize();
        await this.runner.connect();
    }

    async close(): Promise<void> {
        await this.runner.release();
        if (this.source.isInitialized)
            await this.source.destroy();
    }

    get<T extends keyof Tables>(table: T, pk: TablePrimaryKeyTypes<Tables>[T]): Promise<TableInstanceTypes<Tables>[T] | null> {
        throw new Error("Method not implemented.");
    }

    createRepository<T extends keyof Tables>(table: T): Repository<
        TableInstanceTypes<Tables>[T],
        InferFunctionTypes<Functions>,
        TableCreationTypes<Tables>[T],
        TablePrimaryKeyTypes<Tables>[T]
    > {
        return {
            async get(pk: TablePrimaryKeyTypes<Tables>[T]): Promise<TableInstanceTypes<Tables>[T] | null> {
                const conditions = Object.entries(pk).map(([key, value]) => ({
                    function: "=",
                    params: [key, { value }],
                }) as Condition<TableInstanceTypes<Tables>[T], InferFunctionTypes<Functions>>);
                return (await this.find({ where: conditions }))[0] as TableInstanceTypes<Tables>[T] | null;
            },
            create: async (data: TableCreationTypes<Tables>[T]) => (await this.insert(table, [data]))[0] as Promise<TablePrimaryKeyTypes<Tables>[T]>,
            update: async (
                value: Partial<TableInstanceTypes<Tables>[T]> & TablePrimaryKeyTypes<Tables>[T],
            ) => {
                const where: Condition<TableCreationTypes<Tables>[T], InferFunctionTypes<Functions>>[] = [];
                for (const key of Object.keys(value) as (keyof TablePrimaryKeyTypes<Tables>[T])[]) {
                    if (key in value) {
                        where.push({
                            function: "=",
                            params: [key, { value: (value as any)[key] }],
                        } as Condition<TableCreationTypes<Tables>[T], InferFunctionTypes<Functions>>);
                    }
                }
                await this.update(table, value, where);
            },
            delete: async (...where: Condition<TableCreationTypes<Tables>[T], InferFunctionTypes<Functions>>[]) => {
                await this.delete(table, where);
            },
            find: (req) => this.find(table, req),
        };
    }

    async query<T>(sql: string, options?: { bind?: unknown[] }): Promise<T> {
        const res = await this.source.query<T>(sql, options?.bind);
        return res;
    }

    async update<T extends keyof Tables>(
        table: T,
        data: Partial<TableInstanceTypes<Tables>[T]>,
        where: Condition<TableCreationTypes<Tables>[T], InferFunctionTypes<Functions>>[]
    ): Promise<void> {
        const bind = [] as unknown[];
        const setParts: string[] = [];
        for (const key in data) {
            const value = (data as any)[key];
            const param = this.queryBuilder.dialect.bindParam(value, bind);
            setParts.push(`${this.queryBuilder.dialect.access(key)} = ${param}`);
        }
        const whereClause = this.queryBuilder.where(where, bind);
        const sql = `UPDATE ${this.queryBuilder.dialect.quote(table as string)} SET ${setParts.join(", ")} ${whereClause ?? ""}`;
        await this.source.query(sql, bind);
    }

    async delete<T extends keyof Tables>(table: T, where: Condition<TableCreationTypes<Tables>[T], InferFunctionTypes<Functions>>[]): Promise<void> {
        const bind = [] as unknown[];
        const whereClause = this.queryBuilder.where(where, bind);
        const sql = `DELETE FROM ${this.queryBuilder.dialect.quote(table as string)} ${whereClause ?? ""}`;
        await this.source.query(sql, bind);
    }

    async find<T extends keyof Tables, S extends SelectAttributes<TableInstanceTypes<Tables>[T], InferFunctionTypes<Functions>>>(
        table: T,
        req: FilterRequest<TableInstanceTypes<Tables>[T], InferFunctionTypes<Functions>, S>
    ): Promise<SelectResult<TableInstanceTypes<Tables>[T], InferFunctionTypes<Functions>, S>> {

        if (typeof table !== "string") {
            throw new Error("Table name must be a string");
        }
        const sql = this.queryBuilder.buildSelect(req as FilterRequest, table as string);
        return await this.source.query(sql.query, sql.bind);
    }

    async select<
        T extends { [key: string]: keyof Tables & string; },
        S extends SelectAttributes<Join<TableInstanceTypes<Tables>, T>, InferFunctionTypes<Functions>>
    >(
        tables: T,
        req: FilterRequest<Join<TableInstanceTypes<Tables>, T>, InferFunctionTypes<Functions>, S>
    ): Promise<SelectResult<Join<TableInstanceTypes<Tables>, T>, InferFunctionTypes<Functions>, S>> {
        const query = this.queryBuilder.buildSelect(req as FilterRequest, tables);
        const res = await this.source.query(query.query, query.bind);
        return res;
    }

    async insert<T extends keyof Tables>(
        table: T,
        data: TableCreationTypes<Tables>[T][],
    ): Promise<TablePrimaryKeyTypes<Tables>[T][]> {
        const result = await this.typeormBuilder.insert().into(table as string).values(data as any[]).execute();
        return result.identifiers as TablePrimaryKeyTypes<Tables>[T][];
    }

}
