import fs from "fs";
import assert from "node:assert/strict";
import { suite, test, type TestContext } from "node:test";
import { Grammar } from "../lib/Grammar.ts";

const start = Symbol("S");

await suite("LFS2 compression", async () => void await Promise.all([
	test("Simple string", () => {
		const grammar = new Grammar(new Map([[start, "abcababc".split("")]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 3);
		assert.equal(compressedGrammar.getSymbolCount(), 7);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("Longer string", () => {
		const grammar = new Grammar(new Map([[start, "bananasbanananananananananabananas".split("")]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 6);
		assert.equal(compressedGrammar.getSymbolCount(), 17);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("Non recursive", () => {
		const grammar = new Grammar(new Map([[start, "bananasbanananananananananabananas".split("")]]));
		const compressedGrammar = grammar.compress(Symbol, { recursive: false });

		assert.equal(compressedGrammar.getRuleCount(), 3);
		assert.equal(compressedGrammar.getSymbolCount(), 22);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("Complex test", () => {
		const grammar = new Grammar(new Map([[start, "abcdefabxybcdmnabcdex".split("")]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 3);
		assert.equal(compressedGrammar.getSymbolCount(), 17);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("Palindrome", () => {
		const grammar = new Grammar(new Map([[start, "racecar".split("")]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 1);
		assert.equal(compressedGrammar.getSymbolCount(), 7);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("Overlapping", () => {
		const grammar = new Grammar(new Map([[start, "abcabcabcabcabcabc".split("")]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 3);
		assert.equal(compressedGrammar.getSymbolCount(), 8);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("Repeated substring with variation", () => {
		const grammar = new Grammar(new Map([[start, "abcdeabcdfabcg".split("")]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 3);
		assert.equal(compressedGrammar.getSymbolCount(), 11);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("DNA sequence", () => {
		const grammar = new Grammar(new Map([[start, "ATCGTAGCTAGCTAGCGTAGCTA".split("")]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 4);
		assert.equal(compressedGrammar.getSymbolCount(), 15);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),
	test("Lorem ipsum", () => {
		const loremIpsum = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.".split("");
		const grammar = new Grammar(new Map([[start, loremIpsum]]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 64);
		assert.equal(compressedGrammar.getSymbolCount(), 354);

		assertArrayEquals([...compressedGrammar.terminals([start])], loremIpsum);
		assertLongestFirst(compressedGrammar);
	}),
	test("Overlapping (2 rules)", () => {
		const grammar = new Grammar(new Map<symbol | string, string[]>([
			[start, "adeafgahiajkalmnjkahiafgadeabcadeafgahiajkalmX".split("")],
			["X", "abcadeafgahiajkalmnjkahiafgadeabcadeafgahiajkalmnjkahiafgadeabcadeafgahiajkalm".split("")]
		]));
		const compressedGrammar = grammar.compress(Symbol);

		assert.equal(compressedGrammar.getRuleCount(), 10);
		assert.equal(compressedGrammar.getSymbolCount(), 36);

		assertArrayEquals([...compressedGrammar.terminals([start])], [...grammar.terminals([start])]);
		assertLongestFirst(compressedGrammar);
	}),

	test("Canterbury: text (149 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/alice29.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 10640);
		assert.equal(compressedGrammar.getSymbolCount(), 44859);
	}),
	test("Canterbury: play (122 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/asyoulik.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 9475);
		assert.equal(compressedGrammar.getSymbolCount(), 41339);
	}),
	test("Canterbury: html (24 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/cp.html", t);
		assert.equal(compressedGrammar.getRuleCount(), 1696);
		assert.equal(compressedGrammar.getSymbolCount(), 7904);
	}),
	test("Canterbury: Csrc (11 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/fields.c", t);
		assert.equal(compressedGrammar.getRuleCount(), 759);
		assert.equal(compressedGrammar.getSymbolCount(), 3294);
	}),
	test("Canterbury: list (4 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/grammar.lsp", t);
		assert.equal(compressedGrammar.getRuleCount(), 315);
		assert.equal(compressedGrammar.getSymbolCount(), 1436);
	}),
	test("Canterbury: Excl (1006 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/kennedy.xls", t);
		assert.equal(compressedGrammar.getRuleCount(), 3228);
		assert.equal(compressedGrammar.getSymbolCount(), 166561);
	}),
	test("Canterbury: tech (417 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/lcet10.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 24629);
		assert.equal(compressedGrammar.getSymbolCount(), 103086);
	}),
	test("Canterbury: poem (471 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/plrabn12.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 32638);
		assert.equal(compressedGrammar.getSymbolCount(), 142962);
	}),
	test("Canterbury: fax (501 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/ptt5", t);
		assert.equal(compressedGrammar.getRuleCount(), 9322);
		assert.equal(compressedGrammar.getSymbolCount(), 46643);
	}),
	test("Canterbury: SPRC (37 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/sum", t);
		assert.equal(compressedGrammar.getRuleCount(), 2099);
		assert.equal(compressedGrammar.getSymbolCount(), 11813);
	}),
	test("Canterbury: man (4 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/canterbury/xargs.1", t);
		assert.equal(compressedGrammar.getRuleCount(), 402);
		assert.equal(compressedGrammar.getSymbolCount(), 1883);
	}),

	test("Calgary: bib (109 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/bib", t);
		assert.equal(compressedGrammar.getRuleCount(), 6632);
		assert.equal(compressedGrammar.getSymbolCount(), 29135);
	}),
	test("Calgary: book1 (751 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/book1", t);
		assert.equal(compressedGrammar.getRuleCount(), 49828);
		assert.equal(compressedGrammar.getSymbolCount(), 217417);
	}),
	test("Calgary: book2 (597 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/book2", t);
		assert.equal(compressedGrammar.getRuleCount(), 34577);
		assert.equal(compressedGrammar.getSymbolCount(), 147319);
	}),
	test("Calgary: geo (100 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/geo", t);
		assert.equal(compressedGrammar.getRuleCount(), 7012);
		assert.equal(compressedGrammar.getSymbolCount(), 53367);
	}),
	test("Calgary: news (368 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/news", t);
		assert.equal(compressedGrammar.getRuleCount(), 23156);
		assert.equal(compressedGrammar.getSymbolCount(), 104102);
	}),
	test("Calgary: obj1 (21 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/obj1", t);
		assert.equal(compressedGrammar.getRuleCount(), 1428);
		assert.equal(compressedGrammar.getSymbolCount(), 9571);
	}),
	test("Calgary: obj2 (241 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/obj2", t);
		assert.equal(compressedGrammar.getRuleCount(), 13077);
		assert.equal(compressedGrammar.getSymbolCount(), 66847);
	}),
	test("Calgary: paper1 (52 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/paper1", t);
		assert.equal(compressedGrammar.getRuleCount(), 4029);
		assert.equal(compressedGrammar.getSymbolCount(), 17203);
	}),
	test("Calgary: paper2 (80 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/paper2", t);
		assert.equal(compressedGrammar.getRuleCount(), 6133);
		assert.equal(compressedGrammar.getSymbolCount(), 26056);
	}),
	test("Calgary: pic (501 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/pic", t);
		assert.equal(compressedGrammar.getRuleCount(), 9322);
		assert.equal(compressedGrammar.getSymbolCount(), 46643);
	}),
	test("Calgary: progc (39 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/progc", t);
		assert.equal(compressedGrammar.getRuleCount(), 2908);
		assert.equal(compressedGrammar.getSymbolCount(), 12758);
	}),
	test("Calgary: progl (70 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/progl", t);
		assert.equal(compressedGrammar.getRuleCount(), 3725);
		assert.equal(compressedGrammar.getSymbolCount(), 15432);
	}),
	test("Calgary: progp (48 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/progp", t);
		assert.equal(compressedGrammar.getRuleCount(), 2535);
		assert.equal(compressedGrammar.getSymbolCount(), 10707);
	}),
	test("Calgary: trans (91 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/calgary/trans", t);
		assert.equal(compressedGrammar.getRuleCount(), 4043);
		assert.equal(compressedGrammar.getSymbolCount(), 17146);
	}),

	test("Artificial: a (0 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/artificial/a.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 1);
		assert.equal(compressedGrammar.getSymbolCount(), 1);
	}),
	test("Artificial: aaa (98 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/artificial/aaa.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 16);
		assert.equal(compressedGrammar.getSymbolCount(), 37);
	}),
	test("Artificial: alphabet (98 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/artificial/alphabet.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 13);
		assert.equal(compressedGrammar.getSymbolCount(), 55);
	}),
	test("Artificial: random (98 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/artificial/random.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 10773);
		assert.equal(compressedGrammar.getSymbolCount(), 69873);
	}),

	test("Miscellaneous: pi (977 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/miscellaneous/pi.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 88596);
		assert.equal(compressedGrammar.getSymbolCount(), 405070);
	}),

	test("Large: E.coli (4530 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/large/E.coli", t);
		assert.equal(compressedGrammar.getRuleCount(), 270808);
		assert.equal(compressedGrammar.getSymbolCount(), 1123841);
	}),
	test("Large: bible (3953 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/large/bible.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 172633);
		assert.equal(compressedGrammar.getSymbolCount(), 716273);
	}),
	test("Large: world (2415 kB)", async t => {
		const compressedGrammar = await assertLFSCompression("res/large/world192.txt", t);
		assert.equal(compressedGrammar.getRuleCount(), 88996);
		assert.equal(compressedGrammar.getSymbolCount(), 382164);
	}),
]));

async function assertLFSCompression(path: string, t: TestContext) {
	const data = [...await fs.promises.readFile(path)];
	const grammar = new Grammar(new Map([[start, data]]));
	const compressedGrammar = grammar.compress(Symbol);

	t.diagnostic(`Compression: ${grammar.getRuleCount()} => ${compressedGrammar.getRuleCount()} rules, max depth: ${getMaxDepth(compressedGrammar, start)}`);
	t.diagnostic(`Compression: ${grammar.getSymbolCount()} => ${compressedGrammar.getSymbolCount()} symbols (${(compressedGrammar.getSymbolCount() / grammar.getSymbolCount()).toFixed(2)})`);

	assertArrayEquals([...compressedGrammar.terminals([start])], data);
	assertLongestFirst(compressedGrammar);

	return compressedGrammar;
}

function assertLongestFirst<T, N>(grammar: Grammar<T, N>) {
	const rules = grammar.rules;
	const sizeCache = new Map<N, number>();
	const [[start]] = rules;
	getDeepSize(rules, start, sizeCache);
	let previousSize = Infinity;
	for (const head of rules.keys()) {
		const size = sizeCache.get(head)!;
		assert(size !== undefined);
		assert(size <= previousSize);
		previousSize = size;
	}
}

function getDeepSize<T, N>(rules: ReadonlyMap<N, readonly (T | N)[]>, symbol: N, sizeCache = new Map<N, number>()) {
	if (!sizeCache.has(symbol)) {
		if (rules.has(symbol)) {
			const body = rules.get(symbol)!;
			const size = body.reduce((accu, symbol) => accu + getDeepSize(rules, symbol, sizeCache), 0);
			sizeCache.set(symbol, size);
		} else {
			sizeCache.set(symbol, 1);
		}
	}
	return sizeCache.get(symbol)!;
}

/**
 * Reduce (fold) the grammar in a top-left fashion.
 * @param grammar The grammar.
 * @param start Start symbol.
 * @param combineDepth Depth-wise combinator function.
 * @param accuDepth Initial depth-wise accumulator.
 * @param combineBreadth Breadth-wise combinator function.
 * @param accuBreadth Initial breadth-wise accumulator.
 * @returns The folded reduction.
 */
function reduceTopLeft<T, N, A>(
	grammar: Grammar<T, N>, start: N,
	combineDepth: (accumulator: A, symbol: T | N) => A, accuDepth: A,
	combineBreadth: (accumulator: A, depth: A) => A, accuBreadth: A,
) {
	type ReduceBreadth = (reduceDepth: ReduceDepth, accumulator: A, symbols: readonly (T | N)[]) => A;
	type ReduceDepth = (reduceBreadth: ReduceBreadth, accumulator: A, symbol: T | N) => A;

	const reduceTop: ReduceDepth = (reduceBreadth, accumulator, symbol) => {
		accumulator = combineDepth(accumulator, symbol);
		if (grammar.rules.has(symbol as N)) {
			accumulator = reduceBreadth(reduceTop, accumulator, grammar.rules.get(symbol as N)!);
		}
		return accumulator;
	};

	const reduceBottom: ReduceDepth = (reduceBreadth, accumulator, symbol) => {
		if (grammar.rules.has(symbol as N)) {
			accumulator = reduceBreadth(reduceBottom, accumulator, grammar.rules.get(symbol as N)!);
		}
		accumulator = combineDepth(accumulator, symbol);
		return accumulator;
	};

	const reduceLeft: ReduceBreadth = (reduceDepth, accumulator, symbols: readonly (T | N)[]) => {
		return symbols.reduce((accu, symbol) => combineBreadth(accu, reduceDepth(reduceLeft, accumulator, symbol)), accuBreadth);
	};

	const reduceRight: ReduceBreadth = (reduceDepth, accumulator, symbols: readonly (T | N)[]) => {
		return symbols.reduceRight((accu, symbol) => combineBreadth(accu, reduceDepth(reduceRight, accumulator, symbol)), accuBreadth);
	};

	return reduceTop(reduceLeft, accuDepth, start);
}

function getMaxDepth<T, N>(grammar: Grammar<T, N>, start: N) {
	return reduceTopLeft(grammar, start,
		(accumulator, symbol) => accumulator + 1, 0,
		(accumulator, depth) => Math.max(accumulator, depth), -Infinity,
	);
}

function assertArrayEquals(array: readonly unknown[], expectedArray: readonly unknown[]) {
	assert.equal(array.length, expectedArray.length);
	for (let i = 0; i < expectedArray.length; i++) {
		assert.equal(array[i], expectedArray[i]);
	}
}
