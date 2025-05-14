import 'reflect-metadata';
import { FilterModule } from 's-api';
import { Constructor } from 's-common';
import { ConnectionOptions } from './connectionOptions';
import { Database } from './database';
import DefaultDatabase from './defaultDatabase';
export { Database } from "./database";


export function createDatabase<
    Models extends Record<string, object>,
    Views extends Record<string, object>
>(options?: {
    createDatabase?: boolean;
    models: {
        [P in keyof Models]: Constructor<Models[P]>;
    };
    views?: {
        [P in keyof Views]: FilterModule<Views[P]>;
    };
} & ConnectionOptions): Database<Models> {
    return new DefaultDatabase<Models, Views>({
        createDatabase: options?.createDatabase,
        models: options?.models ?? {} as any,
        views: options?.views ?? {} as any,
    });
}