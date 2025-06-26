
import { DataType as SequelizeDataType, DataTypes as SequelizeDataTypes } from '@sequelize/core';
import { DataType } from 's-api';

export const DataTypeToJSType: Record<DataType, "number" | "string" | "boolean" | "object" | "date"> = {
    "INTEGER": 'number',
    "NUMERIC": 'number',
    "DOUBLE": 'number',
    "CHAR": 'string',
    "STRING": 'string',
    "DATETIME": 'date',
    "DATE": 'string',
    "TIME": 'string',
    "BOOLEAN": 'boolean',
    "JSON": 'object'
};

export function getSequelizeDataType<Dialect extends "postgres" | "sqlite3" | Record<DataType, SequelizeDataType>>(dialect: Dialect, type: DataType): SequelizeDataType {
    if (typeof dialect === 'object') {
        return DataTypeToSequelizeType[type] || SequelizeDataTypes.STRING;
    }
    switch (dialect) {
        case "postgres":
            return DataTypeToSequelizeType[type] || SequelizeDataTypes.STRING;
        case "sqlite3":
            if (type === "NUMERIC") {
                return SequelizeDataTypes.REAL;
            } else if (type === "CHAR") {
                return SequelizeDataTypes.STRING(1);
            }
            return DataTypeToSequelizeType[type] || SequelizeDataTypes.STRING;
        default:
            throw new Error(`Unsupported dialect: ${dialect}`);
    }
}

const DataTypeToSequelizeType: Record<DataType, SequelizeDataType> = {
    "INTEGER": SequelizeDataTypes.INTEGER,
    "NUMERIC": SequelizeDataTypes.DECIMAL,
    "DOUBLE": SequelizeDataTypes.REAL,
    "CHAR": SequelizeDataTypes.CHAR,
    "STRING": SequelizeDataTypes.TEXT,
    "DATETIME": SequelizeDataTypes.DATE,
    "DATE": SequelizeDataTypes.DATEONLY,
    "TIME": SequelizeDataTypes.TIME,
    "BOOLEAN": SequelizeDataTypes.BOOLEAN,
    "JSON": SequelizeDataTypes.JSON
};

export function columnDesc(type: DataType, options: {
    primaryKey?: boolean,
    autoIncrement?: boolean,
    unique?: boolean,
    allowNull?: boolean,
    defaultValue?: any,
    length?: number,
    precision?: number
}): SequelizeDataType {
    switch (type) {
        case "INTEGER":
            return SequelizeDataTypes.INTEGER(options);
        case "NUMERIC":
            return SequelizeDataTypes.REAL(options);
        case "DOUBLE":
            return SequelizeDataTypes.REAL(options);
        case "CHAR":
            return SequelizeDataTypes.CHAR(options);
        case "STRING":
            return SequelizeDataTypes.STRING(options);
        case "DATETIME":
            return SequelizeDataTypes.DATE(options);
        case "DATE":
            return SequelizeDataTypes.DATE(options);
        case "TIME":
            return SequelizeDataTypes.TIME(options);
        case "BOOLEAN":
            return SequelizeDataTypes.BOOLEAN();
        case "JSON":
            return SequelizeDataTypes.JSON();
        default:
            throw new Error(`Unsupported data type: ${type}`);
    }

}