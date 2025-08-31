import { Model, ModelStatic, QueryTypes, Sequelize } from "@sequelize/core";
import { FilterModule, FilterRequest, InferSelectedAttributes, SelectOptions } from "s-api";
import { Flatten, Maybe } from "s-common";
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
    T extends { [key: string]: { [key: string]: {} } }
>(
    name: string,
    modelOptions: { [P in keyof T]: { model: ModelStatic<Model<T[P]>>, from?: string } },
    sequelize: Sequelize,
): FilterModule<Flatten<T, "_">> {
    const queryInterface = new SequelizeQueryInterface(sequelize);
    const quote = sequelize.dialect.name === "postgres" ? '"' : "`";
    let models = {} as { [K in keyof T]: ModelStatic<Model<T[K]>> };
    for (const key in modelOptions) {
        const modelOption = modelOptions[key];
        models[key] = modelOption.model;
    }
    const model = createJoinType(name, models, sequelize);
    return {
        async find<S extends SelectOptions<Flatten<T, "_">>>(
            req: FilterRequest<Flatten<T, "_">, S>,
        ): Promise<Maybe<InferSelectedAttributes<Flatten<T, "_">, S>[], DatabaseError>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = queryInterface.queryBuilder.selectQuery<Flatten<T, "_">, S>(model, req);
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

                const res = await sequelize.query<InferSelectedAttributes<Flatten<T, "_">, S>>(q, { bind, type: QueryTypes.SELECT });
                return { data: res, success: true };
            }
            catch (error) {
                console.error(error);
                return {
                    success: false, error: new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined)
                }
            }
        },
        async findOne<S extends SelectOptions<Flatten<T, "_">>>(
            req: FilterRequest<Flatten<T, "_">, S>,
        ): Promise<Maybe<InferSelectedAttributes<Flatten<T, "_">, S>, DatabaseError>> {
            const res = await this.find({ ...req, limit: 1 });
            if (res.success && res.data.length > 0) {
                return { data: res.data[0], success: true };
            }
            return { success: false, error: new DatabaseError("Not found", "", req) };
        }
    }
}