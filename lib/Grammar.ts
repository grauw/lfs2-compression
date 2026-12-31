import { SLSTree } from "./SLSTree.ts";

/**
 * Configuration options for LFS2 grammar compression.
 */
export type CompressOptions = {
	/** Minimum length to compress to, no less than 1. Defaults to 2. */
	minimumLength?: number;
	/** Recursive compression. Defaults to true. */
	recursive?: boolean;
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
export class Grammar<T, N> implements Rules<T, N> {
	public readonly rules: Rules<T, N>;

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
	 * Get an iterator which yields terminals by traversing the grammar.
	 * @param startSymbols Start symbols.
	 * @returns Terminal iterator.
	 */
	public terminals(startSymbols: Iterable<T | N>): TerminalsIterator<T, N> {
		return new TerminalsIterator<T, N>(this.cursor(startSymbols));
	}

	/**
	 * Get an iterator which yields non-terminals in pre-order by traversing the grammar.
	 * @param startSymbols Start symbols.
	 * @returns Non-terminal iterator.
	 */
	public preorder(startSymbols: Iterable<T | N>): PreorderIterator<T, N> {
		return new PreorderIterator<T, N>(this.cursor(startSymbols));
	}

	/**
	 * Get an iterator which yields non-terminals in post-order by traversing the grammar.
	 * @param startSymbols Start symbols.
	 * @returns Non-terminal iterator.
	 */
	public postorder(startSymbols: Iterable<T | N>): PostorderIterator<T, N> {
		return new PostorderIterator<T, N>(this.cursor(startSymbols));
	}

	/**
	 * Get a cursor for navigating the grammar.
	 * @param startSymbols Start symbols.
	 * @returns Grammar cursor.
	 */
	public cursor(startSymbols: Iterable<T | N>): GrammarCursor<T, N> {
		return new GrammarCursor<T, N>(this.rules, startSymbols);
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
	 * @param createNonTerminal Function to generate a new non-terminal.
	 * @param options Compression options.
	 * @returns Compressed grammar.
	 */
	public compress(createNonTerminal: (count: number, length: number) => N, options?: CompressOptions): Grammar<T, N> {
		const tree = new SLSTree<T, N>();
		tree.addRules(this.rules);
		tree.compress(createNonTerminal, options?.minimumLength, options?.recursive);
		return new Grammar(tree.getRules());
	}

	/**
	 * Inline production rules into their parent based on a predicate.
	 * @param startSymbols Start symbols.
	 * @param predicate Predicate receiving the rule non-terminal and expansion.
	 * @returns Inlined grammar.
	 */
	public inline(startSymbols: Iterable<T | N>, predicate: (expansion: Expansion<T, N>, nonTerminal: N, grammar: Grammar<T, N>) => boolean): Grammar<T, N> {
		const rules = new Map<N, Expansion<T, N>>();
		const substitutions = new Map<T | N, Expansion<T, N>>();
		for (const [nonTerminal, expansion] of this.postorder(startSymbols)) {
			const expansions: Expansion<T, N>[] = [];
			for (const symbol of expansion) {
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
		const path = new Map<N, number>();
		for (const [nonTerminal, target] of unitMap) {
			if (unitMap.has(target) && unitMap.get(target) !== target) {
				let symbol = nonTerminal;
				while (unitMap.has(symbol) && !path.has(symbol)) {
					path.set(symbol, path.size);
					symbol = unitMap.get(symbol)!;
				}
				const cycleStart = path.get(symbol) ?? path.size;
				for (const [member, index] of path) {
					unitMap.set(member, index < cycleStart ? symbol : member);
				}
				path.clear();
			}
		}
		return this.map((expansion, nonTerminal) => unitMap.has(nonTerminal) ? [unitMap.get(nonTerminal)!] :
			expansion.map(symbol => unitMap.has(symbol as N) ? unitMap.get(symbol as N)! : symbol));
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
	 * @param startSymbols Set of start symbols.
	 * @returns Grammar without unreachable rules.
	 */
	public getReachableRules(startSymbols: Iterable<N>): Grammar<T, N> {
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
	 * @param start Start symbol.
	 * @returns Recursive non-terminals.
	 */
	public getRecursiveRules(start: N): Set<N> {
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

export interface GrammarFrame<T, N> {
	readonly parent: GrammarFrame<T, N> | undefined;
	readonly expansion: Expansion<T, N>;
	readonly index: number;
	readonly depth: number;
	readonly done: boolean;
	readonly tail: boolean;
	hasSymbol(): boolean;
	readonly symbol: T | N;
	readonly value: T | N | undefined;
	readonly target: Expansion<T, N> | undefined;
	canAdvance(): boolean;
	canEnter(): boolean;
	canExit(): boolean;
}

interface GrammarCursorMutable<T, N> {
	parent: GrammarFrame<T, N> | undefined;
	expansion: Expansion<T, N>;
	index: number;
}

export class GrammarCursor<T, N> implements GrammarFrame<T, N> {
	private readonly rules: Rules<T, N>;
	public readonly parent: GrammarFrame<T, N> | undefined;
	public readonly expansion: Expansion<T, N>;
	public readonly index: number;

	public constructor(rules: Rules<T, N>, expansion: Iterable<T | N>, index = -1, parent?: GrammarFrame<T, N>) {
		this.rules = rules;
		this.parent = parent;
		this.expansion = expansion instanceof Array ? expansion : [...expansion];
		this.index = index;
	}

	public clone(): GrammarCursor<T, N> {
		return new GrammarCursor(this.rules, this.expansion, this.index, this.parent);
	}

	public get done(): boolean {
		return this.index >= this.expansion.length;
	}

	public get tail(): boolean {
		return this.index >= 0 && this.index + 1 == this.expansion.length;
	}

	public hasSymbol(): boolean {
		return this.index >= 0 && this.index < this.expansion.length;
	}

	public get symbol(): T | N {
		if (!this.hasSymbol()) {
			throw new RangeError("No symbol.");
		}
		return this.expansion[this.index];
	}

	public get value(): T | N | undefined {
		return this.expansion[this.index];
	}

	public get target(): Expansion<T, N> | undefined {
		return this.hasSymbol() ? this.rules.get(this.expansion[this.index] as N) : undefined;
	}

	public get depth(): number {
		return this.parent ? this.parent.depth + 1 : 0;
	}

	public canAdvance(): boolean {
		return this.index + 1 < this.expansion.length;
	}

	public advance(): boolean {
		const self = this as GrammarCursorMutable<T, N>;
		self.index = Math.min(this.index + 1, this.expansion.length);
		return !this.done;
	}

	public canEnter(): boolean {
		return this.target != undefined;
	}

	public enter(jump = false): boolean {
		const expansion = this.target;
		if (expansion) {
			const self = this as GrammarCursorMutable<T, N>;
			if (!jump) {
				self.parent = this.clone();
			}
			self.expansion = expansion;
			self.index = -1;
			return true;
		}
		return false;
	}

	public canExit(): boolean {
		return this.parent !== undefined;
	}

	public exit(): boolean {
		if (this.parent) {
			const self = this as GrammarCursorMutable<T, N>;
			self.expansion = this.parent.expansion;
			self.index = this.parent.index;
			self.parent = this.parent.parent;
			return true;
		}
		return false;
	}
}

export class TerminalsIterator<T, N> extends Iterator<T | N, undefined, unknown> {
	public readonly cursor: GrammarCursor<T, N>;

	public constructor(cursor: GrammarCursor<T, N>) {
		super();
		this.cursor = cursor;
	}

	public clone(): TerminalsIterator<T, N> {
		return new TerminalsIterator(this.cursor.clone());
	}

	public next(): IteratorResult<T | N, undefined> {
		while (true) {
			if (this.cursor.advance()) {
				if (!this.cursor.enter(this.cursor.tail)) {
					return { done: false, value: this.cursor.value! };
				}
			} else if (!this.cursor.exit()) {
				return { done: true, value: undefined };
			}
		}
	}
}

export class PreorderIterator<T, N> extends Iterator<[N, Expansion<T, N>], undefined, unknown> {
	public readonly cursor: GrammarCursor<T, N>;
	public readonly visited = new Set<T | N>();

	public constructor(cursor: GrammarCursor<T, N>) {
		super();
		this.cursor = cursor;
	}

	public clone(): PreorderIterator<T, N> {
		const clone = new PreorderIterator(this.cursor.clone());
		for (const symbol of this.visited) {
			clone.visited.add(symbol);
		}
		return clone;
	}

	public next(): IteratorResult<[N, Expansion<T, N>], undefined> {
		while (true) {
			if (this.cursor.advance()) {
				const symbol = this.cursor.value!;
				if (!this.visited.has(symbol) && this.cursor.enter(this.cursor.tail)) {
					this.visited.add(symbol);
					return { done: false, value: [symbol as N, this.cursor.expansion] };
				}
			} else if (!this.cursor.exit()) {
				return { done: true, value: undefined };
			}
		}
	}
}

export class PostorderIterator<T, N> extends Iterator<[N, Expansion<T, N>], undefined, unknown> {
	public readonly cursor: GrammarCursor<T, N>;
	public readonly visited = new Set<T | N>();

	public constructor(cursor: GrammarCursor<T, N>) {
		super();
		this.cursor = cursor;
	}

	public clone(): PostorderIterator<T, N> {
		const clone = new PostorderIterator(this.cursor.clone());
		for (const symbol of this.visited) {
			clone.visited.add(symbol);
		}
		return clone;
	}

	public next(): IteratorResult<[N, Expansion<T, N>], undefined> {
		while (true) {
			if (this.cursor.advance()) {
				const symbol = this.cursor.value!;
				if (!this.visited.has(symbol) && this.cursor.enter()) {
					this.visited.add(symbol);
				}
			} else {
				const expansion = this.cursor.expansion;
				if (this.cursor.exit()) {
					return { done: false, value: [this.cursor.value as N, expansion] };
				} else {
					return { done: true, value: undefined };
				}
			}
		}
	}
}
