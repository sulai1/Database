
import { BindOrReplacements } from '@sequelize/core';


export type QueryInterface = {
    query<T extends {}>(sql: string, options: {
        replacements?: BindOrReplacements | undefined,
        validateResult?: (row: T) => { valid: boolean, errors: string[] },
    }): Promise<T[]>;
}