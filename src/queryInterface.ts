import { AbstractQueryInterface, QueryTypes, Sequelize } from '@sequelize/core';

export type QueryInterface = {
    query<T extends {}>(sql: string, options: {
        replacements?: BindOrReplacements | undefined,
        validateResult?: (row: T) => { valid: boolean, errors: string[] },
    }): Promise<T[]>;
}

export type TableDefinition<T> = {
    [P in keyof T]: {
        type: string,
        primaryKey?: boolean,
        allowNull?: boolean,
        defaultValue?: string | number | boolean,
    }
}


export type BindOrReplacements = { [key: string]: unknown } | unknown[];
export class SequelizeQueryInterface implements QueryInterface {
    private queryInterface: AbstractQueryInterface;
    constructor(private sequelize: Sequelize) {
        this.queryInterface = sequelize.getQueryInterface()
    }

    async query<T extends {}>(sql: string, options: {
        replacements?: BindOrReplacements | undefined,
        validateResult?: (row: T) => { valid: boolean, errors: string[] },
    }): Promise<T[]> {
        const res = await this.sequelize.query<T>(sql, { replacements: options.replacements, type: QueryTypes.SELECT });
        const validator = options.validateResult;
        if (validator) {
            res.forEach((row) => {
                const valid = validator(row);
                if (!valid.valid) {
                    throw new Error(`Validation failed: ${valid.errors.join(", ")}`);
                }
            });
        }
        return res;
    }

    async createTable<T>(tableName: string, attributes: TableDefinition<T>): Promise<void> {
        await this.queryInterface.createTable(tableName, attributes);
    }
}