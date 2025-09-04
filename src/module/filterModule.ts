import { Cast, Literal, Model, ModelStatic, QueryTypes, Sequelize, Where } from "@sequelize/core";
import { FilterModule, FilterRequest, FunctionDefinition, SelectResult, SelectAttributes, StandardFunctionDefinitions, FunctionDefinitions, SelectFunctionDefinitions } from "s-api";
import { DatabaseError } from "../databaseError";
import { Bind } from "../query/bind";
import { FunctionImplementation, SequelizeFunctionImpl, SequelizeQueryInterface } from "../query";

export function createFilterModel<
    T extends {},
    C extends Partial<T> = T,
    M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>,
    F extends FunctionDefinitions = SelectFunctionDefinitions
>(
    model: M,
    sequelize: Sequelize,
    f: FunctionImplementation<F, ModelStatic> = new SequelizeFunctionImpl<F, ModelStatic>(sequelize.dialect)
): FilterModule<T, F> {
    const queryInterface = new SequelizeQueryInterface<F>(sequelize, f);
    return {
        async find<S extends SelectAttributes<T, F>>(req: FilterRequest<T, F>): Promise<SelectResult<T, F, S>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = queryInterface.queryBuilder.selectQuery<T, C>(model, req);
                q = query;
                b = bind;
                const res = await queryInterface.query<SelectResult<T, F, S>[number]>(query, { replacements: bind });
                return res;
            }
            catch (error) {
                console.error(error);
                return Promise.reject(new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined));
            }
        }
    }
}