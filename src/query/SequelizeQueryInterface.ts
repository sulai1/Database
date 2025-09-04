import { AbstractQueryInterface, BindOrReplacements, Cast, Literal, ModelStatic, Op, QueryTypes, Sequelize, Where } from '@sequelize/core';

import { TableDefinition } from '../table';
import { SequelizeQueryBuilder } from './QueryBuilder';
import { SequelizeFunctionImpl } from './FunctionImplementation';
import { FunctionImplementation } from './FunctionImplementation';
import { QueryInterface } from './queryInterface';


export const operatorLookup: { [key: string]: any } = {
    "=": Op.eq,
    "!=": Op.ne,
    ">": Op.gt,
    "<": Op.lt,
    ">=": Op.gte,
    "<=": Op.lte,
    "like": Op.like,
    "in": Op.in,
    "~": Op.regexp,
    "not": Op.not,
    "between": Op.between,
}


export class SequelizeQueryInterface<F extends Record<string, any>> implements QueryInterface<F> {
    private queryInterface: AbstractQueryInterface;
    readonly queryBuilder: SequelizeQueryBuilder<F>;
    constructor(private sequelize: Sequelize, f: FunctionImplementation<F, ModelStatic> = new SequelizeFunctionImpl<F, ModelStatic>(sequelize.dialect)) {
        this.queryInterface = sequelize.queryInterface;
        this.queryBuilder = new SequelizeQueryBuilder<F>(sequelize.dialect, f);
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