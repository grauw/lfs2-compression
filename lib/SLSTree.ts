import { SuffixTree, Node, Interval, Point } from "./SuffixTree.ts";

export const dead = Symbol("•");

export class SLSNode<S> extends Node<S> {
	public minimum: number;
	public maximum: number;
	public cardinality: number;

	public constructor(start: number, length: number) {
		super(start, length);
		this.minimum = this.leaf ? this.start : Infinity;
		this.maximum = this.leaf ? this.start : -Infinity;
		this.cardinality = this.leaf ? 1 : -1;
	}

	public isRepeatingFactor() {
		if (this.leaf) {
			throw new Error("Already an arithmetic progression.");
		}
		let minimum = Infinity;
		let maximum = -Infinity;
		for (const edge of this.edges!.values() as MapIterator<SLSNode<S>>) {
			if (!edge.leaf) {
				throw new Error("Child is not a progression.");
			}
			minimum = Math.min(minimum, edge.minimum);
			maximum = Math.max(maximum, edge.maximum);
		}
		return maximum - minimum >= this.length;
	}

	public makeArithmeticProgression() {
		if (this.leaf) {
			throw new Error("Already an arithmetic progression.");
		}
		this.minimum = Infinity;
		this.maximum = -Infinity;
		this.cardinality = 0;
		for (const edge of this.edges!.values() as MapIterator<SLSNode<S>>) {
			if (!edge.leaf) {
				throw new Error("Child is not a progression.");
			}
			this.minimum = Math.min(this.minimum, edge.minimum);
			this.maximum = Math.max(this.maximum, edge.maximum);
			this.cardinality += edge.cardinality;
		}
		this.edges = null;
		this.suffixLink = null;
		// any non-repeating factor forms a single arithmetic progression
		if (this.maximum - this.minimum >= this.length) {
			throw new Error("Not an arithmetic progression.");
		}
		this.length = Infinity;
		this.checkArithmeticProgression();
	}

	public isInRange(position: number) {
		return position >= this.minimum && position <= this.maximum;
	}

	public findFirstOccurrence(position: number) {
		if (!this.leaf) {
			throw new Error("Not an arithmetic progression.");
		}
		if (!this.isInRange(position)) {
			throw new Error("Position out of range.");
		}
		if (this.cardinality >= 2) {
			const d = (this.maximum - this.minimum) / (this.cardinality - 1);
			return Math.ceil((position - this.minimum) / d) * d + this.minimum;
		} else {
			return position;
		}
	}

	public maintainArithmeticProgression(pos: number, length: number) {
		if (!this.leaf) {
			throw new Error("Not an arithmetic progression.");
		}
		if (pos > this.maximum || pos + length <= this.minimum) {
			return;  // throw?
		}
		if (this.cardinality == 1 && this.maximum == this.minimum) {
			this.cardinality = 0;
			this.minimum = Infinity;
			this.maximum = -Infinity;
		} else if (this.cardinality >= 2) {
			const d = (this.maximum - this.minimum) / (this.cardinality - 1);  // not what paper says
			if (!Number.isInteger((pos - this.minimum) / d)) {
				throw new Error("Position is not on the arithmetic progression.");
			}
			if (pos > this.minimum) {
				if (this.maximum - this.minimum > length) {
					throw new Error("Arithmetic progression range exceeds length.");
				}
				const newMaximum = pos - d;  // Math.floor((pos - 1 - this.minimum) / d) * d + this.minimum;
				this.maximum = Math.min(newMaximum, this.maximum);
			} else {
				const newMinimum = Math.ceil((pos + length - this.minimum) / d) * d + this.minimum;
				this.minimum = Math.min(newMinimum, this.maximum + d);
			}
			const newCardinality = (this.maximum - this.minimum) / d + 1;  // not what paper says
			if (newCardinality > this.cardinality) {
				throw new Error("New cardinality is increasing.");
			}
			this.cardinality = newCardinality;
			if (this.cardinality == 0) {
				this.minimum = Infinity;
				this.maximum = -Infinity;
			}
		}
		this.checkArithmeticProgression();
	}

	protected checkArithmeticProgression() {
		if (!this.leaf) {
			throw new Error("Not an arithmetic progression.");
		}
		if (!Number.isInteger(this.cardinality) || this.cardinality < 0 ||
			(this.cardinality == 0 && this.minimum <= this.maximum) ||
			(this.cardinality == 1 && this.minimum != this.maximum) ||
			(this.cardinality >= 2 && this.minimum >= this.maximum)) {
			throw new Error("Arithmetic progression not properly initialised.");
		}
		if (this.cardinality >= 2) {
			const d = (this.maximum - this.minimum) / (this.cardinality - 1);
			if (!Number.isInteger(d) || d <= 0) {
				throw new Error("D is not a positive integer.");
			}
		}
	}

	public checkReferenceNode(length: number) {
		if (!this.leaf) {
			throw new Error("Not an arithmetic progression.");
		}
		if (length >= this.length) {
			throw new Error("Reference node length too short.");
		}
		if (this.maximum - this.minimum > length) {  // at most a square
			throw new Error("Not a square.");
		}
	}
}

export class SLSTree<T, N = symbol> extends SuffixTree<T | N> {
	protected readonly rules: Map<N, Interval>;
	protected readonly internalNodeBins: SLSNode<T | N>[][];
	protected readonly alive: boolean[];

	public constructor() {
		super();
		this.rules = new Map<N, Interval>();
		this.internalNodeBins = [];
		this.alive = [];
	}

	protected isAlive(start: number) {
		return start >= 0 && start < this.alive.length && this.alive[start];
	}

	protected isDead(start: number) {
		return !this.isAlive(start);
	}

	protected markDead(start: number) {
		if (this.isDead(start)) {
			throw new Error("Suffix is already dead.");
		}
		this.alive[start] = false;
	}

	protected override extendLeafs(symbol: T | N) {
		this.internalNodeBins.push([]);
		this.alive.push(true);
		super.extendLeafs(symbol);
	}

	protected override createRoot() {
		return new SLSNode<T | N>(0, 0);
	}

	protected override createInternalNode(start: number, length: number) {
		const node = new SLSNode<T | N>(start, length);
		this.internalNodeBins[node.length].push(node);
		return node;
	}

	protected override createLeaf(start: number) {
		return new SLSNode<T | N>(start, Infinity);
	}

	public addRule(nonTerminal: N, expansion: readonly (T | N)[]) {
		const start = this.length;
		this.add(expansion);
		this.add([Symbol(`$${this.rules.size}`) as N]);
		if (this.active.length != 0) {
			throw new Error("Active point not at root.");
		}
		this.rules.set(nonTerminal, new Interval(start, expansion.length));
		return nonTerminal;
	}

	public addRules(rules: Iterable<[N, readonly (T | N)[]]>) {
		for (const [nonTerminal, expansion] of rules) {
			this.addRule(nonTerminal, expansion);
		}
	}

	public getRule(nonTerminal: N) {
		if (!this.rules.has(nonTerminal)) {
			throw new Error("Rule does not exist.");
		}
		return this.getPath(this.rules.get(nonTerminal)!).filter(symbol => symbol != dead);
	}

	public getRules() {
		const rules = new Map<N, (T | N)[]>();
		for (const [nonTerminal, interval] of this.rules) {
			rules.set(nonTerminal, this.getPath(interval).filter(symbol => symbol != dead));
		}
		return rules;
	}

	protected addSubstitution(nonTerminal: N, expansion: readonly (T | N)[]) {
		const start = this.length;
		for (const symbol of expansion) {
			this.extendLeafs(symbol);
		}
		this.active.length = expansion.length;
		this.active.canonize();
		if (this.active.implicit) {
			throw new Error("Active point is not explicit.");
		}
		this.addSymbol(this.active, Symbol(`$${this.rules.size}`) as N);
		if (this.active.length != 0) {
			throw new Error("Active point not at root.");
		}
		this.rules.set(nonTerminal, new Interval(start, expansion.length));
		return nonTerminal;
	}

	public compress(minimumLength = 2, createNonTerminal: (count: number) => N = Symbol as unknown as (count: number) => N) {
		if (!Number.isInteger(minimumLength) || minimumLength < 1) {
			throw new Error("Minimum length not a positive integer.");
		}

		for (let length = this.internalNodeBins.length - 1; length >= minimumLength; length--) {
			const bin = this.internalNodeBins[length];
			for (const node of bin) {
				if (node.isRepeatingFactor()) {
					const nonTerminal = createNonTerminal(this.rules.size);
					if (this.root.hasEdge(nonTerminal)) {
						throw new Error("New non-terminal is not unique.");
					}
					let path: readonly (T | N)[];
					let occurrenceCount = 0;
					for (const edge of node.edges!.values() as MapIterator<SLSNode<T | N>>) {
						edge.checkReferenceNode(length);
						for (let i = 0; i < 2; i++) {
							if (edge.cardinality > 0) {
								const occurrence = edge.minimum;
								occurrenceCount++;
								if (occurrenceCount == 1) {
									path = this.slice(occurrence, length);
								}
								this.substituteOccurrence(occurrence, length, nonTerminal);
							}
						}
						if (edge.cardinality != 0) {
							throw new Error("More than two occurrences per edge.");
						}
					}
					if (occurrenceCount < 2) {
						throw new Error("Less than 2 occurrences.");
					}
	
					this.addSubstitution(nonTerminal, path!);
				}
			}
			for (const node of bin) {
				node.makeArithmeticProgression();  // (lazy) bottom-up traversal of the tree issuing the numbers of the leaf nodes upward
			}
		}
	}

	protected substituteOccurrence(occurrence: number, length: number, nonTerminal: N) {
		let start = occurrence - length;
		while (this.isDead(start)) {  // skip past dead area
			if (start > occurrence) {
				throw new Error("Occurrence is dead.");
			}
			start++;
		}
		const end = occurrence + length;

		// delete positions start .. end
		this.deleteOccurrence(start, length, end);

		// insert positions start .. occurrence
		this.insertSubstitution(start, occurrence - start, occurrence, nonTerminal);

		// substitute symbols occurrence .. end
		for (let pos = occurrence; pos < end; pos++) {
			this.markDead(pos);
			this.symbols[pos] = pos == occurrence ? nonTerminal : dead as N;
		}
	}

	protected deleteOccurrence(start: number, length: number, end: number) {
		const point = this.createRootPoint(start, length);
		while (point.start < end) {
			if (point.hasEdge()) {
				const referenceNode = point.getEdge() as SLSNode<T | N>;
				referenceNode.checkReferenceNode(length);
				referenceNode.maintainArithmeticProgression(point.start, end - point.start);
				referenceNode.checkReferenceNode(length);
				if (referenceNode.cardinality == 0) {
					const deletedEdge = point.deleteEdge();
					if (deletedEdge != referenceNode) {
						throw new Error("Did not delete the reference node.");
					}
				}
			}
			if (point.end < this.length) {
				point.length++;
			}
			point.followSuffixLink();
		}
	}

	protected insertSubstitution(start: number, length: number, end: number, nonTerminal: N) {
		let lastInternalNode: SLSNode<T | N> | null = null;
		const point = this.createRootPoint(start, length);
		while (point.start < end) {
			const newLeaf = this.createLeaf(point.start);
			if (point.explicit) {
				point.node.setEdge(nonTerminal, newLeaf);
				lastInternalNode?.setSuffixLink(point.node);
				lastInternalNode = null;
			} else {
				if (point.hasEdge()) {
					const internalNode = this.splitEdgeSLS(point);
					internalNode.setEdge(nonTerminal, newLeaf);
					lastInternalNode?.setSuffixLink(internalNode);
					lastInternalNode = internalNode;
				} else {
					point.node.setEdge(point.at(point.start + point.node.length), newLeaf);
					lastInternalNode?.setSuffixLink(point.node);
					lastInternalNode = null;
				}
			}
			point.followSuffixLink();
		}
		lastInternalNode?.setSuffixLink(point.node);
	}

	private splitEdgeSLS(point: Point<T | N>) {
		if (!point.implicit)
			throw new Error("Point not implicit.");
		const edge = point.getEdge();
		if (edge.length <= point.length)
			throw new Error("Lesser length expected.");
		const newNode = this.createInternalNode(edge.start, point.length);
		newNode.setEdge(point.at(point.start + point.length), edge);  // using point.start rather than edge.start
		point.node.replaceEdge(point.at(point.start + point.node.length), newNode);
		return newNode;
	}
}
