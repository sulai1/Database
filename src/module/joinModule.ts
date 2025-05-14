import { Model, ModelStatic, QueryTypes, Sequelize } from "@sequelize/core";
import { FilterModule, FilterRequest, FilteredModel, FilteredResult, SelectOptions } from "s-api";
import { Flatten, Maybe } from "s-common";
import { defineView } from "../database";
import { DatabaseError } from "../databaseError";
import { Bind } from "../query/bind";
import { SequelizeQueryInterface } from "../query/sequelizeQueryInterface";


export function createJoinType<M extends { [key: string]: {} }>(name: string, models: { [P in keyof M]: ModelStatic<Model<M[P]>> }, sequelize: Sequelize) {
    const viewModels = {} as { [key: string]: ModelStatic; };
    for (const tableAlias in models) {
        const model = models[tableAlias];
        viewModels[tableAlias] = model;
    }
    return defineView<Flatten<M>>(name, viewModels, sequelize);
}

export function createJoinModel<
    T extends { [key: string]: {} },
    M extends { [P in keyof T]: ModelStatic<Model<T, {}>> } = { [P in keyof T]: ModelStatic<Model<T, {}>> },
>(
    models: M,
    model: ModelStatic<Model<Flatten<T>>>,
    sequelize: Sequelize,
): FilterModule<Flatten<T>> {
    const queryInterface = new SequelizeQueryInterface(sequelize);
    const quote = sequelize.dialect.name === "postgres" ? '"' : "`";
    return {
        async find<S extends SelectOptions<Flatten<T>> = undefined>(
            req: FilterRequest<Flatten<T>, S>,
        ): Promise<FilteredResult<Flatten<T>, S>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = queryInterface.selectQuery<Flatten<T>, S, Flatten<T>>(model, sequelize, req);
                q = query;
                b = bind;
                const tables: [string, string][] = []
                for (const key in models) {
                    const m = models[key];
                    const attributes = m.getAttributes();
                    for (const attr in attributes) {
                        q = q.replace(new RegExp(`${quote}${key}_${attr}${quote}`, 'g'), `${quote}${key}${quote}.${quote}${attr}${quote}`);
                        q = q.replace(new RegExp(`AS ${quote}${key}${quote}.${quote}${attr}${quote}`, 'g'), `AS ${quote}${key}_${attr}${quote}`);
                    }
                    tables.push([key, m.table.tableName]);
                }
                const from = tables.map(([alias, table]) => `${quote}${table}${quote} as ${quote}${alias}${quote}`).join(", ");
                q = q.replace(`FROM ${quote}${model.table.tableName}${quote}`, "FROM " + from);
                q = q.replace(new RegExp(`${quote}${model.table.tableName}${quote}.`, 'g'), "");

                const res = await sequelize.query<FilteredModel<Flatten<T>, S>>(q, { bind, type: QueryTypes.SELECT });
                return { data: res, success: true };
            }
            catch (error) {
                console.error(error);
                return {
                    success: false, error: new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined)
                }
            }
        },
        async findOne<S extends SelectOptions<Flatten<T>> = undefined>(
            req: FilterRequest<Flatten<T>, S>,
        ): Promise<Maybe<FilteredModel<Flatten<T>, S>, DatabaseError>> {
            const res = await this.find({ ...req, limit: 1 });
            if (res.success && res.data.length > 0) {
                return { data: res.data[0], success: true };
            }
            return { success: false, error: new DatabaseError("Not found", "", req) };
        }
    }
}
