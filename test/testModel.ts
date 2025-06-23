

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
