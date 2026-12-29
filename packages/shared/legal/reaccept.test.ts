import { test } from "node:test";
import assert from "node:assert/strict";
import { LEGAL_VERSION, needsLegalReaccept } from "./index";

test("pede re-aceite quando falta ou é mais antiga", () => {
    assert.equal(needsLegalReaccept(null), true);
    assert.equal(needsLegalReaccept(undefined), true);
    assert.equal(needsLegalReaccept("2020-01-01"), true);
});

test("versão atual ou mais nova que a do app não prende a pessoa na barreira", () => {
    assert.equal(needsLegalReaccept(LEGAL_VERSION), false);
    assert.equal(needsLegalReaccept("2999-01-01"), false);
});
