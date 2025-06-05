import Sequelize, { AttributeOptions, DataTypes, Model, ModelAttributes, ModelStatic } from "@sequelize/core";
import { PostgresDialect } from "@sequelize/postgres";
import { SqliteDialect } from "@sequelize/sqlite3";
import { CRUDModule, FilterModule } from "s-api";
import { Flatten } from "s-common";
import { Migrator } from "./migrate";

/**
 * Creates a new type that is the same as T but with an additional property K of type G
 * @template T The type to extend
 * @template K The name of the new property
 * @template G The type of the new property
 */
export type ExtendedType<T, K extends string, G> = { [P in (K | keyof T)]: P extends keyof T ? T[P] : G };

export type FilterModulesOfDatabse<Views extends Record<string, {}>, Models extends Record<string, {}>> = {
    [K in ((keyof Views) | (keyof Models))]: K extends keyof Views
    ? FilterModule<Views[K]>
    : K extends keyof Models
    ? FilterModule<Models[K]>
    : never;
};

export type Database<
    Tables extends Record<string, {}> = {},
    Views extends Record<string, {}> = {}
> = {
    tables: {
        [K in keyof Tables]: CRUDModule<Tables[K]>;
    };
    views: { [K in keyof (Tables & Views)]: FilterModule<(Tables & Views)[K]>; };
    migrator: Migrator;
    connect: () => Promise<void>;
    close: () => Promise<void>;
    query: (sql: string, options?: { bind?: Record<string, unknown> | unknown[] }) => Promise<any>;
    sync: () => Promise<void>;
    join<V extends {
        [key: string]: keyof (Tables & Views);
    }>(
        name: string, views: V
    ): FilterModule<Flatten<{ [P in keyof V]: (Tables & Views)[V[P]] }, "_">>;
}
export function defineModel(modelName: string, model: new () => object, sequelize: Sequelize) {
    const attributes: ModelAttributes = {};
    const attributeMeta = Reflect.getMetadata('design:attributes', model.prototype);
    let hasPrimaryKey = false;
    for (const key of attributeMeta) {
        const metadata = Reflect.getMetadata('design:options', model.prototype, key);
        const attributeOptions: AttributeOptions = metadata;
        hasPrimaryKey = hasPrimaryKey || (attributeOptions.primaryKey ?? false);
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
        noPrimaryKey: true,
    });
    return modelStatic;
}

export function defineView<T extends {}>(modelName: string,
    models: { [key: string]: ModelStatic },
    sequelize: Sequelize
): ModelStatic<Model<T>> {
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
    modelStatic.removeAttribute("id");
    return modelStatic;
}

