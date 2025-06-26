import { Model, ModelStatic, QueryTypes, Sequelize, WhereOptions } from "@sequelize/core";
import { CRUDModule, FilterOptions } from "s-api";
import { DatabaseError } from "../databaseError";
import { SequelizeQueryInterface } from "../query";
import { createFilterModel } from "./filterModule";

export function createSequelizeCRUDModel<
    T extends {},
    C extends Partial<T> = T,
    M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>
>(
    model: M,
    sequelize: Sequelize,
): CRUDModule<T, C> {
    const findModule = createFilterModel<T, C, M>(model, sequelize);
    const qi = new SequelizeQueryInterface(sequelize);
    return {
        ...findModule,
        async create(req: C[]): Promise<Awaited<ReturnType<CRUDModule<T, C>["create"]>>> {
            let query = "";
            try {
                if (!Array.isArray(req)) req = [req];
                const attributes = model.getAttributes()
                for (const key in attributes) {
                    const a = attributes[key];
                    const def = a.defaultValue;
                    if (def && def instanceof Function) {
                        req.forEach(r => {
                            if (!(key in r)) {
                                r[key] = def();
                            }
                        })
                    }
                }
                query = sequelize.queryInterface.queryGenerator.bulkInsertQuery(model.table.tableName, req);
                const res = await sequelize.query(query, { type: QueryTypes.INSERT });
                return { data: { affectedRows: res[1] }, success: true };
            } catch (error) {
                return {
                    success: false, error: new DatabaseError("Internal server error", query, req, error instanceof Error ? error : undefined)
                }
            }
        },
        async update(req: {
            value: Partial<T>;
            where: FilterOptions<T>;
        }): Promise<Awaited<ReturnType<CRUDModule<T, C>["update"]>>> {
            let query: {
                query: string,
                bind?: unknown[]
            } = {
                query: "",
                bind: [],
            };
            try {
                let aggregate = {}
                const where: WhereOptions<T> = qi.queryBuilder.getWhere(model, req.where, {}, aggregate);
                const queryInterface = model.sequelize.queryInterface
                query = queryInterface.queryGenerator.updateQuery(model.table.tableName, req.value, where);
                const res = await model.sequelize.query(query.query, { bind: query?.bind, type: QueryTypes.UPDATE });
                return { data: { affectedRows: res[1] }, success: true };
            } catch (error) {
                return {
                    success: false, error: new DatabaseError("Internal server error", "", req, error instanceof Error ? error : undefined)
                }
            }
        },
        async delete(req: FilterOptions<T>): Promise<Awaited<ReturnType<CRUDModule<T, C>["delete"]>>> {
            let query = "";
            let bind = {}
            try {
                let aggregate = {}
                const where: WhereOptions<T> = qi.queryBuilder.getWhere(model, req, bind, aggregate);
                const queryInterface = model.sequelize.queryInterface
                query = queryInterface.queryGenerator.bulkDeleteQuery(model.table.tableName, { where: where });
                const res = await model.sequelize.query(query, { bind: bind, type: QueryTypes.DELETE });
                return { data: { affectedRows: res }, success: true };
            } catch (error) {
                const message = error instanceof Error ? error.message : "Internal server error";
                return { success: false, error: new DatabaseError(message, query, bind, error instanceof Error ? error : undefined) };
            }
        }
    }
}