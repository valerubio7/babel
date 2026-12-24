import { expect, test } from "bun:test";
import { flipTransform } from "../src/features/books/flip";

const slot = { left: 100, top: 50, width: 200, height: 300 };

test("flipTransform maps the slot onto itself as the identity", () => {
  expect(flipTransform(slot, slot)).toBe("translate(0px, 0px) scale(1)");
});

test("flipTransform moves the top-left corner and scales by the width ratio", () => {
  expect(flipTransform(slot, { left: 400, top: 20, width: 100, height: 150 })).toBe("translate(300px, -30px) scale(0.5)");
});
