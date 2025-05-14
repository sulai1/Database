import Sequelize, { ModelStatic, QueryTypes } from "@sequelize/core";
import { PostgresDialect } from "@sequelize/postgres";
import { SqliteDialect } from "@sequelize/sqlite3";
import { Client } from "pg";
import { CRUDModule, FilterModule } from "s-api";
import { Constructor, Flatten } from "s-common";
import { ConnectionOptions, isPostgresOptions } from "./connectionOptions";
import { Database, defineModel, defineView } from "./database";
import { Migrator, SimpleMigrator } from "./migrate";
import { createFilterModel, createJoinModel, createSequelizeCRUDModel, } from "./module";


export default class DefaultDatabase<
    Models extends Record<string, {}> = {},
    Views extends Record<string, {}> = {}
> implements Database<Models> {

    private client?: Client;
    private sequelize?: Sequelize;
    readonly migrator: Migrator;
    private models: { [P in keyof Models]: ModelStatic } = {} as any;
    tables = {} as {
        [K in keyof Models]: CRUDModule<Models[K]>;
    };
    views = {} as {
        [K in keyof Views]: FilterModule<Views[K]>;
    };

    constructor(
        private options?: {
            createDatabase?: boolean;
            models: {
                [P in keyof Models]: Constructor<Models[P]>;
            };
            views?: {
                [P in keyof Views]: FilterModule<Views[P]>;
            };
        } & ConnectionOptions
    ) {
        this.migrator = new SimpleMigrator(this, "./migrations", { createTable: true });
    }

    async connect() {
        if (isPostgresOptions(this.options)) {
            try {
                this.client = new Client({
                    user: this.options.user,
                    password: this.options.password,
                    host: this.options.host,
                    port: this.options.port,
                });
                await this.client.connect();
                await this.client.query('CREATE DATABASE ' + this.options.database);
                await this.client.end();
            } catch (error) {
                if ("code" in (error as any) && (error as any).code === "42P04") {
                    this.sequelize?.log("Database '" + this.options.database + "' already exists, skipping creation");
                }
                else {
                    throw error;
                }
            }
        }
        this.sequelize = isPostgresOptions(this.options)
            ? new Sequelize({
                dialect: PostgresDialect,
                database: this.options.database,
                user: this.options.user,
                password: this.options.password,
                host: this.options.host,
                port: this.options.port,
                logging: this.options.logging,
                pool: { idle: Infinity, max: 1 },
            })
            : new Sequelize({
                dialect: SqliteDialect,
                storage: this.options?.storage ?? ":memory:",
                pool: this.options?.storage === ":memory:" ? { idle: Infinity, max: 1 } : undefined,
                logging: this.options?.logging,
            });
        for (const modelName in this.options?.models) {
            const modelStatic = defineModel(modelName, this.options?.models[modelName], this.sequelize);
            this.tables[modelName] = createSequelizeCRUDModel(modelStatic, this.sequelize);
            this.models[modelName] = modelStatic;
        }
        for (const viewName in this.options?.views) {
            const view = this.options.views[viewName];
            if (Array.isArray(view)) {
                const modelStatic = defineModel(view[0], view[1], this.sequelize);
                this.views[viewName] = createFilterModel(modelStatic, this.sequelize); //TODO: pass a from string
            } else if (typeof view === "object") {
                const models = {} as { [key: string]: ModelStatic; };
                for (const modelKey in view) {
                    models[modelKey] = this.models[modelKey];
                }
                const modelStatic = defineView(viewName, models, this.sequelize);
                this.views[viewName] = createJoinModel(models, modelStatic, this.sequelize) as FilterModule<any>;
            }
        }
    }
    join<M extends {
        [key: string]: keyof Models
    }>(
        name: string, models: M
    ): FilterModule<Flatten<{ [P in keyof M]: Models[M[P]] }>> {
        if (!this.sequelize) throw new Error("Database not connected");

        const modelStatics = {} as { [P in keyof Models]: ModelStatic; };
        for (const alias in models) {
            const key = models[alias];
            const model = this.models[key];
            modelStatics[key] = model;
        }
        const module = createJoinModel(this.models, defineView(name, modelStatics, this.sequelize), this.sequelize!);
        throw new Error("join not implemented")
    }

    async close() {
        await this.sequelize?.close();
        await this.client?.end();
        return;
    }
    async sync() {
        await this.sequelize?.sync();
        return;
    }
    async query(sql: string, options: any) {
        return await this.sequelize?.query(sql, { type: QueryTypes.SELECT, ...options });
    }
}
