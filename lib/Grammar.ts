import { SLSTree } from "./SLSTree.ts";

/**
 * Configuration options for LFS2 grammar compression.
 */
export type CompressOptions<N = symbol> = {
	/** Minimum length to compress to, no less than 1. Defaults to 2. */
	minimumLength?: number;
	/** Function to generate a new non-terminal. Defaults to creating symbols. */
	createNonTerminal?: (count: number) => N;
};

export type Expansion<T, N> = readonly (T | N)[];
export type Rules<T, N> = ReadonlyMap<N, Expansion<T, N>>;

/**
 * A context-free grammar consisting of production rules of the form A → α,
 * which map single non-terminal symbols (A) to an expansion of symbols α either
 * terminal or non-terminal.
 *
 * Specifically, in this implementation each non-terminal can have at most one
 * production rule. Production rules are allowed to be recursive.
 *
 * The left-hand side is referred to as the non-terminal, and the right-hand
 * side is referred to as the expansion.
 * 
 * @typeParam T Terminal symbols type.
 * @typeParam N Non-terminal symbols type.
 */
export class Grammar<T, N = symbol> implements Rules<T, N> {
	public readonly rules: Rules<T, N>;

	/**
	 * Default start symbol.
	 */
	public static readonly start: unique symbol = Symbol("S");

	/**
	 * Construct a grammar given a map of production rules. The expansions must be arrays.
	 * @param rules A map or iterable pairs of non-terminals and their expansions.
	 */
	public constructor(rules: Iterable<readonly [N, Expansion<T, N>]> = new Map<N, Expansion<T, N>>()) {
		this.rules = rules instanceof Map ? rules : new Map<N, Expansion<T, N>>(rules);
	}

	/**
	 * Check if the grammar has a production rule with the given non-terminal.
	 * @param nonTerminal Non-terminal to test.
	 * @returns Whether the rule exists.
	 */
	public has(nonTerminal: N): boolean {
		return this.rules.has(nonTerminal);
	}

	/**
	 * Get the expansion of the production rule with the given non-terminal.
	 * @param nonTerminal Non-terminal to get.
	 * @returns The expansion of the rule.
	 */
	public get(nonTerminal: N): Expansion<T, N> | undefined {
		return this.rules.get(nonTerminal);
	}

	/**
	 * Iterate over each production rule in the grammar.
	 * @param consumer Consumer function which takes the non-terminal and expansion.
	 */
	public forEach(consumer: (expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => void): void {
		this.rules.forEach((expansion, nonTerminal) => consumer(expansion, nonTerminal, this));
	}

	/**
	 * Get iterator over the non-terminals of the production rules.
	 * @returns Non-terminal iterator.
	 */
	public keys(): MapIterator<N> {
		return this.rules.keys();
	}

	/**
	 * Get iterator over the expansions of the production rules.
	 * @returns Expansion iterator.
	 */
	public values(): MapIterator<Expansion<T, N>> {
		return this.rules.values();
	}

	/**
	 * Get iterator over the [non-terminals, expansion] pairs of the production rules.
	 * @returns Non-terminal and expansion pair iterator.
	 */
	public entries(): MapIterator<[N, Expansion<T, N>]> {
		return this.rules.entries();
	}

	/**
	 * Get iterator over the [non-terminals, expansion] pairs of the production rules.
	 * @returns Non-terminal and expansion pair iterator.
	 */
	public [Symbol.iterator](): MapIterator<[N, Expansion<T, N>]> {
		return this.rules[Symbol.iterator]();
	}

	/**
	 * The number of production rules in this grammar.
	 * @returns Rule count.
	 */
	public get size(): number {
		return this.rules.size;
	}

	/**
	 * Get the number of production rules in this grammar.
	 * @returns Rule count.
	 */
	public getRuleCount(): number {
		return this.rules.size;
	}

	/**
	 * Get the size of the grammar, that is, the sum of the production rules’ expansion size.
	 * @returns Size of the grammar.
	 */
	public getSize(): number {
		return this.reduce((size, expansion) => size + expansion.length, 0);
	}

	/**
	 * Get the set of non-terminals in the grammar.
	 * @returns Set of non-terminals.
	 */
	public getNonTerminals(): Set<N> {
		return new Set(this.rules.keys());
	}

	/**
	 * Get an iterable which yields terminals by traversing the grammar.
	 * @param start Start symbol. Defaults to {@link Grammar.start}.
	 * @returns Terminal iterable.
	 */
	public terminals(start: N = Grammar.start as N): TerminalsIterable<T, N> {
		return new TerminalsIterable<T, N>(this.rules, start);
	}

	/**
	 * Get an iterable which yields non-terminals in pre-order by traversing the grammar.
	 * @param start Start symbol. Defaults to {@link Grammar.start}.
	 * @returns Non-terminal iterable.
	 */
	public preorder(start: N = Grammar.start as N): PreorderIterable<T, N> {
		return new PreorderIterable<T, N>(this.rules, start);
	}

	/**
	 * Get an iterable which yields non-terminals in post-order by traversing the grammar.
	 * @param start Start symbol. Defaults to {@link Grammar.start}.
	 * @returns Non-terminal iterable.
	 */
	public postorder(start: N = Grammar.start as N): PostorderIterable<T, N> {
		return new PostorderIterable<T, N>(this.rules, start);
	}

	/**
	 * Map the expansions of the grammar production rules to new ones.
	 * @param mapFunction Function receiving the rule non-terminal and expansion, producing a new expansion.
	 * @returns Mapped grammar.
	 */
	public map<U = T>(mapFunction: (expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => Expansion<U, N>): Grammar<U, N> {
		const rules = new Map<N, Expansion<U, N>>();
		for (const [nonTerminal, expansion] of this.rules) {
			rules.set(nonTerminal, mapFunction(expansion, nonTerminal, this));
		}
		return new Grammar(rules);
	}

	/**
	 * Filter grammar production rules by predicate.
	 * @param predicate Predicate receiving the rule non-terminal and expansion.
	 * @returns Filtered grammar.
	 */
	public filter(predicate: (expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => boolean): Grammar<T, N> {
		const rules = new Map<N, Expansion<T, N>>();
		for (const [nonTerminal, expansion] of this.rules) {
			if (predicate(expansion, nonTerminal, this)) {
				rules.set(nonTerminal, expansion);
			}
		}
		return new Grammar(rules);
	}

	/**
	 * Reduce over grammar production rules.
	 * @param combine Combiner receiving the accumulator, rule non-terminal and expansion.
	 * @param accumulator The initial value for the accumulator.
	 * @returns Reduced value.
	 */
	public reduce<A>(combine: (accumulator: A, expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => A, accumulator: A): A {
		for (const [nonTerminal, expansion] of this.rules) {
			accumulator = combine(accumulator, expansion, nonTerminal, this);
		}
		return accumulator;
	}

	/**
	 * Check if some production rules satisfy the predicate. Short-circuits.
	 * @param predicate Predicate receiving the rule non-terminal and expansion.
	 * @returns Whether any rule satisfies the predicate.
	 */
	public some(predicate: (expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => boolean): boolean {
		for (const [nonTerminal, expansion] of this.rules) {
			if (predicate(expansion, nonTerminal, this)) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Check if every production rule satisfies the predicate. Short-circuits.
	 * @param predicate Predicate receiving the rule non-terminal and expansion.
	 * @returns Whether all rules satisfy the predicate.
	 */
	public every(predicate: (expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => boolean): boolean {
		for (const [nonTerminal, expansion] of this.rules) {
			if (!predicate(expansion, nonTerminal, this)) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Get the union of this grammar with another grammar.
	 * When both have the same non-terminal, keeps the one from this grammar.
	 * @param other The other grammar.
	 * @returns Combined grammar.
	 */
	public union(other: Rules<T, N>): Grammar<T, N> {
		const rules = new Map(this.rules);
		for (const [nonTerminal, expansion] of other) {
			if (!rules.has(nonTerminal)) {
				rules.set(nonTerminal, expansion);
			}
		}
		return new Grammar(rules);
	}

	/**
	 * Get the intersection of this grammar with another grammar.
	 * @param other The other grammar.
	 * @returns Intersected grammar.
	 */
	public intersection(other: Rules<T, N>): Grammar<T, N> {
		const rules = new Map<N, Expansion<T, N>>();
		for (const nonTerminal of other.keys()) {
			const expansion = this.rules.get(nonTerminal);
			if (expansion) {
				rules.set(nonTerminal, expansion);
			}
		}
		return new Grammar(rules);
	}

	/**
	 * Get the difference of this grammar with another grammar.
	 * @param other The other grammar.
	 * @returns Difference grammar.
	 */
	public difference(other: Rules<T, N>): Grammar<T, N> {
		const rules = new Map(this.rules);
		for (const nonTerminal of other.keys()) {
			rules.delete(nonTerminal);
		}
		return new Grammar(rules);
	}

	/**
	 * Get the symmetric difference of this grammar with another grammar.
	 * @param other The other grammar.
	 * @returns Symmetric difference grammar.
	 */
	public symmetricDifference(other: Rules<T, N>): Grammar<T, N> {
		const rules = new Map(this.rules);
		for (const [nonTerminal, expansion] of other) {
			if (rules.has(nonTerminal)) {
				rules.delete(nonTerminal);
			} else {
				rules.set(nonTerminal, expansion);
			}
		}
		return new Grammar(rules);
	}

	/**
	 * Check if this grammar is a subset of another grammar.
	 * @param other The other grammar.
	 * @returns Is subset.
	 */
	public isSubsetOf(other: Rules<T, N>): boolean {
		for (const nonTerminal of this.keys()) {
			if (!other.has(nonTerminal)) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Check if this grammar is a superset of another grammar.
	 * @param other The other grammar.
	 * @returns Is superset.
	 */
	public isSupersetOf(other: Rules<T, N>): boolean {
		for (const nonTerminal of other.keys()) {
			if (!this.rules.has(nonTerminal)) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Check if this grammar is disjoint from another grammar.
	 * @param other The other grammar.
	 * @returns Is disjoint.
	 */
	public isDisjointFrom(other: Rules<T, N>): boolean {
		for (const nonTerminal of other.keys()) {
			if (this.rules.has(nonTerminal)) {
				return false;
			}
		}
		return true;
	}

	/**
	 * Compress the grammar using Longest-First Substitution (LFS2), which
	 * iteratively finds the longest repeated subsequences in the production
	 * rules, and substitutes them by a new production rule, thus reducing the
	 * size of the grammar. Runs in O(n) time.
	 *
	 * This process can also be referred to as “outlining”.
	 *
	 * @param options Compression options.
	 * @returns Compressed grammar.
	 */
	public compress(options?: CompressOptions<N>): Grammar<T, N> {
		const tree = new SLSTree<T, N>();
		tree.addRules(this.rules);
		tree.compress(options?.minimumLength, options?.createNonTerminal);
		return new Grammar(tree.getRules());
	}

	/**
	 * Inline production rules into their parent based on a predicate.
	 * @param predicate Predicate receiving the rule non-terminal and expansion.
	 * @param start Start symbol. Defaults to {@link Grammar.start}.
	 * @returns Inlined grammar.
	 */
	public inline(predicate: (expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => boolean, start: N = Grammar.start as N): Grammar<T, N> {
		const rules = new Map<N, Expansion<T, N>>();
		const substitutions = new Map<T | N, Expansion<T, N>>();
		const postorder = this.postorder(start);
		for (const nonTerminal of postorder) {
			const expansions: Expansion<T, N>[] = [];
			for (const symbol of postorder.expansion) {
				if (!substitutions.has(symbol)) {
					if (rules.has(symbol as N)) {
						const expansion = rules.get(symbol as N)!;
						const inline = predicate(expansion, symbol as N, this);
						substitutions.set(symbol, inline ? expansion : [symbol]);
					} else {
						substitutions.set(symbol, [symbol]);
					}
				}
				expansions.push(substitutions.get(symbol)!);
			}
			rules.set(nonTerminal, expansions.flat());
		}
		for (const [nonTerminal, expansion] of this) {
			if (!rules.has(nonTerminal)) {
				rules.set(nonTerminal, expansion);
			}
		}
		return new Grammar(rules);
	}

	/**
	 * Inline unit production rules of the form A → B, where the expansion only
	 * consists of a single non-terminal.
	 * @returns Grammar with unit rules inlined.
	 */
	public inlineUnitRules(): Grammar<T, N> {
		const unitMap = new Map<N, N>();
		for (const [nonTerminal, expansion] of this.rules) {
			if (expansion.length == 1 && this.rules.has(expansion[0] as N)) {
				unitMap.set(nonTerminal, expansion[0] as N);
			}
		}
		const unitMapRec = new Map<N, N>();
		const substituteRec = (symbol: N, initial: N): N => symbol != initial && unitMap.has(symbol) ? substituteRec(unitMap.get(symbol)!, initial) : symbol;
		for (const [nonTerminal, substitution] of unitMap) {
			unitMapRec.set(nonTerminal, substituteRec(substitution, nonTerminal));
		}
		return this.map((expansion, nonTerminal) => unitMapRec.has(nonTerminal) ? [unitMapRec.get(nonTerminal)!] :
			expansion.map(symbol => unitMapRec.has(symbol as N) ? unitMapRec.get(symbol as N)! : symbol));
	}

	/**
	 * Inline empty production rules of the form A → ε, where the expansion is empty.
	 * @returns Grammar with empty rules inlined.
	 */
	inlineEmptyRules(): Grammar<T, N> {
		return this.map(expansion => expansion.flatMap(
			symbol => !this.rules.has(symbol as N) || this.rules.get(symbol as N)!.length ? [symbol] : []));
	}

	/**
	 * Get the grammar containing only production rules reachable from the given set of start symbols.
	 * @param startSymbols Set of start symbols. Defaults to {@link Grammar.start}.
	 * @returns Grammar without unreachable rules.
	 */
	public getReachableRules(startSymbols: Iterable<N> = new Set([Grammar.start]) as Set<N>): Grammar<T, N> {
		const rules = new Map<N, Expansion<T, N>>();
		const visitRec = (symbols: Iterable<T | N>) => {
			for (const symbol of symbols) {
				if (!rules.has(symbol as N) && this.rules.has(symbol as N)) {
					const expansion = this.rules.get(symbol as N)!;
					rules.set(symbol as N, expansion);
					visitRec(expansion);
				}
			}
		};
		visitRec(startSymbols);
		return new Grammar(rules);
	}

	/**
	 * Get a map of all symbols to the production rules where they occur.
	 * @returns Map of symbols to a set of non-terminals.
	 */
	public getOccurrences(): Map<T | N, Set<N>> {
		const occurrences = new Map<T | N, Set<N>>();
		for (const [nonTerminal, expansion] of this.rules) {
			for (const symbol of expansion) {
				if (!occurrences.has(symbol)) {
					occurrences.set(symbol, new Set());
				}
				occurrences.get(symbol)!.add(nonTerminal);
			}
		}
		return occurrences;
	}

	/**
	 * Get a map of symbol occurrence counts.
	 * @returns Map of symbols to occurrence counts.
	 */
	public getOccurrenceCounts(): Map<T | N, number> {
		const counts = new Map<T | N, number>();
		for (const expansion of this.rules.values()) {
			for (const symbol of expansion) {
				counts.set(symbol, counts.has(symbol) ? counts.get(symbol)! + 1 : 1);
			}
		}
		return counts;
	}

	/**
	 * Get the set of non-terminals which recur.
	 * @param start Start symbol. Defaults to {@link Grammar.start}.
	 * @returns Recursive non-terminals.
	 */
	public getRecursiveRules(start: N = Grammar.start as N): Set<N> {
		const recursive = new Set<N>();
		const findRecursiveRec = (nonTerminal: N, parents: Set<N>) => {
			if (parents.has(nonTerminal)) {
				for (const parent of parents) {
					recursive.add(parent);
				}
				recursive.add(nonTerminal);
			} else if (this.rules.has(nonTerminal)) {
				parents.add(nonTerminal);
				for (const symbol of this.rules.get(nonTerminal)!) {
					if (this.rules.has(symbol as N) && !recursive.has(symbol as N)) {
						findRecursiveRec(symbol as N, parents);
					}
				}
				parents.delete(nonTerminal);
			}
		};
		findRecursiveRec(start, new Set<N>());
		return recursive;
	}
}

abstract class GrammarIterableBase<T, N, Y> implements Iterable<Y, void, unknown> {
	protected readonly rules: Rules<T, N>;
	protected readonly visited: Set<N>;
	protected readonly nonTerminalStack: N[];
	protected readonly expansionStack: Expansion<T, N>[];
	protected readonly indexStack: number[];
	public nonTerminal!: N;
	public expansion!: Expansion<T, N>;
	public index!: number;

	public abstract [Symbol.iterator](): Generator<Y, void, unknown>;

	public constructor(rules: Rules<T, N>, start: N) {
		if (!rules.has(start)) {
			throw new Error("Not a non-terminal.");
		}
		this.rules = rules;
		this.visited = new Set<N>();
		this.nonTerminalStack = [];
		this.expansionStack = [];
		this.indexStack = [];
		this.enter(start, true);
	}

	protected enter(nonTerminal: N, jump = false) {
		if (!jump) {
			this.nonTerminalStack.push(this.nonTerminal);
			this.expansionStack.push(this.expansion);
			this.indexStack.push(this.index);
		}
		this.nonTerminal = nonTerminal;
		this.expansion = this.rules.get(nonTerminal)!;
		this.index = 0;
		this.visited.add(nonTerminal);
	}

	protected exit() {
		this.nonTerminal = this.nonTerminalStack.pop()!;
		this.expansion = this.expansionStack.pop()!;
		this.index = this.indexStack.pop()!;
	}
}

export class TerminalsIterable<T, N = symbol> extends GrammarIterableBase<T, N, T | N> {
	public *[Symbol.iterator](): Generator<T | N, void, unknown> {
		while (true) {
			if (this.index < this.expansion.length) {
				const symbol = this.expansion[this.index];
				this.index++;
				if (this.rules.has(symbol as N)) {
					this.enter(symbol as N, this.index >= this.expansion.length);
				} else {
					yield symbol;
				}
			} else if (this.nonTerminalStack.length > 0) {
				this.exit();
			} else {
				break;
			}
		}
	}
}

export class PreorderIterable<T, N = symbol> extends GrammarIterableBase<T, N, N> {
	public *[Symbol.iterator](): Generator<N, void, unknown> {
		yield this.nonTerminal;
		while (true) {
			if (this.index < this.expansion.length) {
				const symbol = this.expansion[this.index];
				this.index++;
				if (this.rules.has(symbol as N) && !this.visited.has(symbol as N)) {
					this.enter(symbol as N);
					yield this.nonTerminal;
				}
			} else if (this.nonTerminalStack.length > 0) {
				this.exit();
			} else {
				break;
			}
		}
	}
}

export class PostorderIterable<T, N = symbol> extends GrammarIterableBase<T, N, N> {
	public *[Symbol.iterator](): Generator<N, void, unknown> {
		while (true) {
			if (this.index < this.expansion.length) {
				const symbol = this.expansion[this.index];
				this.index++;
				if (this.rules.has(symbol as N) && !this.visited.has(symbol as N)) {
					this.enter(symbol as N);
				}
			} else if (this.nonTerminalStack.length > 0) {
				yield this.nonTerminal;
				this.exit();
			} else {
				break;
			}
		}
		yield this.nonTerminal;
	}
}
