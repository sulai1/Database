import { Model, ModelStatic, QueryTypes, Sequelize } from "@sequelize/core";
import { FilterModule, FilterRequest, FilteredModel, FilteredResult, SelectOptions } from "s-api";
import { Maybe } from "s-common";
import { DatabaseError } from "../databaseError";
import { Bind } from "../query/bind";
import { SequelizeQueryInterface } from "../query/sequelizeQueryInterface";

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
        async find<S extends SelectOptions<T> = undefined>(
            req: FilterRequest<T, S>,
        ): Promise<FilteredResult<T, S>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = queryInterface.selectQuery<T, S, C>(model, sequelize, req);
                q = query;
                b = bind;
                const res = await sequelize.query<FilteredModel<T, S>>(query, { bind, type: QueryTypes.SELECT });
                return { data: res, success: true };
            }
            catch (error) {
                console.error(error);
                return {
                    success: false, error: new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined)
                }
            }
        },
        async findOne<S extends SelectOptions<T> = undefined>(
            req: FilterRequest<T, S>,
        ): Promise<Maybe<FilteredModel<T, S>, DatabaseError>> {
            const res = await this.find({ ...req, limit: 1 });
            if (res.success && res.data.length > 0) {
                return { data: res.data[0], success: true };
            }
            return { success: false, error: new DatabaseError("Not found", "", req) };
        }
    }
}