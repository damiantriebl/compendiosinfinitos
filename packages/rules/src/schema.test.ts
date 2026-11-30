import { describe, expect, it } from "vitest";
import { characterPayloadSchema, monsterPayloadSchema } from "./schema";

const API_SCHEMAS = "../../../apps/api/schemas";
const asFile = (schema: unknown) => `${JSON.stringify(schema, null, 2)}\n`;

/**
 * Los esquemas que consume Python tienen que coincidir con lo que generan las tablas.
 * Si cambió una tabla o una interface: `pnpm --filter @repo/rules schema` los reescribe.
 */
describe("payload schemas", () => {
  it("character.schema.json is up to date", async () => {
    await expect(asFile(characterPayloadSchema())).toMatchFileSnapshot(`${API_SCHEMAS}/character.schema.json`);
  });

  it("monster.schema.json is up to date", async () => {
    await expect(asFile(monsterPayloadSchema())).toMatchFileSnapshot(`${API_SCHEMAS}/monster.schema.json`);
  });
});
