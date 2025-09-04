import { AbstractDialect, AbstractQueryGenerator, Model, ModelStatic, ProjectionAlias, sql } from '@sequelize/core';
import { Condition, FilterRequest, FunctionDefinition, SelectAttributes } from 's-api';
import { Bind } from './bind';
import { FunctionImplementation } from './FunctionImplementation';
import { object } from 'zod';

export interface QueryBuilder<F extends Record<string, FunctionDefinition<any, any>> = Record<string, FunctionDefinition<any, any>>> {
    selectQuery<T extends {}>(
        model: any,
        req: FilterRequest<T, F>
    ): { query: string; bind: Bind; };
}

export class SequelizeQueryBuilder<F extends Record<string, FunctionDefinition<any, any>>> implements QueryBuilder<F> {
    queryGenerator: AbstractQueryGenerator;

    constructor(
        readonly dialect: AbstractDialect,
        readonly functions: FunctionImplementation<F, ModelStatic>
    ) {
        this.queryGenerator = dialect.queryGenerator;
    }

    selectQuery<
        T extends {},
        C extends Partial<T> = T,
        M extends ModelStatic<Model<T, C>> = ModelStatic<Model<T, C>>>(
            model: M,
            req: FilterRequest<T, F>
        ): { query: string; bind: Bind; } {
        let bind = {};
        const where = req?.where ? this.getWhere<T, C>(model, req.where, bind, {}) : {};
        let attributes: string = "*";
        let aggregate: Record<string, boolean> = {};
        if (req.attributes) {
            const { text, aggregate: _aggregate, bind: _bind } = this.getAttributes(model, req.attributes, bind);
            aggregate = _aggregate;
            bind = { ...bind, ..._bind };
            attributes = text;
        } else {
            const attrs = model.getAttributes();
            const attrList = [];
            for (const a in attrs) {
                const attr = attrs[a];
                attrList.push(`${this.dialect.queryGenerator.formatSqlExpression(sql`${sql.attribute(attr.columnName)}`)} as "${attr.columnName}"`);
            }
            attributes = attrList.join(", ");
        }
        const groups = [];
        let needsGrouping = false;
        for (const key in aggregate) {
            if (!aggregate[key]) {
                groups.push(key);
            } else {
                needsGrouping = true;
            }
        }
        let query = `SELECT ` + attributes
            + " FROM " + this.dialect.queryInterface.quoteIdentifier(model.modelDefinition.table.tableName);
        if ("text" in where)
            query += " WHERE " + where.text;
        if (needsGrouping && Object.keys(aggregate).some(g => aggregate[g] === false))
            query += " GROUP BY " + groups.map(g => `${this.functions.getValue(model, g, bind, aggregate).text}`).join(", ");
        if (req.orderBy)
            query += " ORDER BY " + req.orderBy.map(o => `${this.functions.getValue(model, o[0], bind, aggregate).text} ${o[1]}`).join(", ");
        if (req.limit)
            query += " LIMIT " + req.limit;
        if (req.offset)
            query += " OFFSET " + req.offset;
        query += ";";
        return {
            query: query, bind
        };
    }

    getAttributes<T extends {}, C extends Partial<T> = T>(
        model: ModelStatic<Model<T, C>>,
        options: SelectAttributes<T, F>,
        bind: Bind
    ): { text: string, exclude: (Extract<keyof T, string>)[], bind: Bind, aggregate: Record<string, boolean> } {
        const attributes = model.getAttributes();
        const include: ProjectionAlias[] = [];
        const exclude: (Extract<keyof T, string>)[] = [];
        const aggregate: Record<string, boolean> = {};
        let text = ""
        for (const a in options) {
            const v = options?.[a];
            let val = v ? this.functions.getValue(model, v, bind, aggregate) : undefined;
            text += val ? text ? `, ${val.text} AS "${a}"` : `${val.text} AS "${a}"` : "";
        }
        return { text, exclude, bind, aggregate };
    }

    getWhere<T extends {}, C extends Partial<T> = T>(
        model: ModelStatic<Model<T, C>>,
        options: Condition<F, any>[],
        bind: Record<string, any>,
        aggregate: Record<string, boolean>
    ): { text: string, bind: unknown } {
        if (!options) return { text: "", bind: {} };
        const conditions = [];
        for (const v of options) {
            if (!Array.isArray(v.params) || v.params.length <= 0 || typeof v.function !== "string") {
                throw new Error("Invalid condition: " + JSON.stringify(v));
            }
            conditions.push(this.functions.f(model, v.function, v.params, bind, aggregate));
        }
        const t = conditions.map(c => `${c.text}`).join(' AND ');
        return {
            text: conditions.length > 0 ? t : "", bind: Object.assign({}, ...conditions.map(c => c.bind))
        };
    }

}
