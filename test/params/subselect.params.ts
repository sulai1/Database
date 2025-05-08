import { Column } from "s-api";

export class SubSelectModel {
    @Column({ dataType: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;
    @Column({ dataType: "STRING" })
    declare name: string;
}

export const testRows = [
    { name: "test1", id: 1 },
    { name: "test2", id: 2 },
    { name: "test3", id: 3 },
    { name: "test4", id: 4 },
    { name: "test5", id: 5 },
];