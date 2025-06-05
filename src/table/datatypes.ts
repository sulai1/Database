
import { DataType, DataTypes as SequelizeDataTypes } from '@sequelize/core';

export enum DataTypes {
    INTEGER = 'INTEGER',
    NUMERIC = 'NUMERIC',
    REAL = 'REAL',
    CHAR = 'CHAR',
    TEXT = 'TEXT',
    TIMESTAMP = 'TIMESTAMP',
    DATE = 'DATE',
    TIME = 'TIME',
    BOOLEAN = 'BOOLEAN',
    UUID = 'UUID',
    JSON = 'JSON',
}
export const DataTypeToJSType: { [key in DataTypes]: string } = {
    [DataTypes.INTEGER]: 'number',
    [DataTypes.NUMERIC]: 'number',
    [DataTypes.REAL]: 'number',
    [DataTypes.CHAR]: 'string',
    [DataTypes.TEXT]: 'string',
    [DataTypes.TIMESTAMP]: 'string',
    [DataTypes.DATE]: 'string',
    [DataTypes.TIME]: 'string',
    [DataTypes.BOOLEAN]: 'boolean',
    [DataTypes.UUID]: 'string',
    [DataTypes.JSON]: 'object'
};


export const DataTypeToSequelizeType = {
    [DataTypes.INTEGER]: SequelizeDataTypes.INTEGER,
    [DataTypes.NUMERIC]: SequelizeDataTypes.DECIMAL,
    [DataTypes.REAL]: SequelizeDataTypes.REAL,
    [DataTypes.CHAR]: SequelizeDataTypes.CHAR,
    [DataTypes.TEXT]: SequelizeDataTypes.TEXT,
    [DataTypes.TIMESTAMP]: SequelizeDataTypes.DATE,
    [DataTypes.DATE]: SequelizeDataTypes.DATE,
    [DataTypes.TIME]: SequelizeDataTypes.TIME,
    [DataTypes.BOOLEAN]: SequelizeDataTypes.BOOLEAN,
    [DataTypes.UUID]: SequelizeDataTypes.UUID,
    [DataTypes.JSON]: SequelizeDataTypes.JSON
};

export function columnDesc(type: DataTypes, options: {
    primaryKey?: boolean,
    autoIncrement?: boolean,
    unique?: boolean,
    allowNull?: boolean,
    defaultValue?: any,
    length?: number,
    precision?: number
}): DataType {
    switch (type) {
        case DataTypes.INTEGER:
            return SequelizeDataTypes.INTEGER(options);
        case DataTypes.NUMERIC:
            return SequelizeDataTypes.DECIMAL(options);
        case DataTypes.REAL:
            return SequelizeDataTypes.REAL(options);
        case DataTypes.CHAR:
            return SequelizeDataTypes.CHAR(options);
        case DataTypes.TEXT:
            return SequelizeDataTypes.STRING(options);
        case DataTypes.TIMESTAMP:
            return SequelizeDataTypes.DATE(options);
        case DataTypes.DATE:
            return SequelizeDataTypes.DATE(options);
        case DataTypes.TIME:
            return SequelizeDataTypes.TIME(options);
        case DataTypes.BOOLEAN:
            return SequelizeDataTypes.BOOLEAN();
        case DataTypes.UUID:
            return SequelizeDataTypes.UUID({ version: 4 });
        case DataTypes.JSON:
            return SequelizeDataTypes.JSON();
        default:
            throw new Error(`Unsupported data type: ${type}`);
    }

}