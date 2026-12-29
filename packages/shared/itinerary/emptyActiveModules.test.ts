import { test } from "node:test";
import assert from "node:assert/strict";
import { findEmptyActiveModules } from "./emptyActiveModules";

const completeDay = (n: number) => ({
    dayNumber: n,
    description: `Day ${n} plan`,
    activities: [{ title: "Walk", description: "", location: "", mapLink: "" }],
});

test("módulo desligado vazio não bloqueia", () => {
    const issues = findEmptyActiveModules({
        activeModules: ["dicas"],
        duration: 15,
        days: [],
        generalTips: ["One", "Two"],
    });
    assert.deepEqual(issues, []);
});

test("15 dias em branco com itinerario ativo é recusado", () => {
    const issues = findEmptyActiveModules({
        activeModules: ["itinerario"],
        duration: 15,
        days: Array.from({ length: 15 }, (_, i) => ({ dayNumber: i + 1, description: "", activities: [] })),
    });
    assert.equal(issues.length, 1);
    assert.equal(issues[0].module, "itinerario");
    assert.match(issues[0].message, /15 of 15 days are empty/);
});

test("itinerario completo passa", () => {
    const issues = findEmptyActiveModules({
        activeModules: ["itinerario", "dicas"],
        duration: 3,
        days: [1, 2, 3].map(completeDay),
        generalTips: ["A", "B"],
    });
    assert.deepEqual(issues, []);
});

test("hospedagem ativa sem nome é recusada", () => {
    const issues = findEmptyActiveModules({
        activeModules: ["hospedagem"],
        accommodations: [{ name: "  " }],
    });
    assert.equal(issues[0]?.module, "hospedagem");
});
