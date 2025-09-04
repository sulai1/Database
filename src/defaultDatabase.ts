import Sequelize, { ModelStatic, QueryTypes } from "@sequelize/core";
import { PostgresDialect } from "@sequelize/postgres";
import { SqliteDialect } from "@sequelize/sqlite3";
import { Client } from "pg";
import { CRUDModule, FilterModule, FunctionDefinition, FunctionDefinitions, getAttributes, StandardFunctionDefinitions, TableModel } from "s-api";
import { Constructor, Flatten } from "s-common";
import { ConnectionOptions, isPostgresOptions } from "./connectionOptions";
import { Database, defineModel } from "./database";
import { Migrator, SimpleMigrator } from "./migrate";
import { createJoinModel, createSequelizeCRUDModel } from "./module";
import { ViewModel } from "./module/view";
import * as pg from "pg"


export default class DefaultDatabase<
    Tables extends Record<string, {}> = {},
    Views extends Record<string, {}> = {},
    F extends FunctionDefinitions = StandardFunctionDefinitions
> implements Database<Tables, Views> {

    private client?: Client;
    private _sequelize?: Sequelize;
    get sequelize() {
        if (!this._sequelize) throw new Error("Database not connected");
        return this._sequelize;
    }
    readonly migrator: Migrator;
    private models: { [P in keyof (Views & Tables)]: { model: ModelStatic, from?: string } } = {} as any;
    tables = {} as {
        [K in keyof Tables]: CRUDModule<Tables[K]>;
    };
    views = {} as { [K in keyof (Views & Tables)]: FilterModule<(Views & Tables)[K]> };

    constructor(
        private options: {
            createDatabase?: boolean;
            tables: {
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
                    this._sequelize?.log("Database '" + this.options.database + "' already exists, skipping creation");
                } else {
                    throw error;
                }
            }
            pg.types.setTypeParser(1114, stringValue => {
                return new Date(stringValue + '+0000');
            });
        }
        this._sequelize = isPostgresOptions(this.options)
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
        for (const modelName in this.options?.tables) {
            const modelStatic = defineModel(modelName, this.options?.tables[modelName], this._sequelize);
            this.tables[modelName] = createSequelizeCRUDModel(modelStatic, this._sequelize);
            this.views[modelName] = this.tables[modelName] as any;
            this.models[modelName] = { model: modelStatic };
        }
        if (this.options?.views) {
            for (const viewName in this.options.views) {
                const view = this.options.views[viewName];
                const viewModel = new ViewModel<Views[typeof viewName]>(this._sequelize, view.model, view.from)
                this.models[viewName] = { model: viewModel.modelStatic, from: view.from };
                this.views[viewName] = viewModel as any;
            }
        }
    }

    getAttributes<T>(model: keyof Tables | keyof Views): TableModel<T> {
        if (Object.keys(this.tables).includes(model as string)) {
            const table = this.options?.tables[model as keyof Tables]
            if (table)
                return getAttributes(table) as TableModel<T>;
            else throw new Error(`Model ${String(model)} not found in tables`);
        } else if (Object.keys(this.views).includes(model as string)) {
            const view = this.options?.views?.[model as keyof Views];
            if (view) {
                return getAttributes(view.model) as TableModel<T>;
            } else {
                throw new Error(`View ${String(model)} not found in views`);
            }
        }
        throw new Error(`Model or view ${String(model)} not found`);
    }

    join<V extends {
        [key: string]: keyof (Tables & Views);
    }>(
        name: string, views: V
    ): FilterModule<Flatten<{ [P in keyof V]: (Tables & Views)[V[P]] }, "_">> {
        if (!this._sequelize) throw new Error("Database not connected");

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
            this._sequelize,
        ) as unknown as FilterModule<Flatten<{ [P in keyof V]: (Tables & Views)[V[P]] }, "_">>;
        return module;
    }

    async close() {
        await this._sequelize?.close();
        await this.client?.end();
        return;
    }
    async sync() {
        await this._sequelize?.sync();
        return;
    }
    async query(sql: string, options: any) {
        return await this._sequelize?.query(sql, { type: QueryTypes.SELECT, ...options });
    }
}
