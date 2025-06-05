import { DataTypes } from "./datatypes";
export type ColumnOptions = {
    primaryKey?: boolean,
    autoIncrement?: boolean,
    unique?: boolean,
    allowNull?: boolean,
    defaultValue?: any
    length?: number
    precision?: number
}
export function Column(type: DataTypes, options: ColumnOptions = {}) {
    return function (target: any, propertyKey: string) {
        Reflect.defineMetadata('design:type', type, target, propertyKey);
        Reflect.defineMetadata('design:options', options, target, propertyKey);
    };
}