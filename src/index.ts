import 'reflect-metadata';
import { FunctionDefinitions, StandardFunctionDefinitions } from 's-api';
import { Constructor } from 's-common';
import { ConnectionOptions } from './connectionOptions';
import { Database } from './database';
import DefaultDatabase from './defaultDatabase';
export { Database } from "./database";


export function createDatabase<
    Tables extends Record<string, object>,
    Views extends Record<string, object> = {},
    F extends FunctionDefinitions = StandardFunctionDefinitions
>(options: {
    createDatabase?: boolean;
    tables: {
        [P in keyof Tables]: Constructor<Tables[P]>;
    };
    views?: {
        [P in keyof (Views)]: {
            model: Constructor<(Views)[P]>,
            from: string
        };
    };
} & ConnectionOptions): Database<Tables, Views> {
    return new DefaultDatabase<Tables, Views, F>(options);
}