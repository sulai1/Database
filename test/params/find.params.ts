import { FilterRequest, SelectOptions, SelectRenameOptions } from "s-api";

import { Column } from 's-api';

export class TestModel {

    @Column({ type: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;

    @Column({ type: "STRING", allowNull: false })
    declare name: string;

    @Column({ type: "DATE", allowNull: false, defaultValue: () => new Date().toISOString() })
    declare createdAt?: string;

    @Column({ type: "INTEGER", allowNull: false, precision: 0, defaultValue: () => 0 })
    declare sort?: number;

    @Column({ type: "STRING", length: 16, allowNull: true })
    declare type?: string | null;
}

export const testRows = [
    { id: 1, name: "test", createdAt: "2024-01-21T12:33:44Z", sort: 22, type: "t" },
    { id: 2, name: "test2", createdAt: "2024-02-21T12:33:44Z", sort: 11, type: "t" },
    { id: 3, name: "a", createdAt: "2024-03-21T12:33:44Z", sort: 13, type: "b" }
]

export const tests: {
    [key: string]: {
        options: FilterRequest<TestModel, any>;
        expected?: { index: number; field: string; value: any; f?: (val: any) => any; }[];
        rows: number;
    };
} = {
    "simple object filter": {
        options: {
            where: testRows[0]
        },
        rows: 1,
        expected: [
            { index: 0, field: "name", value: "test" },
            { index: 0, field: "createdAt", value: "2024-01-21T12:33:44Z", f: (val) => new Date(val).toISOString() },
            { index: 0, field: "sort", value: 22 },
            { index: 0, field: "type", value: "t" }
        ]
    },
    "should group attributes with no aggregate automatically if one attribute is grouped": {
        options: {
            attributes: {
                x: { aggregate: "max", column: "createdAt" },
                y: "type"
            },
            order: [["type", "ASC"]]
        },
        rows: 2, expected: [
            { index: 0, field: "y", value: "b" },
            { index: 0, field: "x", value: "2024-03-21 12:33:44.000 +00:00", f: (val) => new Date(val).toISOString() },
            { index: 1, field: "y", value: "t" },
            { index: 1, field: "x", value: "2024-02-21 12:33:44.000 +00:00", f: (val) => new Date(val).toISOString() },
        ]
    },
    "should retrieve max of date": {
        options: {
            attributes: {
                x: { aggregate: "max", column: "createdAt" }
            }
        }, rows: 1, expected: [
            { index: 0, field: "x", value: "2024-03-21 12:33:44.000 +00:00", f: (val) => new Date(val).toISOString() }
        ]
    },
    "should find all with empty options": {
        rows: testRows.length, options: {}, expected: [
            { index: 0, field: "name", value: "test" },
            { index: 1, field: "name", value: "test2" }
        ]
    },
    "should find only included attributes": {
        options: { attributes: { A: "name" } }, rows: testRows.length, expected: [
            { index: 0, field: "A", value: "test" },
            { index: 1, field: "A", value: "test2" },
            { index: 1, field: "id", value: undefined }
        ]
    },
    "should find all with attributes with = filter": {
        options: {
            where: [{ left: "name", op: "=", right: { value: "test" } }]
        }, rows: 1, expected: [
            { index: 0, field: "name", value: "test" }
        ]
    },
    "should find all with attributes with like filter": {
        options: {
            where: [{ left: "name", op: "like", right: { value: "test%" } }]
        }, rows: 2, expected: [
            { index: 0, field: "name", value: "test" },
            { index: 1, field: "name", value: "test2" }
        ]
    },
    "should find all between": {
        options: {
            where: [{
                and: [
                    { left: "sort", op: ">=", right: { value: 10 } },
                    { left: "sort", op: "<=", right: { value: 20 } }
                ]
            }],
            attributes: { a: "sort" },
            order: [["sort", "ASC"]]
        }, rows: 2, expected: [
            { index: 0, field: "a", value: 11 },
        ]
    },
    "should count the rows": {
        options: {
            attributes: { a: { column: "type", aggregate: "count" } }
        }, rows: 1, expected: [
            { index: 0, field: "a", value: 3 }
        ]
    },
    "should aggregate by type": {
        options: {
            attributes: {
                sum: { column: "sort", aggregate: "sum" },
                type: "type"
            },
            order: [["type", "DESC"]]
        }, rows: 2, expected: [
            { index: 0, field: "sum", value: 33 },
            { index: 0, field: "type", value: "t" },
            { index: 1, field: "sum", value: 13 },
            { index: 1, field: "type", value: "b" },
        ]
    },
    "should multiply sort by 2": {
        options: {
            attributes: {
                x: { function: "*", params: ["sort", { value: 2 }] },
                type: "type"
            }
        }, rows: 3, expected: [
            { index: 0, field: "x", value: 2 * testRows[0].sort },
            { index: 1, field: "x", value: 2 * testRows[1].sort },
        ]
    },
    "should limit the results": {
        options: {
            limit: 1,
            order: [["sort", "ASC"]]
        }, rows: 1, expected: [
            { index: 0, field: "name", value: "test2" }
        ]
    },
    "should offset the results": {
        options: {
            offset: 1,
            order: [["sort", "ASC"]]
        }, rows: 2, expected: [
            { index: 1, field: "name", value: "test" },
            { index: 0, field: "name", value: "a" }
        ]
    },
    "should order the results": {
        options: {
            order: [["sort", "DESC"]]
        }, rows: 3, expected: [
            { index: 0, field: "sort", value: 22 },
            { index: 1, field: "sort", value: 13 },
            { index: 2, field: "sort", value: 11 }
        ]
    },
    "should work with function in where": {
        options: {
            where: [{ left: "type", op: "=", right: { function: "substring", params: ["name", { value: 1 }, { value: 1 }] } }],
            order: [["sort", "ASC"]]
        }, rows: 2, expected: [
            { index: 0, field: "name", value: "test2" },
            { index: 1, field: "name", value: "test" },
        ]
    },
    "should retrieve substring": {
        options: {
            attributes: {
                x: { function: "substring", params: ["name", { value: 1 }, { value: 1 }] },
                type: "type"
            },
            order: [["sort", "ASC"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: "t" },
            { index: 1, field: "x", value: "a" },
            { index: 2, field: "x", value: "t" },
        ]
    },
    "should work with nested functions": {
        options: {
            attributes: {
                x: { function: "substring", params: [{ function: "upper", params: ["name"] }, { value: 1 }, { value: 1 }] },
                type: "type"
            },
            order: [["sort", "ASC"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: "T" },
            { index: 1, field: "x", value: "A" },
            { index: 2, field: "x", value: "T" },
        ]
    },
    "should add two numbers": {
        options: {
            attributes: {
                x: { function: "+", params: ["sort", { value: 1 }] },
            },
            order: [["sort", "ASC"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: 12 },
        ]
    },
    "should concat a number and a string": {
        options: {
            attributes: {
                x: { function: "||", params: ["sort", "type"] },
            },
            order: [["sort", "ASC"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: "11t" },
        ]
    },
    "should aggregate with function": {
        options: {
            attributes: {
                x: { function: "*", params: [{ aggregate: "sum", column: "id" }, { value: 2 }] },
                y: "type"
            },
            order: [["type", "ASC"]]
        }, rows: 2, expected: [
            { index: 0, field: "x", value: 6 },
            { index: 0, field: "y", value: "b" },
            { index: 1, field: "x", value: 6 },
            { index: 1, field: "y", value: "t" },
        ]
    },
    "should negate conditions": {
        options: {
            attributes: {
                x: "id",
                y: "type"
            },
            where: [
                { not: { left: "type", op: "=", right: { value: "b" } } },
                { not: { left: "id", op: "between", right: [{ value: 2 }, { value: 3 }] } }
            ],
            order: [["type", "ASC"]]
        }, rows: 1, expected: [
            { index: 0, field: "x", value: 1 },
            { index: 0, field: "y", value: "t" },
        ]
    }
};
