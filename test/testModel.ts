

import { Column } from 's-api';
import { Table } from 's-api';

@Table("TestModel")
export class TestModel {

    @Column({ type: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;

    @Column({ type: "STRING", allowNull: false })
    declare name: string;

    @Column({ type: "DATE", allowNull: false })
    declare createdAt?: string;

    @Column({ type: "INTEGER", allowNull: false, precision: 0 })
    declare sort?: number;

    @Column({ type: "STRING", length: 16, allowNull: true })
    declare type?: string | null;
}
