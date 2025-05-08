import Sequelize, { AttributeOptions, DataTypes, ModelAttributes, ModelStatic, QueryTypes } from "@sequelize/core";
import { PostgresDialect } from "@sequelize/postgres";
import { SqliteDialect } from "@sequelize/sqlite3";
import { Client } from "pg";
import { Constructor, Flatten } from "s-common";
import { CRUDModule, FilterModule } from "s-api";
import { SequelizeCRUDModel } from "../src/dataBaseModule";
import { SequelizeViewModel } from "./dataBaseModule";
import { Migrator, SimpleMigrator } from "./migrate";

/**
 * Creates a new type that is the same as T but with an additional property K of type G
 * @template T The type to extend
 * @template K The name of the new property
 * @template G The type of the new property
 */
export type ExtendedType<T, K extends string, G> = { [P in (K | keyof T)]: P extends keyof T ? T[P] : G };

export type Database<
    Models extends Record<string, Constructor<object>> = {},
    Views extends Record<string, Record<string, keyof Models>> = {}
> = {
    connect: () => Promise<void>;
    close: () => Promise<void>;
    query: (sql: string, options?: { bind?: Record<string, unknown> | unknown[] }) => Promise<any>;
    sync: () => Promise<void>;
    tables: {
        [K in keyof Models]: CRUDModule<InstanceType<Models[K]>>;
    };
    views: {
        [K in keyof Views]: FilterModule<Flatten<{ [P in keyof Views[K]]: InstanceType<Models[Views[K][P]]> }>>;
    };
    migrator: Migrator;
}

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

function isPostgresOptions(options: any): options is ConnectionOptions & {
    database: string;
    user: string;
    password: string;
    host: string;
    port: number;
} {
    return !!(options as any).user;
}

function defineModel(modelName: string, model: new () => object, sequelize: Sequelize) {
    const attributes: ModelAttributes = {};
    const attributeMeta = Reflect.getMetadata('design:attributes', model.prototype);
    for (const key of attributeMeta) {
        const metadata = Reflect.getMetadata('design:options', model.prototype, key);
        const attributeOptions: AttributeOptions = metadata;
        switch (metadata.dataType) {
            case "CHAR":
                if (sequelize.dialect instanceof PostgresDialect) {
                    attributeOptions.type = DataTypes.CHAR;
                }
                else if (sequelize.dialect instanceof SqliteDialect) {
                    attributeOptions.type = DataTypes.STRING;
                }
                break;
            case "STRING":
                attributeOptions.type = DataTypes.STRING;
                break;
            case "INTEGER":
                attributeOptions.type = DataTypes.INTEGER;
                break;
            case "DOUBLE":
                attributeOptions.type = DataTypes.DOUBLE;
                break;
            case "NUMBER":
                attributeOptions.type = DataTypes.DECIMAL;
                break;
            case "DATE":
                attributeOptions.type = DataTypes.DATE;
                break;
            case "BOOLEAN":
                attributeOptions.type = DataTypes.BOOLEAN;
                break;
            case "UUID":
                attributeOptions.type = DataTypes.UUID;
                break;
            default:
                attributeOptions.type = DataTypes.STRING;
                break;
        }
        attributes[key] = attributeOptions;
    }
    const modelStatic = sequelize.define(modelName, attributes, {
        createdAt: false,
        updatedAt: false,
    });
    return modelStatic;
}

function defineView(modelName: string,
    models: { [key: string]: ModelStatic },
    sequelize: Sequelize
) {
    const attributes: ModelAttributes = {};
    for (const tableAlias in models) {
        const model = models[tableAlias];
        const attributeMeta = model.getAttributes();
        for (const key in attributeMeta) {
            const { primaryKey, autoIncrement, ...attributeOptions } = attributeMeta[key];
            attributeOptions.columnName = tableAlias + "_" + attributeOptions.columnName;
            attributeOptions.attributeName = tableAlias + "_" + key;
            attributes[tableAlias + "_" + key] = attributeOptions;
        }
    }
    const modelStatic = sequelize.define(modelName, attributes, {
        createdAt: false,
        updatedAt: false,
        noPrimaryKey: true,
    });
    return modelStatic;
}

export class DefaultDatabase<
    Models extends Record<string, Constructor<object>>,
    Views extends Record<string, Record<string, keyof Models>> = {}
> implements Database<Models, Views> {

    private client?: Client;
    private sequelize?: Sequelize;
    readonly migrator: Migrator;
    tables = {} as { [K in keyof Models]: CRUDModule<InstanceType<Models[K]>> };
    views: any = {};

    constructor(
        private options?: {
            createDatabase?: boolean
            models: Models,
            views?: Views,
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
                })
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
        const models = {} as { [key: string]: ModelStatic };
        for (const modelName in this.options?.models) {
            const modelStatic = defineModel(modelName, this.options?.models[modelName], this.sequelize);
            this.tables[modelName] = SequelizeCRUDModel(modelStatic, this.sequelize);
            models[modelName] = modelStatic;
        }
        for (const modelName in this.options?.views) {
            const viewmodels = {} as { [key: string]: ModelStatic };
            for (const tableAlias in this.options?.views[modelName]) {
                viewmodels[tableAlias] = models[this.options?.views[modelName][tableAlias] as string];
            }
            const modelStatic = defineView(modelName, viewmodels, this.sequelize);
            this.views[modelName] = SequelizeViewModel(viewmodels, modelStatic, this.sequelize);
        }
        return;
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

export function createDatabase<
    Models extends Record<string, Constructor<object>>,
    Views extends Record<string, Record<string, keyof Models>> = {}
>(options?: {
    createDatabase?: boolean;
    models: Models
    views?: Views
} & ConnectionOptions): Database<Models, Views> {
    if (options) {
        for (const key in options.models) {
        }
    }
    return new DefaultDatabase<Models, Views>(options);
}