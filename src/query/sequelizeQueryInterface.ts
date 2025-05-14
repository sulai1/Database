import { AbstractQueryInterface, BindOrReplacements, Model, ModelStatic, Op, OrderItem, ProjectionAlias, QueryTypes, Sequelize, sql, WhereOptions } from '@sequelize/core';
import { Attribute, Comparator, FilterOptions, FilterRequest, isAggregate, isAndCondition, isCondition, isFunction, isOrCondition, isSelectRenameOptions, SelectOptions } from 's-api';

import { TableDefinition } from '../table';
import { Bind } from './bind';
import { QueryInterface } from './queryInterface';

export type Agg = Record<string, boolean>;

const operatorLookup: { [key in Comparator]: any } = {
    "=": Op.eq,
    "!=": Op.ne,
    ">": Op.gt,
    "<": Op.lt,
    ">=": Op.gte,
    "<=": Op.lte,
    "like": Op.like,
    "in": Op.in
}

export class SequelizeQueryInterface<M extends { [key: string]: {} } = {}> implements QueryInterface {
    private queryInterface: AbstractQueryInterface;
    constructor(private sequelize: Sequelize) {
        this.queryInterface = sequelize.getQueryInterface()
    }

    async query<T extends {}>(sql: string, options: {
        replacements?: BindOrReplacements | undefined,
        validateResult?: (row: T) => { valid: boolean, errors: string[] },
    }): Promise<T[]> {
        const res = await this.sequelize.query<T>(sql, { replacements: options.replacements, type: QueryTypes.SELECT });
        const validator = options.validateResult;
        if (validator) {
            res.forEach((row) => {
                const valid = validator(row);
                if (!valid.valid) {
                    throw new Error(`Validation failed: ${valid.errors.join(", ")}`);
                }
            });
        }
        return res;
    }

    async createTable<T>(tableName: string, attributes: TableDefinition<T>): Promise<void> {
        await this.queryInterface.createTable(tableName, attributes);
    }

    getAttributes<T extends {}, C extends Partial<T> = T>(
        model: ModelStatic<Model<T, C>>,
        options: SelectOptions<T>,
        bind: Bind
    ) {
        const attributes = model.getAttributes();
        const include: ProjectionAlias[] = [];
        const exclude: (Extract<keyof T, string>)[] = [];
        const aggregate: Agg = {};

        if (Array.isArray(options)) {
            for (const a in attributes) {
                if (options.includes(a))
                    include.push([a, a]);
                else {
                    exclude.push(a);
                }
            }
            return { include, exclude };
        }

        if (isSelectRenameOptions(options)) {
            for (const a in options) {
                const v = options?.[a];
                let val = v ? this.getValue(model, v, bind, aggregate) : undefined;
                if (val)
                    include.push([val, a]);
            }
            for (const a in attributes) {
                if (!include.includes([a, a])) {
                    exclude.push(a);
                }
            }
        } else {
            for (const a in attributes) {
                include.push([a, a]);
            }
        }
        return { include, exclude, aggregate };
    }

    getValue<T extends {}, Type, C extends Partial<T> = T>(model: ModelStatic<Model<T, C>>, value: Attribute<T, Type>, bind: Bind, aggregate: Agg): any {
        const attributes = model.getAttributes();
        if (typeof value == "string" && value in attributes) {
            const attr = attributes[value];
            aggregate[value] = false;
            if (attr === undefined) {
                return sql.attribute(value + "::text");
            }
            return sql.cast(sql.attribute(value), attr.type);
        } else if (isFunction<T, Type>(value)) {
            switch (value.function) {
                case "substring":
                    return value.params[1] ?
                        value.params[2] ?
                            Sequelize.fn(value.function,
                                this.getValue(model, value.params[0], bind, aggregate),
                                this.getValue(model, value.params[1], bind, aggregate),
                                this.getValue(model, value.params[2], bind, aggregate)) :
                            Sequelize.fn(value.function,
                                this.getValue(model, value.params[0], bind, aggregate),
                                this.getValue(model, value.params[1], bind, aggregate)) :
                        undefined;
                case "upper":
                case "lower":
                    return Sequelize.fn(value.function, this.getValue(model, value.params[0], bind, aggregate));
                case "+":
                    if (value.params[1])
                        return sql`${this.getValue(model, value.params[0], bind, aggregate)} + ${this.getValue(model, value.params[1], bind, aggregate)}`;
                    throw new Error("Invalid number of parameters for function +");
                case "-":
                    if (value.params[1])
                        return sql`${this.getValue(model, value.params[0], bind, aggregate)} - ${this.getValue(model, value.params[1], bind, aggregate)}`;
                    throw new Error("Invalid number of parameters for function -");
                case "*":
                    if (value.params[1])
                        return sql`${this.getValue(model, value.params[0], bind, aggregate)} * ${this.getValue(model, value.params[1], bind, aggregate)}`;
                    throw new Error("Invalid number of parameters for function *");
                case "/":
                    if (value.params[1])
                        return sql`${this.getValue(model, value.params[0], bind, aggregate)} / ${this.getValue(model, value.params[1], bind, aggregate)}`;
                    throw new Error("Invalid number of parameters for function /");
                case "round":
                    if (value.params[1])
                        return Sequelize.fn(value.function, this.getValue(model, value.params[0], bind, aggregate), this.getValue(model, value.params[1], bind, aggregate));
                    throw new Error("Invalid number of parameters for function round");
                case "||":
                    if (value.params[1])
                        return sql`${this.getValue(model, value.params[0], bind, aggregate)} || ${this.getValue(model, value.params[1], bind, aggregate)}`;
                    throw new Error("Invalid number of parameters for function ||");
            }
        } else if (isAggregate(value)) {
            aggregate[value.column] = true;
            const attr = model.getAttributes()[value.column as keyof T];
            if (value.aggregate === "count")
                return sql.cast(sql`${sql.identifier(value.aggregate)}(${sql.attribute(value.column)})`, "integer");
            return sql.cast(sql`${sql.identifier(value.aggregate)}(${sql.attribute(value.column)})`, attr.type);
        } else if (typeof value === "object" && "value" in value) {
            return value.value;
        }
    }

    getWhere<T extends {}, C extends Partial<T> = T>(model: ModelStatic<Model<T, C>>, options: FilterOptions<T>, bind: Record<string, any>, aggregate: Agg): WhereOptions<T> {
        if (!options) return {};
        const conditions = [];
        if (Array.isArray(options)) {
            for (const v of options) {
                if (isCondition(v)) {
                    const cond = sql.where(
                        this.getValue<T, any, C>(model, v.left, bind, aggregate),
                        operatorLookup[v.op],
                        this.getValue<T, any, C>(model, v.right, bind, aggregate));
                    conditions.push(cond);
                } else if (isOrCondition<T>(v)) {
                    conditions.push({ [Op.or]: this.getWhere(model, v.or, bind, aggregate) });
                } else if (isAndCondition<T>(v)) {
                    conditions.push({ [Op.and]: this.getWhere(model, v.and, bind, aggregate) });
                }
            }
        } else { // simple object
            for (const key in options) {
                conditions.push({
                    [Op.and]: sql.where(
                        this.getValue<T, any, C>(model, key, bind, aggregate),
                        operatorLookup["="],
                        this.getValue<T, any, C>(model, { value: options[key] }, bind, aggregate)
                    )
                });
            }
        }
        return conditions;
    }

    selectQuery<
        T extends {},
        S extends SelectOptions<T> = undefined,
        C extends Partial<T> = T,
        M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>
    >(
        model: M,
        sequelize: Sequelize,
        req: FilterRequest<T, S>,
    ): { query: string, bind: Bind } {
        let bind = {};
        const where = req?.where ? { [Op.and]: this.getWhere<T, C>(model, req.where, bind, {}) } : {};
        const { include, aggregate } = this.getAttributes(model, req?.attributes, bind);
        const groups = [];
        let needsGrouping = false;
        for (const key in aggregate) {
            if (!aggregate[key]) {
                groups.push(key);
            } else {
                needsGrouping = true;
            }
        }
        const qOptions = {
            attributes: include,
            where: where,
            group: needsGrouping ? groups : [],
            limit: req && "limit" in req ? req?.limit : undefined,
            offset: req && "offset" in req ? req?.offset : undefined,
            order: (req?.order ?? []) as OrderItem[],
            model,
        };
        const query = sequelize.queryGenerator.selectQuery(model.table.tableName, qOptions);
        return {
            query: query, bind
        }
    }

}