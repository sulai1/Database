import { Condition, FunctionCall, SelectAttributes, SelectFunctionDefinitions } from "s-core";
import { describe, expect, test } from "vitest";
import { DatabaseSchema } from "../../src/query";
import { SQLQueryBuilder } from "../../src/query/SQLQueryBuilder";
import { SqliteDialect } from "../../src/SqliteDialect";

const schema = {
    getAttribute(table: string, key: string): string {
        return `"${table}"."${key}"`;
    },
    getTableName(table: string): string {
        return `"${table}"`;
    }
} as DatabaseSchema;

const dialect = new SqliteDialect<SelectFunctionDefinitions>()
const builder = new SQLQueryBuilder<SelectFunctionDefinitions>(dialect, schema);

builder.select({
    "a": "table1.column1",
    "b": { function: "sum", params: ["table1.column2"] }
}, []
);
describe("AbstractQueryBuilder", () => {


    test.for<{
        name: string,
        attributes: SelectAttributes,
        expected: string,
        bind?: unknown[],
        aggregates?: (string | FunctionCall)[]
    }>([{
        name: "no attributes",
        attributes: {},
        expected: "SELECT * "
    }, {
        name: "simple table column",
        attributes: {
            a: "table1.column1",
        },
        expected: `SELECT "table1"."column1" AS "a"`,
        bind: [],
    }, {
        name: "multiple columns with function",
        attributes: {
            c: { function: "sum", params: ["table1.column2"] }
        },
        expected: 'SELECT sum("table1"."column2") AS "c"',
    }, {
        name: "bind parameter",
        attributes: {
            b: { function: "+", params: [{ value: 42 }, "table1.column1"] },
        },
        expected: 'SELECT (CAST($1 AS FLOAT) + "table1"."column1") AS "b"',
    }] as const)("attributes $name", ({ attributes, expected, aggregates, bind }) => {
        const actualBind = [] as unknown[];
        const result = builder.select(attributes, actualBind);
        expect(result).toEqual(expected);
        if (bind)
            expect(actualBind).toEqual(bind);
    });


    test.for<{
        name: string,
        conditions: Condition<any, SelectFunctionDefinitions>[],
        expected: string,
        bind?: unknown[],
        aggregates?: (string | FunctionCall)[]
    }>([{
        name: "no conditions", conditions: [], expected: ""
    }, {
        name: "single condition",
        conditions: [
            { function: "=", params: ["table1.column1", { value: "test" }] }
        ],
        expected: 'WHERE ("table1"."column1" = CAST($1 AS TEXT))',
    }])("where $name", ({ conditions, expected, aggregates, bind }) => {
        const actualBind = [] as unknown[];
        const result = builder.where(conditions, actualBind);
        expect(result).toEqual(expected);
        if (bind)
            expect(actualBind).toEqual(bind);
    });


    test.for<{ name: string, tables: { [alias: string]: string }, expected: string }>([{
        name: "single table",
        tables: { t1: "table1" },
        expected: 'FROM "table1" AS "t1"',
    }, {
        name: "multiple tables",
        tables: { t1: "table1", t2: "table2" },
        expected: 'FROM "table1" AS "t1", "table2" AS "t2"',
    }])("from $name", ({ tables, expected }) => {
        const result = builder.from(tables);
        expect(result).toEqual(expected);
    });


    test.for<{
        name: string,
        order: [string | FunctionCall, direction: "ASC" | "DESC"][],
        expected: string,
        bind?: unknown[],
        aggregates?: (string | FunctionCall)[]
    }>([{
        name: "no order",
        order: [],
        expected: "",
    }, {
        name: "single order by column",
        order: [["table1.column1", "ASC"]],
        expected: 'ORDER BY "table1"."column1" ASC',
    }, {
        name: "multiple order by with function",
        order: [
            [{ function: "sum", params: ["table1.column2"] }, "DESC"],
            ["table2.a", "ASC"]
        ],
        expected: 'ORDER BY sum("table1"."column2") DESC, "table2"."a" ASC',
        aggregates: ['sum("table1"."column2")'],
    }])("orderBy $name", ({ order, expected, aggregates, bind }) => {
        const actualBind = [] as unknown[];
        const result = builder.orderBy(order, actualBind);
        expect(result).toEqual(expected);
        if (bind)
            expect(actualBind).toEqual(bind);
    });


    test.for<{
        name: string,
        group: (string | FunctionCall)[],
        expected: string,
        bind?: unknown[],
        aggregates?: (string | FunctionCall)[]
    }>([{
        group: [],
        name: "no group by",
        expected: "",
    }, {
        name: "single group by column",
        group: ["table1.column1"],
        expected: 'GROUP BY "table1"."column1"',
    }, {
        name: "multiple group by with function",
        group: [
            { function: "+", params: ["table2.b", { value: 1 }] },
            "table1.column1"
        ],
        expected: 'GROUP BY ("table2"."b" + CAST($1 AS FLOAT)), "table1"."column1"',
        bind: [1],
    }])("groupBy $name", ({ group, expected, aggregates, bind }) => {
        const actualBind = [] as unknown[];
        const result = builder.groupBy(group, actualBind);
        expect(result).toEqual(expected);
        if (bind)
            expect(actualBind).toEqual(bind);
    });
});

