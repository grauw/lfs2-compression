import assert from "node:assert/strict";
import { suite, test } from "node:test";
import { Grammar } from "../lib/Grammar.ts";

const start = Symbol("S");

await suite("Grammar", async () => void await Promise.all([
	test("Empty grammar", () => {
		const grammar = new Grammar();
		assert.equal(grammar.getRuleCount(), 0);
		assert.equal(grammar.getSize(), 0);
	}),
	test("Single", () => {
		const grammar = new Grammar([[start, ["b", "a", "n", "a", "n", "a"]]]);
		assert.equal(grammar.getRuleCount(), 1);
		assert.equal(grammar.getSize(), 6);
	}),
	test("Multiple nested", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]);
		assert.equal(grammar.getRuleCount(), 3);
		assert.equal(grammar.getSize(), 7);
	}),
	test("terminals", () => {
		const input = "banana".split("");
		const grammar = new Grammar([[start, input]]);
		assertArrayEquals([...grammar.terminals(start)], input);
	}),
	test("preorder", () => {
		const [A, B, C, D] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D")];
		const grammar = new Grammar([
			[A, [1, D, B]],
			[B, [C, C]],
			[C, [D, 4]],
			[D, [3, C]]
		]);
		assertArrayEquals([...grammar.preorder(A)], [A, D, C, B]);
	}),
	test("postorder", () => {
		const [A, B, C, D] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D")];
		const grammar = new Grammar([
			[A, [1, D, B]],
			[B, [C, C]],
			[C, [D, 4]],
			[D, [3, C]]
		]);
		assertArrayEquals([...grammar.postorder(A)], [C, D, B, A]);
	}),
	test("map", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]).map((expansion, nonTerminal) => nonTerminal == C ? [] : expansion.map((value, index) => index != 1 ? value : 0));
		assertGrammarEquals(grammar, new Grammar([
			[A, [1, 0, 2]],
			[B, [C, 0]],
			[C, []]
		]));
	}),
	test("filter", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]).filter((expansion, nonTerminal) => nonTerminal != B && !expansion.includes(B));
		assertGrammarEquals(grammar, new Grammar([
			[C, [3, 4]]
		]));
	}),
	test("reduce", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]);
		const result = grammar.reduce((accumulator, expansion, nonTerminal) =>
			accumulator + (nonTerminal == B || expansion.includes(B) ? 2 : 1), 0);
		assert.equal(result, 5);
	}),
	test("some", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]);
		assert(grammar.some((expansion, nonTerminal) => nonTerminal == A && expansion.includes(2)));
		assert(!grammar.some((expansion, nonTerminal) => nonTerminal == C && expansion.includes(2)));
	}),
	test("every", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]);
		assert(grammar.every((expansion, nonTerminal) => nonTerminal == B || expansion.some(value => typeof value == "number")));
		assert(!grammar.every((expansion, nonTerminal) => nonTerminal == B && expansion.includes(C)));
	}),
	test("union", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, 2]],
			[B, [3, 4]]
		]).union(new Grammar([
			[B, [5, 6]],
			[C, [7, 8]]
		]));
		assertGrammarEquals(grammar, new Grammar([
			[A, [1, 2]],
			[B, [3, 4]],
			[C, [7, 8]]
		]));
	}),
	test("intersection", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, 2]],
			[B, [3, 4]]
		]).intersection(new Grammar([
			[B, [5, 6]],
			[C, [7, 8]]
		]));
		assertGrammarEquals(grammar, new Grammar([
			[B, [3, 4]]
		]));
	}),
	test("difference", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, 2]],
			[B, [3, 4]]
		]).difference(new Grammar([
			[B, [5, 6]],
			[C, [7, 8]]
		]));
		assertGrammarEquals(grammar, new Grammar([
			[A, [1, 2]]
		]));
	}),
	test("symmetricDifference", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, 2]],
			[B, [3, 4]]
		]).symmetricDifference(new Grammar([
			[B, [5, 6]],
			[C, [7, 8]]
		]));
		assertGrammarEquals(grammar, new Grammar([
			[A, [1, 2]],
			[C, [7, 8]]
		]));
	}),
	test("isSubsetOf", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, 2]],
			[B, [3, 4]]
		]);
		assert(grammar.isSubsetOf(new Grammar([
			[A, [1, 2]],
			[B, [3, 4]],
			[C, [5, 6]]
		])));
		assert(!grammar.isSubsetOf(new Grammar([
			[A, [1, 2]]
		])));
	}),
	test("isSupersetOf", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, 2]],
			[B, [3, 4]]
		]);
		assert(grammar.isSupersetOf(new Grammar([
			[A, [1, 2]]
		])));
		assert(!grammar.isSupersetOf(new Grammar([
			[A, [1, 2]],
			[B, [3, 4]],
			[C, [5, 6]]
		])));
	}),
	test("isDisjointFrom", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, 2]],
			[B, [3, 4]]
		]);
		assert(grammar.isDisjointFrom(new Grammar([
			[C, [5, 6]]
		])));
		assert(!grammar.isDisjointFrom(new Grammar([
			[B, [3, 4]],
			[C, [5, 6]]
		])));
	}),
	test("getReachableRules", () => {
		const [A, B, C, D] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [3, B]],
			[C, [D, 4]],
			[D, [5, 6]]
		]).getReachableRules([A]);
		assertGrammarEquals(grammar, new Grammar([
			[A, [1, B, 2]],
			[B, [3, B]]
		]));
	}),
	test("inline", () => {
		const [A, B, C, D, E, F] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D"), Symbol("E"), Symbol("F")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [3, C]],
			[C, [4, D]],
			[D, [C, 5]],
			[E, [F, 6]],
			[F, [7, 8]]
		]).inline((nonTerminal, expansion) => true, A);
		assertGrammarEquals(grammar, new Grammar([
			[A, [1, 3, C, 2]],
			[B, [3, C]],
			[C, [4, C, 5]],
			[D, [C, 5]],
			[E, [F, 6]],
			[F, [7, 8]]
		]));
	}),
	test("inlineUnitRules", () => {
		const [A, B, C, D, E, F, G] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D"), Symbol("E"), Symbol("F"), Symbol("G")];
		const grammar = new Grammar([
			[A, [A, B, C, E, F, G, 2]],
			[B, [C]],
			[C, [D]],
			[D, [B]],
			[E, [F]],
			[F, [G]],
			[G, [1]]
		]).inlineUnitRules();
		assertGrammarEquals(grammar, new Grammar([
			[A, [A, B, C, G, G, G, 2]],
			[B, [B]],
			[C, [C]],
			[D, [D]],
			[E, [G]],
			[F, [G]],
			[G, [1]]
		]));
	}),
	test("inlineUnitRules: leading into cycles", () => {
		const [A, B, C, D, E] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D"), Symbol("E")];
		const grammar = new Grammar([
			[A, [B]], [B, [C]], [C, [B]], [D, [C]], [E, [A, D, 1]]
		]).inlineUnitRules();
		assertGrammarEquals(grammar, new Grammar([
			[A, [B]], [B, [B]], [C, [C]], [D, [C]], [E, [B, C, 1]]
		]));
	}),
	test("inlineUnitRules: deep chain", () => {
		const length = 20_000;
		const rules = new Map(Array.from({ length }, (_, i) => [i, [i + 1]] as const));
		rules.set(length, [-1]);
		const grammar = new Grammar(rules).inlineUnitRules();
		assert(grammar.values().take(length).every(expansion => expansion[0] === length));
		assert.deepEqual(grammar.get(length), [-1]);
	}),
	test("inlineEmptyRules", () => {
		const [A, B, C, D] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D")];
		const grammar = new Grammar<number, symbol>([
			[A, [A, B, C, D]],
			[B, [1, 2]],
			[C, [3]],
			[D, []],
		]).inlineEmptyRules();
		assertGrammarEquals(grammar, new Grammar<number, symbol>([
			[A, [A, B, C]],
			[B, [1, 2]],
			[C, [3]],
			[D, []]
		]));
	}),
	test("getOccurrences", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [3, C]],
			[C, [C, B]]
		]);
		assertArrayDeepEquals([...grammar.getOccurrences()].map(([symbol, occurrences]) => [symbol, [...occurrences]]),
			[[1, [A]], [B, [A, C]], [2, [A]], [3, [B]], [C, [B, C]]]);
	}),
	test("getOccurrenceCounts", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]);
		assertArrayDeepEquals([...grammar.getOccurrenceCounts()],
			[[1, 1], [B, 1], [2, 1], [C, 2], [3, 1], [4, 1]]);
	}),
]));

function assertGrammarEquals<T, N>(grammar: Grammar<T, N>, expected: Grammar<T, N>) {
	assert.equal(grammar.size, expected.size);
	for (const [nonTerminal, expansion] of expected) {
		assert(grammar.has(nonTerminal));
		assertArrayEquals(grammar.get(nonTerminal)!, expansion);
	}
}

function assertArrayEquals(array: readonly unknown[], expectedArray: readonly unknown[]) {
	assert.equal(array.length, expectedArray.length);
	for (let i = 0; i < expectedArray.length; i++) {
		assert.equal(array[i], expectedArray[i]);
	}
}

function assertArrayDeepEquals(array: readonly unknown[], expectedArray: readonly unknown[]) {
	assert.equal(array.length, expectedArray.length);
	for (let i = 0; i < expectedArray.length; i++) {
		const value = array[i], expected = expectedArray[i];
		if (value instanceof Array && expected instanceof Array) {
			assertArrayDeepEquals(value, expected);
		} else {
			assert.equal(value, expected);
		}
	}
}
