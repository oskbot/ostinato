/* methods (getters and setters too) from another file, put on a class as if written in it: not enumerable, like class methods */
export const mixin = (cls, ...parts) => {
	for (const part of parts)
		for (const [key, d] of Object.entries(Object.getOwnPropertyDescriptors(part))) Object.defineProperty(cls.prototype, key, { ...d, enumerable: false });
};
