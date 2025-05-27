import assert from "node:assert/strict";
import { suite, test } from "node:test";
import { SuffixTree } from "../lib/SuffixTree.ts";

await suite("Suffix Tree", async () => void await Promise.all([
	test("Empty sequence", () => {
		const tree = makeSuffixTree("");
		assertSuffixTree(tree, {});
	}),
	test("Single symbol", () => {
		const tree = makeSuffixTree("a");
		assertSuffixTree(tree, { a: {} });
	}),
	test("Distinct symbols", () => {
		const tree = makeSuffixTree("abc");
		assertSuffixTree(tree, { abc: {}, bc: {}, c: {} });
	}),
	test("Identical symbols", () => {
		const tree = makeSuffixTree("aaa");
		assertSuffixTree(tree, { aaa: {} });
	}),
	test("Identical symbols + terminator", () => {
		const tree = makeSuffixTree("aaa$");
		assertSuffixTree(tree, { a: { a: { a$: {}, $: {} }, $: {} }, $: {} });
	}),
	test("Repeated symbols", () => {
		const tree = makeSuffixTree("abab");
		assertSuffixTree(tree, { abab: {}, bab: {} });
	}),
	test("Repeated symbols + terminator", () => {
		const tree = makeSuffixTree("abab$");
		assertSuffixTree(tree, { ab: { ab$: {}, $: {} }, b: { ab$: {}, $: {} }, $: {} });
	}),
	test("Complex test", () => {
		const tree = makeSuffixTree("abcdefabxybcdmnabcdex$");
		assertSuffixTree(tree, {
			ab: { cde: { fabxybcdmnabcdex$: {}, x$: {} }, xybcdmnabcdex$: {} },
			b: { cd: { e: { fabxybcdmnabcdex$: {}, x$: {} }, mnabcdex$: {} }, xybcdmnabcdex$: {} },
			cd: { e: { fabxybcdmnabcdex$: {}, x$: {} }, mnabcdex$: {} },
			d: { e: { fabxybcdmnabcdex$: {}, x$: {} }, mnabcdex$: {} },
			e: { fabxybcdmnabcdex$: {}, x$: {} },
			fabxybcdmnabcdex$: {},
			ybcdmnabcdex$: {},
			x: { ybcdmnabcdex$: {}, $: {} },
			mnabcdex$: {},
			nabcdex$: {},
			$: {}
		});
	}),
	test("Palindrome", () => {
		const tree = makeSuffixTree("racecar$");
		assertSuffixTree(tree, { r: { acecar$: {}, $: {} }, a: { cecar$: {}, r$: {} }, c: { ecar$: {}, ar$: {} }, ecar$: {}, $: {} });
	}),
	test("Overlapping", () => {
		const tree = makeSuffixTree("abcabcabcabcabcabc$");
		const s = { abc: { abc: { abc: { abc: { abc$: {}, $: {} }, $: {} }, $: {} }, $: {} }, $: {} };
		assertSuffixTree(tree, { abc: s, bc: s, c: s, $: {} });
	}),
	test("Repeated substring with variation", () => {
		const tree = makeSuffixTree("abcdeabcdfabcg$");
		assertSuffixTree(tree, {
			abc: { d: { eabcdfabcg$: {}, fabcg$: {} }, g$: {} },
			bc: { d: { eabcdfabcg$: {}, fabcg$: {} }, g$: {} },
			c: { d: { eabcdfabcg$: {}, fabcg$: {} }, g$: {} },
			d: { eabcdfabcg$: {}, fabcg$: {} },
			eabcdfabcg$: {},
			fabcg$: {},
			g$: {},
			$: {},
		});
	}),
	test("DNA sequence", () => {
		const tree = makeSuffixTree("ATCGTAGCTAGCTAGCGTAGCTA$");
		assertSuffixTree(tree, {
			A: { TCGTAGCTAGCTAGCGTAGCTA$: {}, GC: { TA: { GC: { TAGCGTAGCTA$: {}, GTAGCTA$: {} }, $: {} }, GTAGCTA$: {} }, $: {} },
			T: { CGTAGCTAGCTAGCGTAGCTA$: {}, A: { GC: { TA: { GC: { TAGCGTAGCTA$: {}, GTAGCTA$: {} }, $: {} }, GTAGCTA$: {} }, $: {} } },
			C: { GTAGCTA: { GCTAGCGTAGCTA$: {}, $: {} }, TA: { GC: { TAGCGTAGCTA$: {}, GTAGCTA$: {} }, $: {} } },
			G: { TAGCTA: { GCTAGCGTAGCTA$: {}, $: {} }, C: { TA: { GC: { TAGCGTAGCTA$: {}, GTAGCTA$: {} }, $: {} }, GTAGCTA$: {} } },
			$: {}
		});
	}),
	test("Adding suffix to existing tree", () => {
		const tree = makeSuffixTree("");
		tree.addSymbols("abc".split(""));
		tree.addSymbols("def".split(""));
		tree.addSymbols("abc".split(""));
		tree.update();
		assertSuffixTree(tree, {
			abcdefabc: {},
			bcdefabc: {},
			cdefabc: {},
			defabc: {},
			efabc: {},
			fabc: {}
		});
	}),
	test("Generalized suffix tree", () => {
		const tree = makeSuffixTree("");
		tree.addSymbols("abc_".split(""));
		tree.addSymbols("defX".split(""));
		tree.addSymbols("abc$".split(""));
		tree.update();
		assertSuffixTree(tree, {
			abc: { _defXabc$: {}, $: {} },
			bc: { _defXabc$: {}, $: {} },
			c: { _defXabc$: {}, $: {} },
			_defXabc$: {},
			defXabc$: {},
			efXabc$: {},
			fXabc$: {},
			Xabc$: {},
			$: {}
		});
	}),
	test("Non string symbols", () => {
		const tree = makeSuffixTree([-1, 0, 1, 2]);
		assertSuffixTree(tree, [
			[[-1, 0, 1, 2], []],
			[[0, 1, 2], []],
			[[1, 2], []],
			[[2], []]
		]);
	}),
	test("Mixed type symbols", () => {
		const tree = makeSuffixTree(["a", 1, "b", 2]);
		assertSuffixTree(tree, [
			[["a", 1, "b", 2], []],
			[[1, "b", 2], []],
			[["b", 2], []],
			[[2], []]
		]);
	}),
]));

function makeSuffixTree<T>(string: Iterable<T> = []) {
	const tree = new SuffixTree<T>();
	tree.addSymbols(string);
	tree.update();
	assertSuffixLink(tree);
	return tree;
}

type ExpectedNode = [ArrayLike<unknown>, ExpectedNode][] | {[P in string]: ExpectedNode};

function assertSuffixTree(tree: SuffixTree<unknown>, expected: ExpectedNode, node = tree.root) {
	const expectedNode = expected instanceof Array ? expected : Object.entries(expected);
	const path = tree.getPath(node);
	if (node.leaf) {
		assert.equal(0, expectedNode.length);
	} else {
		assert.equal(node.edges!.size, expectedNode.length);
		for (const [key, expectedEdge] of expectedNode) {
			assert(node.edges!.has(key[0]));
			const edge = node.edges!.get(key[0])!;
			assertArrayEquals(tree.slice(edge.start, node.length), path);
			assert.equal(Math.min(edge.length, tree.length - edge.start), node.length + key.length);
			for (let i = 0; i < key.length; i++) {
				assert.equal(tree.at(edge.start + node.length + i), key[i]);
			}
			assertSuffixTree(tree, expectedEdge, edge);
		}
	}
}

function assertSuffixLink<T>(tree: SuffixTree<T>, node = tree.root) {
	const path = tree.getPath(node);
	if (node.leaf) {
		assert.equal(node.suffixLink, null);
	} else if (node.internal) {
		const point = tree.createRootPoint();
		assert(point.search(path.slice(1)));
		assert.equal(point.length, point.node.length);
		assert.equal(node.suffixLink, point.node);
	} else if (node.root) {
		assert.equal(node.suffixLink, node);
	} else {
		assert(false);
	}
	if (!node.leaf) {
		for (const key of node.edges!.keys()) {
			assertSuffixLink(tree, node.edges!.get(key));
		}
	}
}

function assertArrayEquals(array: readonly unknown[], expectedArray: readonly unknown[]) {
	assert.equal(array.length, expectedArray.length);
	for (let i = 0; i < expectedArray.length; i++) {
		assert.equal(array[i], expectedArray[i]);
	}
}
