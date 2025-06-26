
import { BindOrReplacements } from '@sequelize/core';
import { TableDefinition } from '../table';
import { QueryBuilder } from './QueryBuilder';


export type QueryInterface = {
    readonly queryBuilder: QueryBuilder;
    query<T extends {}>(sql: string, options: {
        replacements?: BindOrReplacements | undefined,
        validateResult?: (row: T) => { valid: boolean, errors: string[] },
    }): Promise<T[]>;
    createTable<T>(tableName: string, attributes: TableDefinition<T>): Promise<void>;
}