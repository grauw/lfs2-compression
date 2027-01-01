import assert from "node:assert/strict";
import { suite, test } from "node:test";
import { Grammar } from "../lib/Grammar.ts";

const start = Symbol("S");

await suite("Grammar", async () => void await Promise.all([
	test("Empty grammar", () => {
		const grammar = new Grammar();
		assert.equal(grammar.getRuleCount(), 0);
		assert.equal(grammar.getSymbolCount(), 0);
	}),
	test("Single", () => {
		const grammar = new Grammar([[start, ["b", "a", "n", "a", "n", "a"]]]);
		assert.equal(grammar.getRuleCount(), 1);
		assert.equal(grammar.getSymbolCount(), 6);
	}),
	test("Multiple nested", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, B, 2]],
			[B, [C, C]],
			[C, [3, 4]]
		]);
		assert.equal(grammar.getRuleCount(), 3);
		assert.equal(grammar.getSymbolCount(), 7);
	}),
	test("terminals", () => {
		const input = "banana".split("");
		const grammar = new Grammar([[start, input]]);
		assertArrayEquals([...grammar.terminals([start])], input);
	}),
	test("terminals: tail-recursive", () => {
		const grammar = new Grammar([[start, [1, start]]]);
		const iterator = grammar.terminals([start]);
		assertArrayEquals([...iterator.take(3)], [1, 1, 1]);
		assert.equal(iterator.cursor.parent, undefined);
	}),
	test("preorder", () => {
		const [A, B, C, D] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D")];
		const grammar = new Grammar([
			[A, [1, D, B]],
			[B, [C, C]],
			[C, [D, 4]],
			[D, [3, C]]
		]);
		const kv = (k: symbol) => [k, grammar.get(k)] as const;
		assertArrayDeepEquals([...grammar.preorder([A])], [kv(A), kv(D), kv(C), kv(B)]);
	}),
	test("postorder", () => {
		const [A, B, C, D] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D")];
		const grammar = new Grammar([
			[A, [1, D, B]],
			[B, [C, C]],
			[C, [D, 4]],
			[D, [3, C]]
		]);
		const kv = (k: symbol) => [k, grammar.get(k)] as const;
		assertArrayDeepEquals([...grammar.postorder([A])], [kv(C), kv(D), kv(B), kv(A)]);
	}),
	test("iterators: empty start rule", () => {
		const grammar = new Grammar([[start, []]]);
		const cursor = grammar.cursor([start]);
		assert(cursor.advance() && cursor.canEnter());
		assertArrayEquals([...grammar.terminals([start])], []);
		assertArrayDeepEquals([...grammar.preorder([start])], [[start, []]]);
		assertArrayDeepEquals([...grammar.postorder([start])], [[start, []]]);
	}),
	test("iterators: multiple starts", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([
			[A, [1, C]],
			[B, [C, 2]],
			[C, [3]]
		]);
		const starts = [0, A, B, C, 4, A];
		const kv = (k: symbol) => [k, grammar.get(k)] as const;
		assertArrayEquals([...grammar.terminals(starts)], [0, 1, 3, 3, 2, 3, 4, 1, 3]);
		assertArrayDeepEquals([...grammar.preorder(starts)], [kv(A), kv(C), kv(B)]);
		assertArrayDeepEquals([...grammar.postorder(starts)], [kv(C), kv(A), kv(B)]);
	}),
	test("iterators: no starts", () => {
		const grammar = new Grammar([[start, [1]]]);
		for (const iterator of [grammar.terminals([]), grammar.preorder([]), grammar.postorder([])]) {
			assert.deepEqual(iterator.next(), { done: true, value: undefined });
			assert.deepEqual(iterator.next(), { done: true, value: undefined });
		}
	}),
	test("iterators: undefined symbols", () => {
		const terminals = new Grammar([[start, [undefined]]]).terminals([start]);
		assert.deepEqual(terminals.next(), { done: false, value: undefined });
		assert.equal(terminals.cursor.symbol, undefined);
		const grammar = new Grammar([[undefined, [1]]]);
		const cursor = grammar.terminals([undefined]).cursor;
		assert(!cursor.enter());
		assert(cursor.advance());
		assert.equal(cursor.symbol, undefined);
		assert.deepEqual(cursor.target, [1]);
		assertArrayDeepEquals([...grammar.preorder([undefined])], [[undefined, [1]]]);
		assertArrayDeepEquals([...grammar.postorder([undefined])], [[undefined, [1]]]);
	}),
	test("iterators: cursor after next", () => {
		const grammar = new Grammar([[start, [1]]]);
		const terminals = grammar.terminals([start]);
		terminals.next();
		assert.equal(terminals.cursor.symbol, 1);
		const preorder = grammar.preorder([start]);
		preorder.next();
		assert.deepEqual(preorder.cursor.expansion, [1]);
		assert.equal(preorder.cursor.index, -1);
		const postorder = grammar.postorder([start]);
		postorder.next();
		assert.deepEqual(postorder.cursor.expansion, [start]);
		assert.equal(postorder.cursor.index, 0);
	}),
	test("iterators: clone", () => {
		const [A, B, C] = [Symbol("A"), Symbol("B"), Symbol("C")];
		const grammar = new Grammar([[A, [1, B, C, B]], [B, [2]], [C, [3]]]);
		for (const iterator of [grammar.terminals([A, A]), grammar.preorder([A, A]), grammar.postorder([A, A])]) {
			assert(!iterator.next().done);
			const clone = iterator.clone();
			const remaining = [...iterator];
			assert(remaining.length > 0);
			assert.deepEqual([...clone], remaining);
			assert.deepEqual(iterator.clone().next(), { done: true, value: undefined });
		}
	}),
	test("cursor", () => {
		const cursor = new Grammar<number, symbol>().cursor([1]);
		assert(!cursor.hasSymbol());
		assert.throws(() => cursor.symbol, RangeError);
		assert(cursor.canAdvance());
		assert(cursor.advance());
		assert.equal(cursor.symbol, 1);
		assert(cursor.tail);
		assert(!cursor.canAdvance());
		assert(!cursor.canEnter());
		assert(!cursor.canExit());
		assert(!cursor.done);
		assert(!cursor.advance());
		assert(cursor.done);
		assert.throws(() => cursor.symbol, RangeError);
		assert(!cursor.advance());
		assert.equal(cursor.index, 1);
	}),
	test("cursor: frames and jumps", () => {
		const [A, B] = [Symbol("A"), Symbol("B")];
		const grammar = new Grammar<number, symbol>([[A, [B]], [B, [1]]]);
		const cursor = grammar.cursor([A, 2]);
		assert(cursor.advance());
		assert(cursor.canEnter() && cursor.enter());
		assert(cursor.canExit());
		assert.equal(cursor.depth, 1);
		const parent = cursor.parent!;
		assert.deepEqual(parent.expansion, [A, 2]);
		assert.equal(parent.index, 0);
		assert.deepEqual(cursor.expansion, [B]);
		assert.equal(cursor.index, -1);
		assert(cursor.advance() && cursor.enter(true));
		assert.equal(cursor.parent, parent);
		assert.deepEqual(cursor.expansion, [1]);
		assert.equal(cursor.index, -1);
		assert(cursor.advance());
		assert.equal(cursor.symbol, 1);
		assert(cursor.exit());
		assert.equal(cursor.depth, 0);
		assert.equal(cursor.symbol, A);
		assert(cursor.advance());
		assert.equal(cursor.symbol, 2);
		assert.equal(parent.symbol, A);
	}),
	test("cursor: clone", () => {
		const grammar = new Grammar([[start, [1, start, 2]]]);
		const cursor = grammar.cursor([start]);
		assert(cursor.advance() && cursor.enter());
		assert(cursor.advance() && cursor.advance() && cursor.enter());
		assert(cursor.advance());
		const clone = cursor.clone();
		assert.notEqual(clone, cursor);
		assert.equal(clone.depth, 2);
		assert.equal(clone.parent, cursor.parent);
		assert.equal(clone.expansion, cursor.expansion);
		assert.equal(clone.index, cursor.index);
		assert(clone.exit() && clone.advance());
		assert.equal(clone.symbol, 2);
		assert.equal(cursor.symbol, 1);
		assert(cursor.exit());
		assert.equal(cursor.symbol, start);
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
		]).inlineRules([A], (nonTerminal, expansion) => true);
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
	test("inlineEmptyRules: transitive", () => {
		const [A, B, C, D, E] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D"), Symbol("E")];
		const grammar = new Grammar<number, symbol>([
			[A, [B, 1, C, E]],
			[B, [C, C]],
			[C, [D]],
			[D, []],
			[E, [B, E]]
		]).inlineEmptyRules();
		assertGrammarEquals(grammar, new Grammar<number, symbol>([
			[A, [1, E]],
			[B, []],
			[C, []],
			[D, []],
			[E, [E]]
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
	test("getLengths/getTerminatingRules/getNonTerminatingRules: no rules", () => {
		const grammar = new Grammar();
		assert.deepEqual(grammar.getLengths(), new Map());
		assert.deepEqual(grammar.getTerminatingRules(), new Grammar());
		assert.deepEqual(grammar.getNonTerminatingRules(), new Grammar());
	}),
	test("getLengths/getTerminatingRules/getNonTerminatingRules: no cycles", () => {
		const [A, B, C, D, E] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D"), Symbol("E")];
		const grammar = new Grammar([
			[A, [B, C]],
			[B, [C, C]],
			[C, [1, D]],
			[D, []],
			[E, [2]]
		]);
		assert.deepEqual(grammar.getLengths(), new Map([[A, 3], [B, 2], [C, 1], [D, 0], [E, 1]]));
		assert.deepEqual(grammar.getTerminatingRules(), grammar);
		assert.deepEqual(grammar.getNonTerminatingRules(), new Grammar());
	}),
	test("getLengths/getTerminatingRules/getNonTerminatingRules: cycles", () => {
		const [A, B, C, D, E, F, G, H] = [Symbol("A"), Symbol("B"), Symbol("C"), Symbol("D"), Symbol("E"), Symbol("F"), Symbol("G"), Symbol("H")];
		const grammar = new Grammar([
			[A, [B, D]],
			[B, [C, E]],
			[C, [B]],
			[D, [C]],
			[E, [1, F]],
			[F, []],
			[G, [G]],
			[H, [2]]
		]);
		assert.deepEqual(grammar.getLengths(), new Map([[A, Infinity], [B, Infinity], [C, Infinity], [D, Infinity], [E, 1], [F, 0], [G, Infinity], [H, 1]]));
		assert.deepEqual(grammar.getTerminatingRules(), grammar.filter((_, nonTerminal) => [E, F, H].includes(nonTerminal)));
		assert.deepEqual(grammar.getNonTerminatingRules(), grammar.filter((_, nonTerminal) => [A, B, C, D, G].includes(nonTerminal)));
	}),
	test("getLengths/getTerminatingRules/getNonTerminatingRules: deep shared dependencies", () => {
		const size = 20000;
		const rules = new Map<number, number[]>();
		for (let i = 0; i < size; i++) {
			rules.set(i, i + 1 < size ? [i + 1, i + 1] : []);
		}
		const grammar = new Grammar(rules);
		assert.deepEqual(grammar.getLengths(), new Map(rules.keys().map(nonTerminal => [nonTerminal, 0])));
		assert.deepEqual(grammar.getTerminatingRules(), grammar);
		assert.deepEqual(grammar.getNonTerminatingRules(), new Grammar());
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
