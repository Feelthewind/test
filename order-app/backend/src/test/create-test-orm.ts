import { MikroORM, EntitySchema } from "@mikro-orm/postgresql";

export async function createTestORM(entities: EntitySchema[]) {
  const orm = await MikroORM.init({
    entities,
    dbName: "testdb",
    host: "localhost",
    port: 5433,
    user: "test",
    password: "test",
    allowGlobalContext: true,
  });

  await orm.schema.refreshDatabase();

  return orm;
}
