import Sequelize, { AbstractDialect, Model, ModelStatic, sql } from '@sequelize/core';
import { FunctionCall, FunctionDefinitions, FunctionParameter, SelectFunctionDefinitions } from 's-api';
import { getSequelizeDataType } from '../table';
import { Bind } from './bind';


export type FunctionImplementation<Defs extends FunctionDefinitions, Model = {}> = {
    getValue: <M extends Model, T extends {}, Type extends object>(
        model: M,
        value: FunctionCall<Type, any, any> | FunctionParameter<any, T, Defs> | Extract<keyof T, string> | { value: unknown; } | string,
        bind: Bind,
        aggregate: Record<string, boolean>,
        needsAggregate?: boolean
    ) => { text: string, bind: unknown };
    f<F extends keyof Defs, M extends Model>(model: M, f: F, params: Defs[keyof Defs]["params"], bind: Bind, aggregate: Record<string, boolean>): { text: string, bind: unknown };
};

export class SequelizeFunctionImpl<F extends FunctionDefinitions, M extends ModelStatic> implements FunctionImplementation<F, M> {
    constructor(
        private dialect: AbstractDialect
    ) { }

    getValue<T extends {}, Type extends object>(
        model: ModelStatic<Model<T>>,
        value: FunctionCall<Type, any, any> | FunctionParameter<any, T, F> | Extract<keyof T, string> | { value: unknown; } | string,
        bind: Bind,
        aggregate: Record<string, boolean>,
        needsAggregate?: boolean
    ): { text: string, bind: unknown } {
        const attributes = model.getAttributes();
        if (typeof value == "string" && value in attributes) {
            const attr = attributes[value as keyof T];
            const columnName = attr.columnName ?? value;
            aggregate[value] = needsAggregate ?? false;

            const a = `${this.dialect.queryGenerator.quoteTable(model.modelDefinition.table.tableName)}.${this.dialect.queryGenerator.quoteIdentifier(columnName)}`;
            if (String(attr.type) === "TEXT") {
                return { text: a, bind };
            } else if (attr.type) {
                return { text: `CAST(${a} AS ${attr.type})`, bind };
            }
            return { text: a, bind };
        } else if (typeof value === "object" && "function" in value) {
            return this.f(model, value.function, value.params, bind, aggregate);
        } else if (typeof value === "object" && "value" in value) {
            const val = value.value;
            if (Array.isArray(val)) {
                if (this.dialect.name === "postgres") {
                    return { text: this.dialect.queryGenerator.formatSqlExpression(sql`${val}`), bind };
                } else if (this.dialect.name === "sqlite3") {
                    return { text: `(${val.map((v) => typeof v === "string" ? this.dialect.queryGenerator.quoteIdentifier(v) : v).join(", ")})`, bind };
                }
            }
            return { text: this.dialect.queryGenerator.formatSqlExpression(sql`${val}`), bind };
        } else {
            throw new Error("Invalid value: " + JSON.stringify(value));
        }
    }

    f<T extends {}>(
        model: ModelStatic<Model<T>>,
        f: keyof F,
        params: F[keyof F]["params"],
        bind: Bind,
        aggregate: Record<string, boolean>
    ): { text: string, bind: unknown } {
        const func = f as keyof SelectFunctionDefinitions;
        switch (func) {
            case "+":
                if (params[1])
                    return { text: `(${this.getValue(model, params[0], bind, aggregate).text} + ${this.getValue(model, params[1], bind, aggregate).text})`, bind };
                throw new Error("Invalid number of parameters for function +");
            case "-":
                if (params[1])
                    return { text: `(${this.getValue(model, params[0], bind, aggregate).text} - ${this.getValue(model, params[1], bind, aggregate).text})`, bind };
                throw new Error("Invalid number of parameters for function -");
            case "*":
                if (params[1])
                    return { text: `(${this.getValue(model, params[0], bind, aggregate).text} * ${this.getValue(model, params[1], bind, aggregate).text})`, bind };
                throw new Error("Invalid number of parameters for function *");
            case "/":
                if (params[1])
                    return { text: `(${this.getValue(model, params[0], bind, aggregate).text} / ${this.getValue(model, params[1], bind, aggregate).text})`, bind };
                throw new Error("Invalid number of parameters for function /");
            case "concat":
                if (params.length > 1) {
                    let s = params.map(p => this.getValue(model, p, bind, aggregate).text).join(" || ");
                    return { text: s, bind };
                } throw new Error("Invalid number of parameters for function ||");
            case "cast":
                if (params && params.length > 0) {
                    const value = this.getValue(model, params[0], bind, aggregate).text;
                    const type = getSequelizeDataType(this.dialect.name as "postgres" | "sqlite3", params[1].value);
                    const text = this.dialect.queryGenerator.formatSqlExpression(sql.cast(sql.attribute("placeholder"), type));
                    return {
                        text: text.replace('"placeholder"', value),
                        bind
                    };
                } else {
                    throw new Error("Invalid number of parameters for function cast");
                }
            case "=":
            case ">":
            case "<":
            case ">=":
            case "<=":
            case "like":
            case "~":
                if (Array.isArray(params) && params.length === 2) {
                    const left = this.getValue(model, params[0], bind, aggregate);
                    const right = this.getValue(model, params[1], bind, aggregate);
                    return { text: `${left.text} ${func} ${right.text}`, bind };
                } else {
                    throw new Error("Invalid number of parameters for function " + func);
                }
            case "in":
                if (this.dialect.name === "postgres") {
                    if (Array.isArray(params) && params.length === 2) {
                        const left = this.getValue(model, params[0], bind, aggregate);
                        const right = this.getValue(model, params[1], bind, aggregate);
                        return { text: `${left.text} IN (${right.text})`, bind };
                    } else {
                        throw new Error("Invalid number of parameters for function " + func);
                    }
                } else if (this.dialect.name === "sqlite3") {
                    if (Array.isArray(params) && params.length === 2) {
                        const left = this.getValue(model, params[0], bind, aggregate);
                        const right = this.getValue(model, params[1], bind, aggregate);
                        return { text: `${left.text} IN ${right.text}`, bind };
                    } else {
                        throw new Error("Invalid number of parameters for function " + func);
                    }
                }
            case "between":
                if (Array.isArray(params) && params.length === 3) {
                    return { text: `${this.getValue(model, params[0], bind, aggregate).text} BETWEEN ${this.getValue(model, params[1], bind, aggregate).text} AND ${this.getValue(model, params[2], bind, aggregate).text}`, bind };
                } else if (Array.isArray(params) && params.length === 2) {
                    throw new Error("Invalid number of parameters for function " + func);
                }
            case "not":
                if (Array.isArray(params) && params.length === 1) {
                    return { text: `NOT(${this.getValue(model, params[0], bind, aggregate).text})`, bind };
                } else {
                    throw new Error("Invalid number of parameters for function not");
                }
            case "count":
                if (params && params.length === 1 && typeof params[0] === "string") {
                    const val = this.getValue(model, params[0], bind, aggregate, true);
                    return { text: `COUNT(${val.text}) `, bind };
                } else {
                    throw new Error("Invalid number of parameters for function count");
                }
            case "sum":
                if (params && params.length === 1) {
                    const val = this.getValue(model, params[0], bind, aggregate, true);
                    return { text: `${func}(${val.text})`, bind };
                } else {
                    throw new Error("Invalid number of parameters for function ");
                }
            case "avg":
            case "min":
            case "max":
                if (params && params.length === 1) {
                    const val = this.getValue(model, params[0], bind, aggregate, true);
                    return { text: `${func}(${val.text})`, bind };
                } else {
                    throw new Error("Invalid number of parameters for function ");
                }
            case "and":
            case "or":
                if(Array.isArray(params) && params.length ===2){
                    return { text: `(${this.getValue(model, params[0], bind, aggregate).text} ${func.toUpperCase()} ${this.getValue(model, params[1], bind, aggregate).text})`, bind };
                } else if (Array.isArray(params) && params.length > 2) {
                    const parts = params.map(p => this.getValue(model, p, bind, aggregate).text);
                    return { text: `(${parts.join(` ${func.toUpperCase()} `)})`, bind };
                }
            default:
                if (Array.isArray(params) && params.length > 0) {
                    return {
                        text: String(f) + "(" + params.map((p: any) => this.getValue(model, p, bind, aggregate).text).join(", ") + ")",
                        bind
                    };
                } else {
                    return {
                        text: this.dialect.queryGenerator.formatSqlExpression(sql`${Sequelize.fn(String(f))}`, bind),
                        bind
                    };
                }
        }
    }
}

