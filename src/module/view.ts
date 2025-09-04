import Sequelize, { Model, ModelStatic, QueryTypes } from "@sequelize/core";
import { FilterModule, FilterRequest, FunctionDefinitions, SelectAttributes, SelectResult, StandardFunctionDefinitions } from "s-api";
import { Constructor } from "s-common";
import { defineModel } from "../database";
import { DatabaseError } from "../databaseError";
import { SequelizeQueryInterface } from "../query";
import { Bind } from "../query/bind";

export class ViewModel<T extends object, F extends FunctionDefinitions = StandardFunctionDefinitions> implements FilterModule<T, F> {
    readonly modelStatic: ModelStatic<Model<T, T>>;
    queryInterface: SequelizeQueryInterface<F>;
    quote: string;

    constructor(
        public readonly sequelize: Sequelize,
        public readonly model: Constructor<T>,
        public from: string,
    ) {
        this.modelStatic = defineModel(this.model.name, this.model, this.sequelize);

        this.queryInterface = new SequelizeQueryInterface<F>(this.sequelize);
        this.quote = sequelize.dialect.name === "postgres" ? '"' : "`";
    }

    async find<Attributes extends SelectAttributes<T, F>>(options: FilterRequest<T, F>): Promise<SelectResult<T, F, Attributes>> {

        let q: string = "";
        let b: Bind = {};
        try {
            const { query, bind } = this.queryInterface.queryBuilder.selectQuery(this.modelStatic, options);
            q = query;
            b = bind;

            q = q.replace(`FROM ${this.quote}${this.modelStatic.table.tableName}${this.quote}`, "FROM " + this.from + "  as " + this.modelStatic.table.tableName);
            q = q.replace(new RegExp(`${this.quote}${this.modelStatic.table.tableName}${this.quote}.`, 'g'), "");

            const res = await this.sequelize.query<SelectResult<T, F, Attributes>[number]>(q, { bind, type: QueryTypes.SELECT });
            return res;
        }
        catch (error) {
            console.error(error);
            return Promise.reject(new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined));
        }
    }
}