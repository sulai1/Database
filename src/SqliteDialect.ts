import { FunctionDefinitions, InferFunctionTypes } from "s-core";
import { SQLDialect } from "./SQLDialect";

export function isInfixFunction(name: string) {
    return ["+", "-", "*", "/", "||", "=", "<", ">", "<=", ">=", "!=", "~", "like", "and", "or"].includes(name);
}

export class SqliteDialect<T extends FunctionDefinitions> implements SQLDialect<InferFunctionTypes<T>> {
    readonly type = "sqlite";
    constructor(readonly functions: T) { }
    quote(identifier: string): string {
        return `"${identifier.replace(/"/g, '""')}"`;
    }

    access(attribute: string, table?: string): string {
        if (table) {
            return `${this.quote(table)}.${this.quote(attribute)}`;
        }
        return this.quote(attribute);
    }

    rename(expr: string, newName: string): string {
        return `${expr} AS "${newName}"`;
    }

    function(name: keyof T, ...args: any[]): string {
        if (typeof name !== "string") {
            throw new Error("Function name must be a string");
        }
        if (isInfixFunction(name as string)) {
            return `(${args.join(` ${name} `)})`;
        }
        return `${name}(${args.join(", ")})`;
    }
    getFunctions(): (keyof T)[] {
        return [
            "ABS", "AVG", "COUNT", "MAX", "MIN", "SUM", "LENGTH", "LOWER", "UPPER", "ROUND", "SUBSTR",
            "+", "-", "*", "/", "||", "=", "<", ">", "<=", ">=", "!=", "~", "like", "and", "or"
        ] as (keyof T)[];
    }
    separator: string = ".";
    bindParam(value: unknown, bind: unknown[], type?: string): string {
        bind.push(value);
        return `$${bind.length}`;
    }
}
