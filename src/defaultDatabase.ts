import Sequelize, { ModelStatic, QueryTypes } from "@sequelize/core";
import { PostgresDialect } from "@sequelize/postgres";
import { SqliteDialect } from "@sequelize/sqlite3";
import { Client } from "pg";
import { CRUDModule, FilterModule } from "s-api";
import { Constructor, Flatten, PrefixProps, UnionToIntersection } from "s-common";
import { ConnectionOptions, isPostgresOptions } from "./connectionOptions";
import { Database, defineModel } from "./database";
import { Migrator, SimpleMigrator } from "./migrate";
import { createJoinModel, createSequelizeCRUDModel } from "./module";
import { ViewModel } from "./module/view";



export default class DefaultDatabase<
    Tables extends Record<string, {}> = {},
    Views extends Record<string, {}> = {},
> implements Database<Tables, Views> {

    private client?: Client;
    private sequelize?: Sequelize;
    readonly migrator: Migrator;
    private models: { [P in keyof (Views & Tables)]: { model: ModelStatic, from?: string } } = {} as any;
    tables = {} as {
        [K in keyof Tables]: CRUDModule<Tables[K]>;
    };
    views = {} as { [K in keyof (Views & Tables)]: FilterModule<(Views & Tables)[K]> };

    constructor(
        private options?: {
            createDatabase?: boolean;
            models: {
                [P in keyof Tables]: Constructor<Tables[P]>;
            };
            views?: {
                [P in keyof Views]: {
                    model: Constructor<Views[P]>,
                    from: string
                };
            };
        } & ConnectionOptions
    ) {
        this.migrator = new SimpleMigrator(this, "./migrations", { createTable: true });
    }
    join<V extends {
        [key: string]: keyof (Tables & Views);
    }>(
        name: string, views: V
    ): FilterModule<Flatten<{ [P in keyof V]: (Tables & Views)[V[P]] }, "_">> {
        if (!this.sequelize) throw new Error("Database not connected");

        const modelStatics = {} as { [P in keyof V]: { model: ModelStatic, from?: string } };
        for (const alias in views) {
            const key = views[alias];
            const model = this.models[key];

            modelStatics[alias] = model;
        }
        // Explicitly cast to the correct FilterModule type to satisfy TypeScript
        const module = createJoinModel(
            name,
            modelStatics,
            this.sequelize
        ) as unknown as FilterModule<Flatten<{ [P in keyof V]: (Tables & Views)[V[P]] }, "_">>;
        return module;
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
                } else {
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
            this.views[modelName] = this.tables[modelName] as any;
            this.models[modelName] = { model: modelStatic };
        }
        if (this.options?.views) {
            for (const viewName in this.options.views) {
                const view = this.options.views[viewName];
                const viewModel = new ViewModel<Views[typeof viewName]>(this.sequelize, view.model, view.from)
                this.models[viewName] = { model: viewModel.modelStatic, from: view.from };
                this.views[viewName] = viewModel as any;
            }
        }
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
