import { Schema } from "s-core";
import { DatabaseSchema } from "./query";
import { SQLDialect } from "./SQLDialect";
import { getMetadataArgsStorage } from "typeorm";

function getEntityMetadata(entity: Function) {
    const storage = getMetadataArgsStorage();

    // Get table metadata
    const tableMetadata = storage.tables.find(table => table.target === entity);
    const tableName = tableMetadata?.name || entity.name; // DB name or default

    // Get column metadata
    const columnMetadata = storage.columns.filter(column => column.target === entity);

    const columns = columnMetadata.map(column => ({
        propertyName: column.propertyName,        // TypeScript property name (e.g., "firstName")
        databaseName: column.options.name || column.propertyName  // Database column name
    }));
    return {
        tableName,           // Database table name
        propertyTableName: entity.name,  // TypeScript entity name
        columns
    };
}



export class SQLDatabaseSchema<
    Tables extends { [P in keyof Tables]: Function },
    Dialect extends SQLDialect
> implements DatabaseSchema {

    constructor(
        public readonly dialect: Dialect,
        public readonly models: Tables,
    ) { }

    getFunctions(): readonly string[] {
        return this.dialect.getFunctions();
    }

    getTableColumns<T extends keyof Tables & string>(table: T): string[] {
        const { columns } = getEntityMetadata(this.models[table]);
        return columns.map(col => col.propertyName);
    }
    getAttribute<T extends keyof Tables & string>(attribute: string, table: T): string {

        const { columns, tableName } = getEntityMetadata(this.models[table]);

        const columnMeta = columns.find(col => col.propertyName === attribute);
        if (!columnMeta) {
            throw new Error("Attribute not found in metadata: " + attribute);
        }
        if (table) {
            return `"${tableName ?? table}"."${columnMeta ? columnMeta.databaseName : attribute}"`;
        }
        return `"${attribute}"`;
    }
    getTableName(table: string): string {
        throw new Error('Method not implemented.');
    }
}