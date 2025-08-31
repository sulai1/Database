import { Model, ModelStatic, QueryTypes, Sequelize } from "@sequelize/core";
import { FilterModule, FilterRequest, InferSelectedAttributes, SelectOptions } from "s-api";
import { BaseError, Maybe } from "s-common";
import { DatabaseError } from "../databaseError";
import { Bind } from "../query/bind";
import { SequelizeQueryInterface } from "../query";

export function createFilterModel<
    T extends {},
    C extends Partial<T> = T,
    M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>
>(
    model: M,
    sequelize: Sequelize,
): FilterModule<T> {
    const queryInterface = new SequelizeQueryInterface(sequelize);
    return {
        async find<S extends SelectOptions<T>>(req: FilterRequest<T, S>): Promise<Maybe<InferSelectedAttributes<T, S>[], BaseError>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = queryInterface.queryBuilder.selectQuery<T, S, C>(model, req);
                q = query;
                b = bind;
                const res = await sequelize.query<InferSelectedAttributes<T, S>>(query, { bind, type: QueryTypes.SELECT });
                return { data: res, success: true };
            }
            catch (error) {
                console.error(error);
                return {
                    success: false, error: new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined)
                }
            }
        },
        async findOne<S extends SelectOptions<T>>(
            req: FilterRequest<T, S>,
        ): Promise<Maybe<InferSelectedAttributes<T, S>, DatabaseError>> {
            const res = await this.find<S>({ ...req, limit: 1 });
            if (res.success && res.data.length > 0) {
                return { data: res.data[0], success: true };
            }
            return { success: false, error: new DatabaseError("Not found", "", req) };
        }
    }
}