import { FilterRequest, SelectFunctionDefinitions } from "s-core";
import { Column, CreateDateColumn, PrimaryGeneratedColumn } from "typeorm";


export class TestModel {

    @PrimaryGeneratedColumn()
    declare id: number;

    @Column("varchar", { length: 32, nullable: false })
    declare name: string;

    @CreateDateColumn()
    declare createdAt: string;

    @Column("integer")
    declare sort?: number;

    @Column("varchar", { length: 16, nullable: true })
    declare type?: string;
}

export const testRows = [
    { id: 1, name: "test", createdAt: "2024-01-21T00:00:00Z", sort: 22, type: "t" },
    { id: 2, name: "test2", createdAt: "2024-02-21T00:00:00Z", sort: 11, type: "t" },
    { id: 3, name: "a", createdAt: "2024-03-21T00:00:00Z", sort: 13, type: "b" }
]

export const tests: {
    [key: string]: {
        options: FilterRequest<TestModel, SelectFunctionDefinitions>;
        expected?: { index: number; field: string; value: any; f?: (val: any) => any; }[];
        rows: number;
    };
} = {
    "should group attributes with no aggregate automatically if one attribute is grouped": {
        options: {
            attributes: {
                x: { function: "max", params: ["createdAt"] },
                y: "type"
            },
            orderBy: [["type", "asc"]]
        },
        rows: 2, expected: [
            { index: 0, field: "y", value: "b" },
            { index: 0, field: "x", value: "2024-03-21 00:00:00.000 +00:00", f: (val) => new Date(val).toISOString() },
            { index: 1, field: "y", value: "t" },
            { index: 1, field: "x", value: "2024-02-21 00:00:00.000 +00:00", f: (val) => new Date(val).toISOString() },
        ]
    },
    "should retrieve max of date": {
        options: {
            attributes: {
                x: { function: "max", params: ["createdAt"] },
            }
        }, rows: 1, expected: [
            { index: 0, field: "x", value: "2024-03-21" }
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
            where: [{ function: "=", params: ["name", { value: "test" }] }]
        }, rows: 1, expected: [
            { index: 0, field: "name", value: "test" }
        ]
    },
    "should find all with attributes with like filter": {
        options: {
            where: [{ function: "like", params: ["name", { value: "test%" }] }]
        }, rows: 2, expected: [
            { index: 0, field: "name", value: "test" },
            { index: 1, field: "name", value: "test2" }
        ]
    },
    "should find all between": {
        options: {
            where: [{
                function: "and",
                params: [
                    { function: ">=", params: ["sort", { value: 10 }] },
                    { function: "<=", params: ["sort", { value: 20 }] }
                ]
            }],
            attributes: { a: "sort" },
            orderBy: [["sort", "asc"]]
        }, rows: 2, expected: [
            { index: 0, field: "a", value: 11 },
        ]
    },
    "should count the rows": {
        options: {
            attributes: {
                a: { function: "count", params: [] }
            },
        },
        rows: 1,
        expected: [
            { index: 0, field: "a", value: 3 }
        ]
    },
    "should function by type": {
        options: {
            attributes: {
                sum: { function: "sum", params: ["id"] },
                type: "type"
            },
            orderBy: [["type", "desc"]]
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
                x: { function: "*", params: ["id", { value: 2 }] },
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
            orderBy: [["sort", "asc"]]
        }, rows: 1, expected: [
            { index: 0, field: "name", value: "test2" }
        ]
    },
    "should offset the results": {
        options: {
            offset: 1,
            orderBy: [["sort", "asc"]]
        }, rows: 2, expected: [
            { index: 1, field: "name", value: "test" },
            { index: 0, field: "name", value: "a" }
        ]
    },
    "should order the results": {
        options: {
            orderBy: [["sort", "desc"]]
        }, rows: 3, expected: [
            { index: 0, field: "sort", value: 22 },
            { index: 1, field: "sort", value: 13 },
            { index: 2, field: "sort", value: 11 }
        ]
    },
    "should work with function in where": {
        options: {
            where: [{
                function: "=", params: ["type", { function: "substring", params: ["name", { value: 1 }, { value: 1 }] }],
            }],
            orderBy: [["sort", "asc"]]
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
            orderBy: [["sort", "asc"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: "t" },
            { index: 1, field: "x", value: "a" },
            { index: 2, field: "x", value: "t" },
        ]
    },
    "should work with nested functions": {
        options: {
            attributes: {
                x: {
                    function: "substring", params: [
                        { function: "toUpper", params: ["name"] },
                        { value: 1 },
                        { value: 1 }
                    ]
                },
                type: "type"
            },
            orderBy: [["sort", "asc"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: "T" },
            { index: 1, field: "x", value: "A" },
            { index: 2, field: "x", value: "T" },
        ]
    },
    "should add two numbers": {
        options: {
            attributes: {
                x: { function: "+", params: ["id", { value: 1 }] },
            },
            orderBy: [["sort", "asc"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: 12 },
        ]
    },
    "should concat a number and a string": {
        options: {
            attributes: {
                x: { function: "concat", params: ["name", "createdAt"] },
            },
            orderBy: [["sort", "asc"]]
        }, rows: 3, expected: [
            { index: 0, field: "x", value: "11t" },
        ]
    },
    "should function with function": {
        options: {
            attributes: {
                x: {
                    function: "*", params: [{
                        function: "cast",
                        params: ["createdAt", { value: "string" }]
                    }, { value: 2 }]
                },
                y: "type"
            },
            orderBy: [["type", "asc"]]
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
                {
                    function: "not", params: [{ value: true }]
                },
                { function: "not", params: [{ function: "between", params: ["id", "id", "id"] }] }
            ],
            orderBy: [["type", "asc"]]
        }, rows: 1, expected: [
            { index: 0, field: "x", value: 1 },
            { index: 0, field: "y", value: "t" },
        ]
    }
};
