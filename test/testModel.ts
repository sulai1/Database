

import { Column } from 's-api';

export class TestModel {

    @Column({ dataType: "INTEGER", primaryKey: true, autoIncrement: true })
    declare id?: number;

    @Column({ dataType: "STRING", allowNull: false })
    declare name: string;

    @Column({ dataType: "DATE", allowNull: false, defaultValue: () => new Date().toISOString() })
    declare createdAt?: string;

    @Column({ dataType: "INTEGER", allowNull: false, precision: 0, defaultValue: () => 0 })
    declare sort?: number;

    @Column({ dataType: "STRING", length: 16, allowNull: true })
    declare type?: string | null;
}
