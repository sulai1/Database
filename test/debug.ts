import "reflect-metadata";
import { Column } from "s-api";
import { createDatabase } from "..";


class A {
    @Column({ dataType: "STRING" })
    declare a: string
}

class B {
    @Column({ dataType: "INTEGER" })
    declare b: number
}

const db = createDatabase({
    models: { A, B },
    views: { test: { a: "A", b: "B" } },
    logging: false,
    storage: ":memory:",
});

async function main() {
    await db.connect();
    await db.sync();
    await db.views.test.find({ where: [{ op: "=", left: "a_a", right: { value: "a" } }] })
}

main().then(() => console.log("done")).catch(console.error);