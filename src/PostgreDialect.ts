import { selectFunctionDefinitions, SelectFunctionDefinitions } from 's-core';
import { SQLDialect } from './SQLDialect';
import { isInfixFunction } from './SqliteDialect';

export class PostgreDialect implements SQLDialect<SelectFunctionDefinitions> {
    separator = ".";

    constructor() { }

    getFunctions(): (keyof SelectFunctionDefinitions)[] {
        return Object.keys(selectFunctionDefinitions) as (keyof SelectFunctionDefinitions)[];
    }

    quote(identifier: string): string {
        return `"${identifier.replace(/"/g, '""')}"`;
    }

    access(attribute: string, table?: string): string {
        if (table) {
            return `${this.quote(table)}.${this.quote(attribute)}`;
        }
        return this.quote(attribute);
    }

    bindParam(value: unknown, bind: unknown[], type?: string): string {
        bind.push(value);
        return "$" + bind.length + (type ? `::${type}` : "");
    }

    function<Name extends keyof SelectFunctionDefinitions>(name: Name, ...args: any[]): string {
        if (isInfixFunction(name)) {
            return `(${args.join(` ${name} `)})`;
        }
        return `${name}(${args.join(", ")})`;
    }

    rename(expr: string, newName: string): string {
        return `${expr} AS "${newName}"`;
    }
}
