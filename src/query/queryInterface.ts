
import { BindOrReplacements } from '@sequelize/core';
import { TableDefinition } from '../table';
import { QueryBuilder } from './QueryBuilder';


export type QueryInterface<F extends Record<string, any>> = {
    readonly queryBuilder: QueryBuilder<F>;
    query<T extends {}>(sql: string, options: {
        replacements?: BindOrReplacements | undefined,
        validateResult?: (row: T) => { valid: boolean, errors: string[] },
    }): Promise<T[]>;
    createTable<T>(tableName: string, attributes: TableDefinition<T>): Promise<void>;
}