import { AbstractQueryInterface, BindOrReplacements, Op, QueryTypes, Sequelize } from '@sequelize/core';
import { Comparator } from 's-api';

import { TableDefinition } from '../table';
import { QueryInterface } from './queryInterface';
import { QueryBuilder, SequelizeQueryBuilder } from './QueryBuilder';


export const operatorLookup: { [key in Comparator]: any } = {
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


export class SequelizeQueryInterface implements QueryInterface {
    private queryInterface: AbstractQueryInterface;
    readonly queryBuilder: SequelizeQueryBuilder;
    constructor(private sequelize: Sequelize) {
        this.queryInterface = sequelize.queryInterface;
        this.queryBuilder = new SequelizeQueryBuilder(sequelize.dialect);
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