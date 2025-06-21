import Sequelize, { Model, ModelStatic, QueryTypes } from "@sequelize/core";
import { FilterModule, FilterRequest } from "s-api";
import { BaseError, Constructor, Maybe } from "s-common";
import { defineModel } from "../database";
import { DatabaseError } from "../databaseError";
import { Bind } from "../query/bind";
import { SequelizeQueryInterface } from "../query/sequelizeQueryInterface";

export class ViewModel<T extends object> implements FilterModule<T> {
    readonly modelStatic: ModelStatic<Model<T, T>>;
    queryInterface: SequelizeQueryInterface<{}>;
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

    async find<A extends object = T>(req: FilterRequest<T, A>): Promise<Maybe<A[], DatabaseError>> {
        let q: string = "";
        let b: Bind = {};
        try {
            const { query, bind } = this.queryInterface.selectQuery(this.modelStatic, this.sequelize, req);
            q = query;
            b = bind;

            q = q.replace(`FROM ${this.quote}${this.modelStatic.table.tableName}${this.quote}`, "FROM " + this.from + "  as " + this.modelStatic.table.tableName);
            q = q.replace(new RegExp(`${this.quote}${this.modelStatic.table.tableName}${this.quote}.`, 'g'), "");

            const res = await this.sequelize.query<A>(q, { bind, type: QueryTypes.SELECT });
            return { data: res, success: true };
        }
        catch (error) {
            console.error(error);
            return {
                success: false, error: new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined)
            }
        }
    }

    async findOne<A extends object = T>(req: FilterRequest<T, A>): Promise<Maybe<A, BaseError>> {
        const res = await this.find({ ...req, limit: 1 });
        if (res.success && res.data.length > 0) {
            return { data: res.data[0], success: true };
        }
        return { success: false, error: new DatabaseError("Not found", "", req) };
    }

}