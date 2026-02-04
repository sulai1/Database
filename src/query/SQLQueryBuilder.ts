import { Condition, Expression, FilterRequest, FunctionCall, FunctionsType, isFunctionCall, SelectAttributes } from "s-core";
import { SQLDialect } from "../SQLDialect";
import { QueryBuilder } from "./QueryBuilder";


export class SQLQueryBuilder<FuncDefs extends FunctionsType, Dialect extends SQLDialect<FuncDefs>> implements QueryBuilder {

    constructor(
        readonly dialect: Dialect,
    ) { }

    buildSelect(req: FilterRequest, tables: string | { [alias: string]: string; }): { query: string; bind: unknown[]; } {
        const bind: unknown[] = [];
        const parts: string[] = [];

        parts.push(this.select(req.attributes, bind));
        if (typeof tables === "string") {
            parts.push(this.from({ [tables]: tables }));
        } else {
            parts.push(this.from(tables));
        }

        if (req.where && req.where.length > 0) {
            parts.push(this.where(req.where, bind));
        }

        return { query: parts.join(" "), bind };
    }

    private resolveAttr<F extends Expression<any, any, FuncDefs>>(
        attr: F,
        bind: unknown[]
    ): string {
        if (typeof attr === "object" && "function" in attr) {
            const params = attr.params;
            const resolved = [];
            if (Array.isArray(params)) {
                for (const p in params) {
                    const param = params[p];
                    resolved.push(this.resolveAttr(param as Expression<any, any, FuncDefs>, bind));
                }
            }
            if (typeof attr.function !== "string") {
                throw new Error("Function name must be a string");
            }
            return this.dialect.function(attr.function, ...resolved);
        } else if (typeof attr === "string") {
            const t = attr.split(this.dialect.separator);
            return this.dialect.access(t[1] ?? t[0], t[1] ? t[0] : undefined);
        } else if (typeof attr === "object" && "value" in attr) {
            return this.dialect.bindParam(attr.value, bind);
        }
        throw new Error("Invalid attribute");
    }

    select<S extends SelectAttributes>(
        attrs: S | undefined,
        bind: unknown[]
    ): string {
        if (!attrs || attrs === null || Object.keys(attrs).length === 0) {
            return "SELECT * ";
        }
        const s = [];
        for (const newName in attrs) {
            const attr = attrs[newName];
            const sql = this.resolveAttr(attr as Expression, bind);
            s.push(this.dialect.rename(sql, newName));
        }
        return "SELECT " + s.join(",\n");
    }

    where(
        conditions: Condition<any, FuncDefs>[] | undefined,
        bind: unknown[]
    ): string {
        if (!conditions || conditions.length === 0) {
            return "";
        }
        const conditionStrings = conditions.map(cond => this.resolveAttr(cond as Condition, bind));
        return "WHERE " + conditionStrings.join(" AND ");
    }

    from(tables: { [alias: string]: string; }): string {
        const tableStrings = Object.entries(tables).map(([alias, table]) => {
            const tableName = this.dialect.quote(table);
            return this.dialect.rename(tableName, alias);
        });
        return "FROM " + tableStrings.join(", ");
    }

    orderBy(
        order: [string | FunctionCall<any>, direction: "ASC" | "DESC"][],
        bind: unknown[]
    ): string {
        if (order.length === 0) {
            return "";
        }
        const orderStrings = order.map(o => {
            const attr = this.resolveAttr(o[0] as Expression, bind).split(" ");
            return attr + " " + o[1];
        });
        return "ORDER BY " + orderStrings.join(", ");
    }

    groupBy(
        group: (string | FunctionCall<any>)[],
        bind: unknown[]
    ): string {
        if (group.length === 0) {
            return "";
        }
        const groupStrings = group.map(g => this.resolveAttr(g as Expression, bind));
        return "GROUP BY " + groupStrings.join(", ");
    }

    limit(limit: number | undefined): string {
        if (limit === undefined) {
            return "";
        }
        return "LIMIT " + limit;
    }
    offset(offset: number | undefined): string {
        if (offset === undefined) {
            return "";
        }
        return "OFFSET " + offset;
    }
}
