import { DataTypes } from "./datatypes";

export function Column(type: DataTypes, options: {
    primaryKey?: boolean,
    autoIncrement?: boolean,
    unique?: boolean,
    allowNull?: boolean,
    defaultValue?: any
    length?: number
    precision?: number
} = {}) {
    return function (target: any, propertyKey: string) {
        Reflect.defineMetadata('design:type', type, target, propertyKey);
        Reflect.defineMetadata('design:options', options, target, propertyKey);
    };
}