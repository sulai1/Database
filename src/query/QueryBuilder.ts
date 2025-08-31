import Sequelize, { AbstractDialect, AbstractQueryGenerator, DataTypes, Model, ModelStatic, Op, OrderItem, ProjectionAlias, sql, WhereOptions } from '@sequelize/core';
import { Attribute, DataType, FilterOptions, FilterRequest, isAggregate, isAndCondition, isCondition, isFunction, isNotCondition, isOrCondition, isSelectRenameOptions, SelectOptions } from 's-api';
import { Bind } from './bind';
import { operatorLookup } from './SequelizeQueryInterface';
import { getSequelizeDataType } from '../table';

export interface QueryBuilder {
    selectQuery<
        T extends {},
        S extends SelectOptions<T>>(
            model: any,
            req: FilterRequest<T, S>
        ): { query: string; bind: Bind; };
}

export class SequelizeQueryBuilder implements QueryBuilder {
    queryGenerator: AbstractQueryGenerator;

    constructor(private dialect: AbstractDialect, private formatter?: (value: string) => string) {
        this.queryGenerator = this.dialect.queryGenerator;
    }

    selectQuery<
        T extends {},
        S extends SelectOptions<T>,
        C extends Partial<T> = T,
        M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>>(
            model: M,
            req: FilterRequest<T, S>
        ): { query: string; bind: Bind; } {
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
        const query = this.queryGenerator.selectQuery(model.table.tableName, qOptions);
        return {
            query: query, bind
        };
    }

    getAttributes<T extends {}, C extends Partial<T> = T>(
        model: ModelStatic<Model<T, C>>,
        options: SelectOptions<T>,
        bind: Bind
    ) {
        const attributes = model.getAttributes();
        const include: ProjectionAlias[] = [];
        const exclude: (Extract<keyof T, string>)[] = [];
        const aggregate: Record<string, boolean> = {};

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

    getValue<T extends {}, Type, C extends Partial<T> = T>(
        model: ModelStatic<Model<T, C>>,
        value: Attribute<T, Type>,
        bind: Bind,
        aggregate: Record<string, boolean>
    ): any {
        const attributes = model.getAttributes();
        if (typeof value == "string" && value in attributes) {
            const attr = attributes[value];
            const columnName = attr.columnName ?? value;
            aggregate[columnName] = false;
            const a = sql.attribute(columnName);
            if (String(attr.type) === "TEXT") {
                return a;
            } else if (attr.type) {
                return sql.cast(a, attr.type)
            } else {
                return a;
            }
            return a;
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
                    if (value.params.length > 1) {
                        let s = this.getValue(model, value.params[0], bind, aggregate);
                        for (let i = 1; i < value.params.length; i++) {
                            s = sql`${s} || ${this.getValue(model, value.params[i], bind, aggregate)}`;
                        }
                        return s;
                    } throw new Error("Invalid number of parameters for function ||");
                case "cast":
                    if (value.params && value.params.length > 0) {
                        return sql.cast(
                            this.getValue(model, value.params[0], bind, aggregate),
                            getSequelizeDataType(this.dialect.name as "postgres" | "sqlite3", value.params[1] as DataType)
                        );
                    } else {
                        throw new Error("Invalid number of parameters for function cast");
                    }
                default:
                    if (value.params && value.params.length > 0) {
                        return Sequelize.fn(value.function,
                            ...value.params.map((p) => this.getValue(model, p, bind, aggregate)));
                    } else {
                        return Sequelize.fn(value.function);
                    }
            }
        } else if (isAggregate(value)) {
            aggregate[value.column] = true;
            const attr = model.getAttributes()[value.column as keyof T];
            const agg = sql`${sql.identifier(value.aggregate)}(${sql.attribute(value.column)})`;
            if (value.aggregate === "count") {
                return sql.cast(agg, "integer");
            } else if (String(attr.type) === "TEXT") {
                return agg;
            } else if (attr.type) {
                return sql.cast(agg, attr.type)
            } else {
                return agg;
            }
        } else if (typeof value === "object" && "value" in value) {
            if (Array.isArray(value.value)) {
                return value.value;
            }
            return sql`${value.value}`;
        }
    }

    getWhere<T extends {}, C extends Partial<T> = T>(
        model: ModelStatic<Model<T, C>>,
        options: FilterOptions<T>,
        bind: Record<string, any>,
        aggregate: Record<string, boolean>
    ): WhereOptions<T> {
        if (!options) return {};
        const conditions = [];
        if (Array.isArray(options)) {
            for (const v of options) {
                if (isCondition(v)) {
                    const cond = sql.where(
                        this.getValue<T, any, C>(model, v.left, bind, aggregate),
                        operatorLookup[v.op],
                        v.op === "between" ?
                            [
                                this.getValue<T, any, C>(model, v.right[0], bind, aggregate),
                                this.getValue<T, any, C>(model, v.right[1], bind, aggregate)
                            ]
                            :
                            this.getValue<T, any, C>(model, v.right, bind, aggregate));
                    conditions.push(cond);
                } else if (isOrCondition<T>(v)) {
                    conditions.push({ [Op.or]: this.getWhere(model, v.or, bind, aggregate) });
                } else if (isAndCondition<T>(v)) {
                    conditions.push({ [Op.and]: this.getWhere(model, v.and, bind, aggregate) });
                } else if (isNotCondition<T, any>(v)) {
                    conditions.push({
                        [Op.not]: this.getWhere(model, [v.not], bind, aggregate)
                    });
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

}
