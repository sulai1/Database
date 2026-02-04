import { FilterRequest, FunctionsType } from "s-core";
import { SQLDialect } from "../SQLDialect";


export type DatabaseSchema = {
    getTableName(table: string): string;
    getTableColumns(table: string): string[];
    getAttribute(attribute: string, table?: string,): string;
    getFunctions(): readonly string[];
    dialect: SQLDialect;
}

export type QueryBuilder = {
    buildSelect(
        req: FilterRequest,
        tables: { [alias: string]: string }
    ): { query: string, bind: unknown[] };
}
