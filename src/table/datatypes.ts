
import { DataType as SequelizeDataType, DataTypes as SequelizeDataTypes } from '@sequelize/core';

export function columnDesc<T>(type: T, options: {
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