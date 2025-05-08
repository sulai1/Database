import { Model, ModelStatic, Op, OrderItem, ProjectionAlias, QueryTypes, Sequelize, WhereOptions, sql } from "@sequelize/core";
import { CRUDModule, Comparator, DatabaseError, FilterModule, FilterOptions, FilterRequest, FilteredModel, FilteredResult, SelectOptions, Value, isAggregate, isAndCondition, isCondition, isFunction, isOrCondition, isSelectRenameOptions } from "s-api";
import { Flatten, Maybe } from "s-common";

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

type Bind = Record<string, string | number | boolean | object | Date | Array<string | number | boolean | Date | object>>;
type Agg = Record<string, boolean>;

export function getValue<T extends {}, Type, C extends Partial<T> = T>(model: ModelStatic<Model<T, C>>, value: Value<T, Type>, bind: Bind, aggregate: Agg): any {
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
                            getValue(model, value.params[0], bind, aggregate),
                            getValue(model, value.params[1], bind, aggregate),
                            getValue(model, value.params[2], bind, aggregate)) :
                        Sequelize.fn(value.function,
                            getValue(model, value.params[0], bind, aggregate),
                            getValue(model, value.params[1], bind, aggregate)) :
                    undefined;
            case "upper":
            case "lower":
                return Sequelize.fn(value.function, getValue(model, value.params[0], bind, aggregate));
            case "+":
                if (value.params[1])
                    return sql`${getValue(model, value.params[0], bind, aggregate)} + ${getValue(model, value.params[1], bind, aggregate)}`;
                throw new Error("Invalid number of parameters for function +");
            case "-":
                if (value.params[1])
                    return sql`${getValue(model, value.params[0], bind, aggregate)} - ${getValue(model, value.params[1], bind, aggregate)}`;
                throw new Error("Invalid number of parameters for function -");
            case "*":
                if (value.params[1])
                    return sql`${getValue(model, value.params[0], bind, aggregate)} * ${getValue(model, value.params[1], bind, aggregate)}`;
                throw new Error("Invalid number of parameters for function *");
            case "/":
                if (value.params[1])
                    return sql`${getValue(model, value.params[0], bind, aggregate)} / ${getValue(model, value.params[1], bind, aggregate)}`;
                throw new Error("Invalid number of parameters for function /");
            case "round":
                if (value.params[1])
                    return Sequelize.fn(value.function, getValue(model, value.params[0], bind, aggregate), getValue(model, value.params[1], bind, aggregate));
                throw new Error("Invalid number of parameters for function round");
            case "||":
                if (value.params[1])
                    return sql`${getValue(model, value.params[0], bind, aggregate)} || ${getValue(model, value.params[1], bind, aggregate)}`;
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

export function getWhere<T extends {}, C extends Partial<T> = T>(model: ModelStatic<Model<T, C>>, options: FilterOptions<T>, bind: Record<string, any>, aggregate: Agg): WhereOptions<T> {
    if (!options) return {};
    const conditions = [];
    if (Array.isArray(options)) {
        for (const v of options) {
            if (isCondition(v)) {
                const cond = sql.where(
                    getValue<T, any, C>(model, v.left, bind, aggregate),
                    operatorLookup[v.op],
                    getValue<T, any, C>(model, v.right, bind, aggregate));
                conditions.push(cond);
            } else if (isOrCondition<T>(v)) {
                conditions.push({ [Op.or]: getWhere(model, v.or, bind, aggregate) });
            } else if (isAndCondition<T>(v)) {
                conditions.push({ [Op.and]: getWhere(model, v.and, bind, aggregate) });
            }
        }
    } else { // simple object
        for (const key in options) {
            conditions.push({
                [Op.and]: sql.where(
                    getValue<T, any, C>(model, key, bind, aggregate),
                    operatorLookup["="],
                    getValue<T, any, C>(model, { value: options[key] }, bind, aggregate)
                )
            });
        }
    }
    return conditions;
}


function getAttributes<T extends {}, C extends Partial<T> = T>(
    model: ModelStatic<Model<T, C>>,
    options: SelectOptions<T>,
    bind: Bind,
    aggregate: Agg,
    associations?: Partial<{ [P in keyof T]: ModelStatic }>,

) {
    const attributes = model.getAttributes();
    const include: ProjectionAlias[] = [];
    const exclude: (Extract<keyof T, string>)[] = [];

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
            let val = v ? getValue(model, v, bind, aggregate) : undefined;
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
    // get associations and remove them from include
    const res: ModelStatic[] = [];
    if (associations) {
        for (let i = 0; i < include.length; i++) {
            const name = Array.isArray(include[i]) ? include[i]?.[0] : include[i];
            if (typeof name === "string" && name in associations) {
                const association = associations[name as keyof T];
                association && res.push(association);
                include.splice(i, 1);
            }
        }
    }
    return { include, exclude, associations: res };
}

export function selectQuery<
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
    let aggregate: Record<string, boolean> = {};
    const where = req?.where ? { [Op.and]: getWhere<T, C>(model, req.where, bind, {}) } : {};
    const { include } = getAttributes(model, req?.attributes, bind, aggregate);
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

export function SequelizeFilterModel<
    T extends {},
    C extends Partial<T> = T,
    M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>
>(
    model: M,
    sequelize: Sequelize,
): FilterModule<T> {
    return {
        async find<S extends SelectOptions<T> = undefined>(
            req: FilterRequest<T, S>,
        ): Promise<FilteredResult<T, S>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = selectQuery<T, S, C>(model, sequelize, req);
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

export function SequelizeViewModel<
    T extends { [key: string]: {} },
    M extends { [P in keyof T]: ModelStatic<Model<T, {}>> } = { [P in keyof T]: ModelStatic<Model<T, {}>> },
>(
    models: M,
    model: ModelStatic<Model<Flatten<T>>>,
    sequelize: Sequelize,
): FilterModule<Flatten<T>> {
    const quote = sequelize.dialect.name === "postgres" ? '"' : "`";
    return {
        async find<S extends SelectOptions<Flatten<T>> = undefined>(
            req: FilterRequest<Flatten<T>, S>,
        ): Promise<FilteredResult<Flatten<T>, S>> {
            let q: string = "";
            let b: Bind = {};
            try {
                const { query, bind } = selectQuery<Flatten<T>, S, Flatten<T>>(model, sequelize, req);
                q = query;
                b = bind;
                const tables: [string, string][] = []
                for (const key in models) {
                    const m = models[key];
                    const attributes = m.getAttributes();
                    for (const attr in attributes) {
                        q = q.replace(new RegExp(`${quote}${key}_${attr}${quote}`, 'g'), `${quote}${key}${quote}.${quote}${attr}${quote}`);
                        q = q.replace(new RegExp(`AS ${quote}${key}${quote}.${quote}${attr}${quote}`, 'g'), `AS ${quote}${key}_${attr}${quote}`);
                    }
                    tables.push([key, m.table.tableName]);
                }
                const from = tables.map(([alias, table]) => `${quote}${table}${quote} as ${quote}${alias}${quote}`).join(", ");
                q = q.replace(`FROM ${quote}${model.table.tableName}${quote}`, "FROM " + from);
                q = q.replace(new RegExp(`${quote}${model.table.tableName}${quote}.`, 'g'), "");

                const res = await sequelize.query<FilteredModel<Flatten<T>, S>>(q, { bind, type: QueryTypes.SELECT });
                return { data: res, success: true };
            }
            catch (error) {
                console.error(error);
                return {
                    success: false, error: new DatabaseError("Internal server error", q, b, error instanceof Error ? error : undefined)
                }
            }
        },
        async findOne<S extends SelectOptions<Flatten<T>> = undefined>(
            req: FilterRequest<Flatten<T>, S>,
        ): Promise<Maybe<FilteredModel<Flatten<T>, S>, DatabaseError>> {
            const res = await this.find({ ...req, limit: 1 });
            if (res.success && res.data.length > 0) {
                return { data: res.data[0], success: true };
            }
            return { success: false, error: new DatabaseError("Not found", "", req) };
        }
    }
}

export function SequelizeCRUDModel<
    T extends {},
    C extends Partial<T> = T,
    M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>
>(
    model: M,
    sequelize: Sequelize,
): CRUDModule<T, C> {
    const findModule = SequelizeFilterModel<T, C, M>(model, sequelize);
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
        async update(req): Promise<Awaited<ReturnType<CRUDModule<T, C>["update"]>>> {
            let query: {
                query: string,
                bind?: unknown[]
            } = {
                query: "",
                bind: [],
            };
            try {
                let aggregate = {}
                const where: WhereOptions<T> = getWhere(model, req.where, {}, aggregate);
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
        async delete(req): Promise<Awaited<ReturnType<CRUDModule<T, C>["delete"]>>> {
            let query = "";
            let bind = {}
            try {
                let aggregate = {}
                const where: WhereOptions<T> = getWhere(model, req, bind, aggregate);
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