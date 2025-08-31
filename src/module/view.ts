import Sequelize, { Model, ModelStatic, QueryTypes } from "@sequelize/core";
import { FilterModule, FilterRequest, InferAttributes, InferSelectedAttributes, SelectOptions } from "s-api";
import { BaseError, Constructor, Maybe } from "s-common";
import { defineModel } from "../database";
import { DatabaseError } from "../databaseError";
import { Bind } from "../query/bind";
import { SequelizeQueryInterface } from "../query";

export class ViewModel<T extends object> implements FilterModule<T> {
    readonly modelStatic: ModelStatic<Model<T, T>>;
    queryInterface: SequelizeQueryInterface;
    quote: string;

    constructor(
        public readonly sequelize: Sequelize,
        public readonly model: Constructor<T>,
        public from: string
    ) {
        this.modelStatic = defineModel(this.model.name, this.model, this.sequelize);

        this.queryInterface = new SequelizeQueryInterface(this.sequelize);
        this.quote = sequelize.dialect.name === "postgres" ? '"' : "`";
    }

    async find<S extends SelectOptions<T>>(req: FilterRequest<T, S>): Promise<Maybe<InferSelectedAttributes<T, S>[], DatabaseError>> {
        let q: string = "";
        let b: Bind = {};
        try {
            const { query, bind } = this.queryInterface.queryBuilder.selectQuery(this.modelStatic, req);
            q = query;
            b = bind;

            q = q.replace(`FROM ${this.quote}${this.modelStatic.table.tableName}${this.quote}`, "FROM " + this.from + "  as " + this.modelStatic.table.tableName);
            q = q.replace(new RegExp(`${this.quote}${this.modelStatic.table.tableName}${this.quote}.`, 'g'), "");

            const res = await this.sequelize.query<InferSelectedAttributes<T, S>>(q, { bind, type: QueryTypes.SELECT });
            return { data: res, success: true };
        }
        catch (error) {
            console.error(error);
            return {
                success: false, error: new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined)
            }
        }
    }

    async findOne<S extends SelectOptions<T>>(req: FilterRequest<T, S>): Promise<Maybe<InferSelectedAttributes<T, S>, BaseError>> {
        const res = await this.find<S>({ ...req, limit: 1 });
        if (res.success && res.data.length > 0) {
            return { data: res.data[0], success: true };
        }
        return { success: false, error: new DatabaseError("Not found", "", req) };
    }

}