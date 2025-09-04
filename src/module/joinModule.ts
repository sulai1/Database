import { Model, ModelStatic, QueryTypes, Sequelize } from "@sequelize/core";
import { FilterModule, FilterRequest, SelectAttributes, SelectResult } from "s-api";
import { Flatten } from "s-common";
import { defineView } from "../database";
import { DatabaseError } from "../databaseError";
import { SequelizeQueryInterface } from "../query";
import { Bind } from "../query/bind";


export function createJoinType<M extends { [key: string]: {} }>(name: string, models: { [P in keyof M]: ModelStatic<Model<M[P]>> }, sequelize: Sequelize) {
    const viewModels = {} as { [key: string]: ModelStatic; };
    for (const tableAlias in models) {
        const model = models[tableAlias];
        viewModels[tableAlias] = model;
    }
    return defineView<Flatten<M, "_">>(name, viewModels, sequelize);
}

export function createJoinModel<
    T extends { [key: string]: { [key: string]: {} } },
    F extends { [key: string]: any } = Record<string, any>
>(
    name: string,
    modelOptions: { [P in keyof T]: { model: ModelStatic<Model<T[P]>>, from?: string } },
    sequelize: Sequelize,
): FilterModule<Flatten<T, "_">, F> {
    const queryInterface = new SequelizeQueryInterface<F>(sequelize);
    const quote = sequelize.dialect.name === "postgres" ? '"' : "`";
    let models = {} as { [K in keyof T]: ModelStatic<Model<T[K]>> };
    for (const key in modelOptions) {
        const modelOption = modelOptions[key];
        models[key] = modelOption.model;
    }
    const model = createJoinType(name, models, sequelize);
    return {
        async find<Attributes extends SelectAttributes<Flatten<T, "_">, F> = SelectAttributes<Flatten<T, "_">, F>>(
            req: FilterRequest<Flatten<T, "_">, F>
        ): Promise<SelectResult<Flatten<T, "_">, F, Attributes>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = queryInterface.queryBuilder.selectQuery<Flatten<T, "_">, Flatten<T, "_">>(model, req);
                q = query;
                b = bind;
                const tables: [string, string][] = []
                for (const key in modelOptions) {
                    const m = modelOptions[key].model;
                    const attributes = m.getAttributes();
                    for (const attr in attributes) {
                        const columnName = attributes[attr].columnName || attr;
                        const alias = `${quote}${key}_${columnName}${quote}`;
                        const fullyQualified = `${quote}${key}${quote}.${quote}${columnName}${quote}`;
                        q = q.replace(new RegExp(alias, 'g'), fullyQualified);
                        q = q.replace(new RegExp(`AS ` + fullyQualified, 'g'), `AS ` + alias);
                    }
                    if (modelOptions[key].from) {
                        tables.push([key, modelOptions[key].from]);
                    } else {
                        tables.push([key, `${quote}${m.table.tableName}${quote}`]);
                    }
                }
                const from = tables.map(([alias, table]) => `${table} as ${quote}${alias}${quote}`).join(", ");
                q = q.replace(`FROM ${quote}${model.table.tableName}${quote}`, "FROM " + from);
                q = q.replace(new RegExp(`${quote}${model.table.tableName}${quote}.`, 'g'), "");

                return await sequelize.query<SelectResult<Flatten<T, "_">, F, Attributes>[number]>(q, { bind, type: QueryTypes.SELECT });
            }
            catch (error) {
                console.error(error);
                return Promise.reject(new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined));
            }
        },
    }
}