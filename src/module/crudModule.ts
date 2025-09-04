import { Model, ModelStatic, QueryTypes, Sequelize, sql } from "@sequelize/core";
import { Condition, CRUDModule } from "s-api";
import { FunctionDefinitions, SelectFunctionDefinitions } from "s-api/dist/src/module/function/index";
import { DatabaseError } from "../databaseError";
import { FunctionImplementation, SequelizeFunctionImpl, SequelizeQueryInterface } from "../query";
import { createFilterModel } from "./filterModule";

export function createSequelizeCRUDModel<
    T extends {},
    C extends Partial<T> = T,
    M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>,
    F extends FunctionDefinitions = SelectFunctionDefinitions
>(
    model: M,
    sequelize: Sequelize,
    f: FunctionImplementation<F, ModelStatic> = new SequelizeFunctionImpl<F, ModelStatic>(sequelize.dialect)
): CRUDModule<T, F, C> {
    const findModule = createFilterModel<T, C, M, F>(model, sequelize);
    const qi = new SequelizeQueryInterface<F>(sequelize, f);
    return {
        ...findModule,
        async create(...req: C[]) {
            let query = "";
            try {
                const items = req.length === 1 && Array.isArray(req[0]) ? req[0] as C[] : req;
                const attributes = model.getAttributes()
                for (const key in attributes) {
                    const a = attributes[key];
                    const def = a.defaultValue;
                    if (def && def instanceof Function) {
                        items.forEach(r => {
                            if (!(key in r)) {
                                r[key] = def();
                            }
                        })
                    }
                }
                query = sequelize.queryInterface.queryGenerator.bulkInsertQuery(model.table.tableName, items);
                const res = await sequelize.query(query, { type: QueryTypes.INSERT });
                return { affectedRows: res[1] }
            } catch (error) {
                return Promise.reject(new DatabaseError("Internal server error", query, req, error instanceof Error ? error : undefined));
            }
        },
        async update(req: {
            value: Partial<T>;
            where: Condition<F, T>[];
        }) {
            let query: {
                query: string,
                bind?: unknown[]
            } = {
                query: "",
                bind: [],
            };
            try {
                let aggregate = {}
                const where = qi.queryBuilder.getWhere(model, req.where, {}, aggregate);
                const queryInterface = model.sequelize.queryInterface
                const query = `UPDATE ${queryInterface.quoteIdentifier(model.modelDefinition.table.tableName)} SET ` + Object.entries(req.value).map(([key, value]) => {
                    return `${queryInterface.queryGenerator.formatSqlExpression(sql`${sql.attribute(key)}`)} = ${qi.queryBuilder.functions.getValue(model, { value }, {}, aggregate).text}`;
                }).join(", ") + (where.text ? " WHERE " + where.text : "");
                const res = await model.sequelize.query(query, { type: QueryTypes.UPDATE });
                return { affectedRows: res[1] };
            } catch (error) {
                return Promise.reject(new DatabaseError("Internal server error", "", req, error instanceof Error ? error : undefined));
            }
        },

        async delete(req: Condition<F, T>[]) {
            let query = "";
            let bind = {}
            try {
                let aggregate = {}
                const where = qi.queryBuilder.getWhere(model, req, bind, aggregate);
                const queryInterface = model.sequelize.queryInterface
                query = "delete from " + queryInterface.queryGenerator.quoteTable(model.table.tableName) + (where.text ? " where " + where.text + ";" : ";");
                const res = await model.sequelize.query(query, { bind: bind, type: QueryTypes.DELETE });
                return { affectedRows: res };
            } catch (error) {
                const message = error instanceof Error ? error.message : "Internal server error";
                return Promise.reject(new DatabaseError(message, query, bind, error instanceof Error ? error : undefined));
            }
        }
    }
}