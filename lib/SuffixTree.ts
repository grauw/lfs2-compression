export class Interval {
	public start: number;
	public length: number;

	public constructor(start = 0, length = Infinity) {
		if (start < 0)
			throw new Error("Start must not be negative.");
		if (length < 0)
			throw new Error("Length must not be negative.");
		this.start = start;
		this.length = length;
	}

	public get end() {
		return this.start + this.length;
	}
}

export class Node<S> extends Interval {
	public edges: Map<S, Node<S>> | null;
	public suffixLink: Node<S> | null;

	public constructor(start: number, length: number) {
		super(start, length);
		this.edges = this.leaf ? null : new Map<S, Node<S>>();
		this.suffixLink = null;
	}

	public get root() {
		return this.length == 0;
	}

	public get internal() {
		return this.length > 0 && this.length < Infinity;
	}

	public get leaf() {
		return this.length == Infinity;
	}

	public setSuffixLink(node: Node<S>) {
		if (!this.internal)
			throw new Error("Internal node expected.");
		if (!node.internal && !node.root)
			throw new Error("Internal or root node expected.");
		if (this.suffixLink !== null)
			throw new Error("Node already has a suffix link.");
		this.suffixLink = node;
	}

	public hasEdge(symbol: S) {
		return this.edges!.has(symbol);
	}

	public getEdge(symbol: S) {
		if (!this.edges!.has(symbol))
			throw new Error("Edge does not exist.");
		return this.edges!.get(symbol)!;
	}

	public setEdge(symbol: S, edge: Node<S>) {
		if (edge.length <= this.length)
			throw new Error("Edge too short.");
		if (this.edges!.has(symbol))
			throw new Error("Edge already exists.");
		this.edges!.set(symbol, edge);
	}

	public replaceEdge(symbol: S, edge: Node<S>) {
		if (edge.length <= this.length)
			throw new Error("Edge too short.");
		if (!this.edges!.has(symbol))
			throw new Error("Edge does not exist.");
		this.edges!.set(symbol, edge);
	}

	public deleteEdge(symbol: S) {
		const edge = this.edges!.get(symbol);
		if (!this.edges!.delete(symbol)) {
			throw new Error("Edge does not exist.");
		}
		return edge;
	}
}

export class Point<S> {
	private readonly symbols: readonly S[];
	#node: Node<S>;
	#start: number;
	#length: number;

	public constructor(symbols: readonly S[], node: Node<S>, start = 0, length = 0) {
		this.symbols = symbols;
		this.#node = node;
		this.#start = start;
		this.#length = length;
		this.#check();
	}

	public clone() {
		return new Point<S>(this.symbols, this.#node, this.#start, this.#length);
	}

	public get node() {
		return this.#node;
	}

	public set node(node) {
		this.#node = node;
		this.#check();
	}

	public get start() {
		return this.#start;
	}

	public set start(start) {
		this.#start = start;
		this.#check();
	}

	public get length() {
		return this.#length;
	}

	public set length(length) {
		this.#length = length;
		this.#check();
	}

	public get end() {
		return this.#start + this.#length;
	}

	public get explicit() {
		return this.#length == this.#node.length;
	}

	public get implicit() {
		return this.#length > this.#node.length;
	}

	public get bottom() {
		return this.#length < 0;
	}

	#check() {
		if (this.#node.leaf || this.#start < 0 || (this.#length < this.#node.length && !(this.#length < 0 && this.#node.root))) {
			throw new Error("Invalid state.");
		}
	}

	public at(index: number) {
		if (index >= 0 && index < this.symbols.length) {
			return this.symbols[index];
		} else {
			throw new Error("Index out of bounds.");
		}
	}

	public search(symbols: Iterable<S>) {
		for (const symbol of symbols) {
			if (this.test(symbol)) {
				if (this.explicit) {
					this.#start = this.#node.getEdge(symbol).start;
				}
				this.#length++;
				this.#check();
				this.canonize();
			} else {
				return false;
			}
		}
		return true;
	}

	public test(symbol: S) {
		if (this.bottom) {
			return true;
		} else if (this.explicit) {
			return this.#node.hasEdge(symbol);
		} else if (this.implicit) {
			const edge = this.getEdge();
			return this.at(edge.start + this.#length) === symbol;
		} else {
			throw new Error("Invalid state.");
		}
	}

	public followSuffixLink() {
		if (this.#node.suffixLink === null) {
			if (!this.#node.root)
				throw new Error("Root node expected.");
		} else {
			if (!this.#node.suffixLink)
				throw new Error("Suffix link expected.");
			this.#node = this.#node.suffixLink;
		}
		this.#start++;
		this.#length--;
		this.#check();
		this.canonize();
	}

	public canonize() {
		while (this.implicit && this.hasEdge()) {
			const edge = this.getEdge();
			if (this.#length >= edge.length) {
				this.#node = edge;
				this.#check();
			} else {
				break;
			}
		}
	}

	public hasEdge() {
		return this.#node.hasEdge(this.at(this.#start + this.#node.length));
	}

	public getEdge() {
		return this.#node.getEdge(this.at(this.#start + this.#node.length));
	}

	public deleteEdge() {
		return this.#node.deleteEdge(this.at(this.#start + this.#node.length));
	}
}

export class SuffixTree<S> {
	protected readonly symbols: S[];
	public readonly root: Node<S>;
	protected readonly active: Point<S>;

	public constructor() {
		this.symbols = [];
		this.root = this.createRoot();
		this.active = this.createRootPoint();
	}

	public get length() {
		return this.symbols.length;
	}

	public at(index: number) {
		if (index >= 0 && index < this.symbols.length) {
			return this.symbols[index];
		} else {
			throw new Error("Index out of bounds.");
		}
	}

	public slice(index = 0, length = Infinity) {
		if (index >= 0 && index <= this.symbols.length) {
			return this.symbols.slice(index, index + length);
		} else {
			throw new Error("Index out of bounds.");
		}
	}

	public getPath(interval: Interval) {
		return this.slice(interval.start, interval.length);
	}

	public add(symbols: Iterable<S>) {
		for (const symbol of symbols) {
			this.addSymbol(this.active, symbol);
		}
	}

	protected extendLeafs(symbol: S) {
		this.symbols.push(symbol);
	}

	protected createRoot() {
		return new Node<S>(0, 0);
	}

	protected createInternalNode(start: number, length: number) {
		return new Node<S>(start, length);
	}

	protected createLeaf(start: number) {
		return new Node<S>(start, Infinity);
	}

	public createRootPoint(start = 0, length = 0) {
		const point = new Point<S>(this.symbols, this.root, start, length);
		point.canonize();
		return point;
	}

	public addSymbol(point: Point<S>, symbol: S) {
		let lastInternalNode: Node<S> | null = null;
		this.extendLeafs(symbol);

		// Create new interior nodes as needed
		while (!point.test(symbol)) {
			if (point.explicit) {
				this.addLeafEdge(point, point.node);
				lastInternalNode?.setSuffixLink(point.node);
				lastInternalNode = null;
			} else if (point.implicit) {
				const internalNode = this.splitEdge(point);
				this.addLeafEdge(point, internalNode);
				lastInternalNode?.setSuffixLink(internalNode);
				lastInternalNode = internalNode;
			} else {
				throw new Error("Invalid state.");
			}
			point.followSuffixLink();
		}

		lastInternalNode?.setSuffixLink(point.node);

		point.length++;
		point.canonize();
	}

	private splitEdge(point: Point<S>) {
		if (!point.implicit)
			throw new Error("Point not implicit.");
		const edge = point.getEdge();
		if (edge.length <= point.length)
			throw new Error("Lesser length expected.");
		const newNode = this.createInternalNode(edge.start, point.length);
		newNode.setEdge(point.at(edge.start + point.length), edge);
		point.node.replaceEdge(point.at(point.start + point.node.length), newNode);
		return newNode;
	}

	private addLeafEdge(point: Point<S>, node: Node<S>) {
		const newLeaf = this.createLeaf(point.start);
		node.setEdge(point.at(point.start + node.length), newLeaf);
		return newLeaf;
	}
}
